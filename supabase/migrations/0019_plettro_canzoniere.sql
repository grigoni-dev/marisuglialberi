-- 0019 · Plettro: il canzoniere condiviso della band (canzoni e scalette sul database).
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0002 (staff, is_admin). Si può rieseguire senza danni.
--
-- Only band members (plettro_membri) read and write songs and setlists: lyrics and chords of other
-- people's songs must never be public. Every member can create, edit and delete. The admin manages
-- the members. Accounts are created in Supabase → Authentication, then added here (see SETUP.md).

-- ---------- Members ----------
create table if not exists plettro_membri (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  creato timestamptz not null default now()
);
alter table plettro_membri enable row level security;

create or replace function is_band()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plettro_membri where user_id = auth.uid());
$$;
revoke execute on function is_band() from public, anon;
grant execute on function is_band() to authenticated;

drop policy if exists "la band vede i membri" on plettro_membri;
create policy "la band vede i membri" on plettro_membri for select to authenticated
  using (is_band() or is_admin());
drop policy if exists "admin gestisce i membri" on plettro_membri;
create policy "admin gestisce i membri" on plettro_membri for all to authenticated
  using (is_admin()) with check (is_admin());

-- ---------- Songs ----------
-- `dati` holds the song as Plettro uses it (ChordPro text, capo, transposition, BPM, melody…);
-- title and artist are copied out for sorting and checks. Ids come from the browser.
create table if not exists plettro_brani (
  id text primary key default gen_random_uuid()::text check (char_length(id) between 8 and 64),
  titolo text not null check (char_length(titolo) between 1 and 200),
  artista text not null default '' check (char_length(artista) <= 200),
  dati jsonb not null default '{}'::jsonb check (jsonb_typeof(dati) = 'object' and pg_column_size(dati) < 500000),
  creata timestamptz not null default now(),
  aggiornata timestamptz not null default now(),
  aggiornata_da uuid references auth.users (id) on delete set null
);
alter table plettro_brani enable row level security;
drop policy if exists "la band gestisce le canzoni" on plettro_brani;
create policy "la band gestisce le canzoni" on plettro_brani for all to authenticated
  using (is_band()) with check (is_band());

-- ---------- Setlists ----------
create table if not exists plettro_scalette (
  id text primary key default gen_random_uuid()::text check (char_length(id) between 8 and 64),
  nome text not null check (char_length(nome) between 1 and 120),
  brani text[] not null default '{}' check (cardinality(brani) <= 200),
  -- Per song: stage note and key of the night, keyed by song id.
  voci jsonb not null default '{}'::jsonb check (jsonb_typeof(voci) = 'object' and pg_column_size(voci) < 100000),
  creata timestamptz not null default now(),
  aggiornata timestamptz not null default now(),
  aggiornata_da uuid references auth.users (id) on delete set null
);
alter table plettro_scalette enable row level security;
drop policy if exists "la band gestisce le scalette" on plettro_scalette;
create policy "la band gestisce le scalette" on plettro_scalette for all to authenticated
  using (is_band()) with check (is_band());

-- Who changed what, and when: set by the database, not trusted from the browser.
create or replace function plettro_timbro()
returns trigger language plpgsql set search_path = public as $$
begin
  new.aggiornata := now();
  new.aggiornata_da := auth.uid();
  if tg_op = 'UPDATE' then new.creata := old.creata; else new.creata := coalesce(new.creata, now()); end if;
  return new;
end;
$$;
drop trigger if exists plettro_brani_timbro on plettro_brani;
create trigger plettro_brani_timbro before insert or update on plettro_brani
  for each row execute function plettro_timbro();
drop trigger if exists plettro_scalette_timbro on plettro_scalette;
create trigger plettro_scalette_timbro before insert or update on plettro_scalette
  for each row execute function plettro_timbro();

create index if not exists plettro_brani_titolo_idx on plettro_brani (lower(titolo));

-- ---------- Starting point: the band's setlist (src/data/repertorio.json), titles only ----------
-- Lyrics and chords are added by the members from the app. A title already there is skipped.
insert into plettro_brani (titolo, artista, dati)
select v.titolo, v.artista, v.dati
from (values
  ('Amore disperato', 'Nada', '{"chordpro": "{title: Amore disperato}\n{artist: Nada}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('In alto mare', 'Loredana Bertè', '{"chordpro": "{title: In alto mare}\n{artist: Loredana Bertè}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Maledetto me', 'Fulminacci', '{"chordpro": "{title: Maledetto me}\n{artist: Fulminacci}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Notte di mezza estate', 'Edoardo Bennato / Alex Britti', '{"chordpro": "{title: Notte di mezza estate}\n{artist: Edoardo Bennato / Alex Britti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Figlio di un re', 'Cesare Cremonini', '{"chordpro": "{title: Figlio di un re}\n{artist: Cesare Cremonini}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Dedicato a te', 'Le Vibrazioni', '{"chordpro": "{title: Dedicato a te}\n{artist: Le Vibrazioni}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Rotolando verso sud', 'Negrita', '{"chordpro": "{title: Rotolando verso sud}\n{artist: Negrita}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Il mondo prima', 'Tre Allegri Ragazzi Morti', '{"chordpro": "{title: Il mondo prima}\n{artist: Tre Allegri Ragazzi Morti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Magnolia', 'Negrita', '{"chordpro": "{title: Magnolia}\n{artist: Negrita}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Sex Bomb', 'Tom Jones', '{"chordpro": "{title: Sex Bomb}\n{artist: Tom Jones}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Baila Morena (Baila)', 'Zucchero', '{"chordpro": "{title: Baila Morena (Baila)}\n{artist: Zucchero}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Con il nastro rosa', 'Lucio Battisti', '{"chordpro": "{title: Con il nastro rosa}\n{artist: Lucio Battisti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Figli delle stelle', 'Alan Sorrenti', '{"chordpro": "{title: Figli delle stelle}\n{artist: Alan Sorrenti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Stringimi ancora', 'Le Vibrazioni', '{"chordpro": "{title: Stringimi ancora}\n{artist: Le Vibrazioni}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Banane e lampone', 'Gianni Morandi', '{"chordpro": "{title: Banane e lampone}\n{artist: Gianni Morandi}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Un''avventura', 'Lucio Battisti', '{"chordpro": "{title: Un''avventura}\n{artist: Lucio Battisti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Country Roads', 'John Denver', '{"chordpro": "{title: Country Roads}\n{artist: John Denver}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Se io non avessi te', 'Nek', '{"chordpro": "{title: Se io non avessi te}\n{artist: Nek}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('California', 'Phantom Planet', '{"chordpro": "{title: California}\n{artist: Phantom Planet}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Charlie fa surf', 'Baustelle', '{"chordpro": "{title: Charlie fa surf}\n{artist: Baustelle}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('L''estate sta finendo', 'Righeira', '{"chordpro": "{title: L''estate sta finendo}\n{artist: Righeira}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Ma il cielo è sempre più blu', 'Rino Gaetano', '{"chordpro": "{title: Ma il cielo è sempre più blu}\n{artist: Rino Gaetano}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Paracetamolo', 'Calcutta', '{"chordpro": "{title: Paracetamolo}\n{artist: Calcutta}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Baciami baciami', 'Fulminacci', '{"chordpro": "{title: Baciami baciami}\n{artist: Fulminacci}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Bam bam twist', 'Achille Lauro', '{"chordpro": "{title: Bam bam twist}\n{artist: Achille Lauro}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Rolls Royce', 'Achille Lauro', '{"chordpro": "{title: Rolls Royce}\n{artist: Achille Lauro}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Nessuno mi può giudicare', 'Caterina Caselli', '{"chordpro": "{title: Nessuno mi può giudicare}\n{artist: Caterina Caselli}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Tintarella di luna', 'Mina', '{"chordpro": "{title: Tintarella di luna}\n{artist: Mina}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Geghege', 'Rita Pavone', '{"chordpro": "{title: Geghege}\n{artist: Rita Pavone}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Me so'' ''mbriacato', 'Mannarino', '{"chordpro": "{title: Me so'' ''mbriacato}\n{artist: Mannarino}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Voglio vederti danzare', 'Prezioso', '{"chordpro": "{title: Voglio vederti danzare}\n{artist: Prezioso}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Good Riddance (Time of Your Life)', 'Green Day', '{"chordpro": "{title: Good Riddance (Time of Your Life)}\n{artist: Green Day}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Per dimenticare', 'Zero Assoluto', '{"chordpro": "{title: Per dimenticare}\n{artist: Zero Assoluto}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Rewind', 'Vasco Rossi', '{"chordpro": "{title: Rewind}\n{artist: Vasco Rossi}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Se una regola c''è', 'Nek', '{"chordpro": "{title: Se una regola c''è}\n{artist: Nek}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Cuccurucucù', 'Franco Battiato', '{"chordpro": "{title: Cuccurucucù}\n{artist: Franco Battiato}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Sultans of Swing', 'Dire Straits', '{"chordpro": "{title: Sultans of Swing}\n{artist: Dire Straits}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Ho Hey', 'The Lumineers', '{"chordpro": "{title: Ho Hey}\n{artist: The Lumineers}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Veramente + Wonderwall', 'Mario Venuti / Oasis', '{"chordpro": "{title: Veramente + Wonderwall}\n{artist: Mario Venuti / Oasis}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Non sono una signora', 'Loredana Bertè', '{"chordpro": "{title: Non sono una signora}\n{artist: Loredana Bertè}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Mondo', 'Cesare Cremonini feat. Jovanotti', '{"chordpro": "{title: Mondo}\n{artist: Cesare Cremonini feat. Jovanotti}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Maniac', 'Michael Sembello', '{"chordpro": "{title: Maniac}\n{artist: Michael Sembello}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb),
  ('Fiamme negli occhi', 'Coma_Cose', '{"chordpro": "{title: Fiamme negli occhi}\n{artist: Coma_Cose}\n", "trasporto": 0, "capo": 0, "semplifica": 0, "bpm": null, "battute": 2, "battiti": 4, "velocita": 20, "repertorio": true}'::jsonb)
) as v (titolo, artista, dati)
where not exists (select 1 from plettro_brani b where lower(b.titolo) = lower(v.titolo));
