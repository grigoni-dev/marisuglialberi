-- Verifica delle regole (RLS) delle impostazioni personali, migrazione 0020.
-- Si esegue su un Postgres di prova dopo plettro_rls.sql (0001, 0002, 0019, 0020 e lo schema auth
-- simulato). NON eseguirlo su dev o prod: crea utenti e righe finte.
-- Risultato atteso: ogni membro vede e scrive solo le sue righe; l'estraneo non vede e non scrive;
-- eliminare la canzone elimina le impostazioni. Gli errori «violates row-level security policy» sono attesi.

\set ON_ERROR_STOP 0
grant all on all tables in schema public to anon, authenticated;
insert into auth.users values ('44444444-4444-4444-4444-444444444444','celi@x') on conflict do nothing;
insert into plettro_membri (user_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Giova'), ('44444444-4444-4444-4444-444444444444', 'Celi') on conflict do nothing;
insert into plettro_brani (id, titolo, dati) values ('impost-01', 'Prova impostazioni', '{"capo":2}') on conflict do nothing;

\echo '--- Giova salva il suo capo (upsert due volte)'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into plettro_impostazioni (user_id, brano_id, dati) values ('11111111-1111-1111-1111-111111111111', 'impost-01', '{"capo":5}')
  on conflict (user_id, brano_id) do update set dati = excluded.dati;
insert into plettro_impostazioni (user_id, brano_id, dati) values ('11111111-1111-1111-1111-111111111111', 'impost-01', '{"capo":4,"dim":24}')
  on conflict (user_id, brano_id) do update set dati = excluded.dati;
select 'Giova vede:' as t, count(*), max(dati->>'capo') from plettro_impostazioni;
\echo '--- Giova prova a scrivere per Celi (deve fallire)'
insert into plettro_impostazioni (user_id, brano_id, dati) values ('44444444-4444-4444-4444-444444444444', 'impost-01', '{"capo":9}');
reset role;

\echo '--- Celi'
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select 'Celi vede (0):' as t, count(*) from plettro_impostazioni;
insert into plettro_impostazioni (brano_id, dati) values ('impost-01', '{"semplifica":2}');
select 'Celi vede la sua (1):' as t, count(*) from plettro_impostazioni;
update plettro_impostazioni set dati = '{"capo":0}' where user_id = '11111111-1111-1111-1111-111111111111';
reset role;

\echo '--- estraneo con account'
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'estraneo vede (0):' as t, count(*) from plettro_impostazioni;
insert into plettro_impostazioni (brano_id, dati) values ('impost-01', '{"capo":1}');
reset role;

\echo '--- anonimo'
set role anon; reset request.jwt.claim.sub;
select 'anon vede (0):' as t, count(*) from plettro_impostazioni;
reset role;

select 'capo di Giova dopo Celi (4):' as t, dati->>'capo' from plettro_impostazioni where user_id = '11111111-1111-1111-1111-111111111111';
\echo '--- la canzone viene eliminata'
delete from plettro_brani where id = 'impost-01';
select 'impostazioni rimaste (0):' as t, count(*) from plettro_impostazioni;
