-- Verifica delle regole (RLS) di note e versioni, migrazione 0021.
-- Si esegue su un Postgres di prova dopo plettro_rls.sql (0001, 0002, 0019, 0020, 0021 e lo schema auth
-- simulato). NON eseguirlo su dev o prod: crea utenti e righe finte.
-- Risultato atteso: i numeri tra parentesi corrispondono; gli errori «violates row-level security policy»,
-- «permission denied» e «Solo l'admin della band…» sono quelli attesi.

\set ON_ERROR_STOP 0
grant all on all tables in schema public to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111','giova@x'),('44444444-4444-4444-4444-444444444444','celi@x'),('22222222-2222-2222-2222-222222222222','estraneo@x') on conflict do nothing;
insert into plettro_membri (user_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Giova'), ('44444444-4444-4444-4444-444444444444', 'Celi') on conflict do nothing;
-- Giova is the band's admin (set from the SQL editor, see SETUP.md).
update plettro_membri set admin = true where user_id = '11111111-1111-1111-1111-111111111111';

\echo '--- Celi prova a farsi admin (deve cambiare 0 righe)'
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
update plettro_membri set admin = true where user_id = '44444444-4444-4444-4444-444444444444';
select 'Celi admin? (false):' as t, admin from plettro_membri where user_id = '44444444-4444-4444-4444-444444444444';
reset role;

\echo '--- Versioni: Giova crea e salva tre volte di fila'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into plettro_brani (id, titolo, dati) values ('versioni-1', 'Prova versioni', '{"chordpro":"v0"}');
update plettro_brani set dati = '{"chordpro":"v1"}' where id = 'versioni-1';
update plettro_brani set dati = '{"chordpro":"v2"}' where id = 'versioni-1';
update plettro_brani set dati = '{"chordpro":"v3"}' where id = 'versioni-1';
select 'versioni dopo la sessione di Giova (1, v0):' as t, count(*), min(dati->>'chordpro') from plettro_versioni where brano_id = 'versioni-1';
update plettro_brani set titolo = 'Prova versioni' where id = 'versioni-1';
select 'un salvataggio uguale non crea versioni (1):' as t, count(*) from plettro_versioni where brano_id = 'versioni-1';
reset role;

\echo '--- Celi modifica: la versione di Giova resta'
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
update plettro_brani set dati = '{"chordpro":"c1"}' where id = 'versioni-1';
select 'versioni (2, ultima v3 di Giova):' as t, count(*), (select dati->>'chordpro' from plettro_versioni where brano_id = 'versioni-1' order by id desc limit 1),
  (select autore = '11111111-1111-1111-1111-111111111111' from plettro_versioni where brano_id = 'versioni-1' order by id desc limit 1) as di_giova
  from plettro_versioni where brano_id = 'versioni-1';
\echo '--- Celi scrive una versione a mano e prova a ripristinare (devono fallire)'
insert into plettro_versioni (brano_id, titolo, dati, salvata) values ('versioni-1', 'x', '{}', now());
delete from plettro_versioni where brano_id = 'versioni-1';
select plettro_ripristina((select min(id) from plettro_versioni where brano_id = 'versioni-1'));
select 'Celi non ha toccato niente (2):' as t, count(*) from plettro_versioni where brano_id = 'versioni-1';
reset role;

\echo '--- dieci minuti dopo Celi torna: è una sessione nuova'
-- Move the last save 20 minutes back (with the timestamp trigger off, or it would put now() again).
alter table plettro_brani disable trigger plettro_brani_timbro;
update plettro_brani set aggiornata = now() - interval '20 minutes' where id = 'versioni-1';
alter table plettro_brani enable trigger plettro_brani_timbro;
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
update plettro_brani set dati = '{"chordpro":"c2"}' where id = 'versioni-1';
select 'versioni (3):' as t, count(*) from plettro_versioni where brano_id = 'versioni-1';
reset role;

\echo '--- molte sessioni alternate: se ne tengono 5'
do $$
begin
  for i in 1..6 loop
    perform set_config('request.jwt.claim.sub', case when i % 2 = 0 then '11111111-1111-1111-1111-111111111111' else '44444444-4444-4444-4444-444444444444' end, false);
    update plettro_brani set dati = jsonb_build_object('chordpro', 'giro' || i) where id = 'versioni-1';
  end loop;
end $$;
reset request.jwt.claim.sub;
select 'versioni tenute (5):' as t, count(*) from plettro_versioni where brano_id = 'versioni-1';

\echo '--- Giova (admin) ripristina la più vecchia: la canzone torna, e quella di prima diventa una versione'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select dati->>'chordpro' as "prima del ripristino (giro6)" from plettro_brani where id = 'versioni-1';
select plettro_ripristina((select min(id) from plettro_versioni where brano_id = 'versioni-1'));
select 'dopo il ripristino:' as t, dati->>'chordpro', aggiornata_da = '11111111-1111-1111-1111-111111111111' as da_giova from plettro_brani where id = 'versioni-1';
select 'giro6 è nello storico (true):' as t, exists (select 1 from plettro_versioni where brano_id = 'versioni-1' and dati->>'chordpro' = 'giro6');
select 'versioni (5):' as t, count(*) from plettro_versioni where brano_id = 'versioni-1';
reset role;

\echo '--- Note'
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
-- Celi tries to sign as Giova: the database puts her own name.
insert into plettro_commenti (brano_id, autore, testo) values ('versioni-1', '11111111-1111-1111-1111-111111111111', '  attacco più lento  ');
select 'nota di Celi:' as t, autore = '44444444-4444-4444-4444-444444444444' as sua, testo from plettro_commenti;
insert into plettro_commenti (brano_id, testo) values ('versioni-1', '   ');
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into plettro_commenti (brano_id, testo) values ('versioni-1', 'finale doppio');
update plettro_commenti set testo = 'cambiata da Giova' where autore = '44444444-4444-4444-4444-444444444444';
select 'Giova non cambia la nota di Celi:' as t, testo from plettro_commenti where autore = '44444444-4444-4444-4444-444444444444';
update plettro_commenti set testo = 'finale doppio, poi stop', brano_id = 'altro' where autore = '11111111-1111-1111-1111-111111111111';
select 'Giova modifica la sua:' as t, testo, brano_id, modificato is not null as modificata from plettro_commenti where autore = '11111111-1111-1111-1111-111111111111';
reset role;
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
delete from plettro_commenti where autore = '11111111-1111-1111-1111-111111111111';
select 'Celi non elimina quella di Giova (2):' as t, count(*) from plettro_commenti;
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
delete from plettro_commenti where autore = '44444444-4444-4444-4444-444444444444';
select 'Giova (admin) elimina quella di Celi (1):' as t, count(*) from plettro_commenti;
reset role;

\echo '--- estraneo e anonimo'
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'estraneo vede (0, 0):' as t, (select count(*) from plettro_commenti), (select count(*) from plettro_versioni);
insert into plettro_commenti (brano_id, testo) values ('versioni-1', 'spam');
select plettro_ripristina((select min(id) from plettro_versioni));
reset role;
set role anon; reset request.jwt.claim.sub;
select 'anon vede (0, 0):' as t, (select count(*) from plettro_commenti), (select count(*) from plettro_versioni);
reset role;

\echo '--- la canzone viene eliminata'
delete from plettro_brani where id = 'versioni-1';
select 'rimaste (0, 0):' as t, (select count(*) from plettro_commenti), (select count(*) from plettro_versioni);
