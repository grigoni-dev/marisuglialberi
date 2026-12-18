-- Verifica delle regole (RLS) del canzoniere della band, migrazione 0019.
-- Si esegue su un Postgres di prova dopo le migrazioni 0001, 0002 e 0019, con lo schema auth simulato
-- (vedi in fondo a SETUP.md). NON eseguirlo su dev o prod: crea utenti e righe finte.
-- Risultato atteso: il membro vede 43+ canzoni e scrive; estraneo e anonimo vedono 0 e non scrivono;
-- solo l'admin aggiunge membri. Gli errori «violates row-level security policy» sono quelli attesi.

\set ON_ERROR_STOP 0
-- Supabase grants table privileges to these roles by default; RLS does the filtering.
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111','membro@x'),('22222222-2222-2222-2222-222222222222','estraneo@x'),('33333333-3333-3333-3333-333333333333','admin@x') on conflict do nothing;
insert into staff (user_id) values ('33333333-3333-3333-3333-333333333333') on conflict do nothing;

\echo '--- admin aggiunge il membro'
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
insert into plettro_membri (user_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Giova');
select 'admin vede canzoni:' as t, count(*) from plettro_brani;
reset role;

\echo '--- membro'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select 'membro vede canzoni:' as t, count(*) from plettro_brani;
insert into plettro_brani (id, titolo, artista, dati) values ('abcdefgh-1', 'Prova', 'Noi', '{"chordpro":"[C]la","capo":2}');
update plettro_brani set dati = dati || '{"capo":3}', creata = '2000-01-01' where id = 'abcdefgh-1';
select 'timbro:' as t, aggiornata_da, creata > '2001-01-01' as creata_intatta, dati->>'capo' as capo from plettro_brani where id = 'abcdefgh-1';
insert into plettro_scalette (id, nome, brani, voci) values ('scaletta-1', 'Osteria', array['abcdefgh-1'], '{"abcdefgh-1":{"nota":"attacca"}}');
select 'membro vede membri:' as t, string_agg(nome, ',') from plettro_membri;
insert into plettro_membri (user_id, nome) values ('22222222-2222-2222-2222-222222222222', 'Intruso');
reset role;

\echo '--- estraneo con account'
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'estraneo vede canzoni:' as t, count(*) from plettro_brani;
select 'estraneo vede scalette:' as t, count(*) from plettro_scalette;
insert into plettro_brani (titolo) values ('Spam');
update plettro_brani set titolo = 'x' where id = 'abcdefgh-1';
delete from plettro_brani where id = 'abcdefgh-1';
insert into plettro_membri (user_id, nome) values ('22222222-2222-2222-2222-222222222222', 'Intruso');
reset role;

\echo '--- anonimo'
set role anon; reset request.jwt.claim.sub;
select 'anon vede canzoni:' as t, count(*) from plettro_brani;
select 'anon vede membri:' as t, count(*) from plettro_membri;
reset role;

\echo '--- membro elimina'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
delete from plettro_scalette where id = 'scaletta-1';
delete from plettro_brani where id = 'abcdefgh-1';
select 'dopo eliminazione:' as t, (select count(*) from plettro_brani where id='abcdefgh-1') b, (select count(*) from plettro_scalette) s;
reset role;
select 'titolo dopo estraneo:' as t, count(*) from plettro_brani where titolo in ('x','Spam');
