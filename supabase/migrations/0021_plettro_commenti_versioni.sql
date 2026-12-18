-- 0021 · Plettro: note della band sulle canzoni e storico delle versioni.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0019 (plettro_brani, plettro_membri, is_band) e la 0002 (is_admin). Si può rieseguire senza danni.
--
-- Comments: every member reads and writes them; each member edits and deletes their own, the band's
-- admin deletes anyone's. Versions: the database keeps the last 5 previous versions of each song
-- (one per editing session: saves by the same member within 10 minutes count as one). Only the band's
-- admin restores a version; the restore is itself saved as a version, so nothing is lost.

-- ---------- The band's admin ----------
alter table plettro_membri add column if not exists admin boolean not null default false;

-- The site's admin counts too (the policies on plettro_membri already let only them change this flag).
create or replace function is_band_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or exists (select 1 from plettro_membri where user_id = auth.uid() and admin);
$$;
revoke execute on function is_band_admin() from public, anon;
grant execute on function is_band_admin() to authenticated;

-- ---------- Comments ----------
create table if not exists plettro_commenti (
  id uuid primary key default gen_random_uuid(),
  brano_id text not null references plettro_brani (id) on delete cascade,
  autore uuid default auth.uid() references auth.users (id) on delete set null,
  testo text not null check (char_length(btrim(testo)) between 1 and 500),
  creato timestamptz not null default now(),
  modificato timestamptz
);
alter table plettro_commenti enable row level security;
create index if not exists plettro_commenti_brano_idx on plettro_commenti (brano_id, creato);

drop policy if exists "la band legge le note" on plettro_commenti;
create policy "la band legge le note" on plettro_commenti for select to authenticated
  using (is_band());
drop policy if exists "la band scrive le note" on plettro_commenti;
create policy "la band scrive le note" on plettro_commenti for insert to authenticated
  with check (is_band() and autore = auth.uid());
drop policy if exists "ognuno modifica le sue note" on plettro_commenti;
create policy "ognuno modifica le sue note" on plettro_commenti for update to authenticated
  using (is_band() and autore = auth.uid()) with check (is_band() and autore = auth.uid());
drop policy if exists "ognuno elimina le sue note, l'admin tutte" on plettro_commenti;
create policy "ognuno elimina le sue note, l'admin tutte" on plettro_commenti for delete to authenticated
  using ((is_band() and autore = auth.uid()) or is_band_admin());

-- Author and dates come from the database; the song a comment belongs to never changes.
create or replace function plettro_commenti_timbro()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.autore := auth.uid();
    new.creato := now();
    new.modificato := null;
  else
    new.autore := old.autore;
    new.brano_id := old.brano_id;
    new.creato := old.creato;
    new.modificato := now();
  end if;
  new.testo := btrim(new.testo);
  return new;
end;
$$;
drop trigger if exists plettro_commenti_timbro on plettro_commenti;
create trigger plettro_commenti_timbro before insert or update on plettro_commenti
  for each row execute function plettro_commenti_timbro();

-- ---------- Versions ----------
create table if not exists plettro_versioni (
  id bigint generated always as identity primary key,
  brano_id text not null references plettro_brani (id) on delete cascade,
  titolo text not null,
  artista text not null default '',
  dati jsonb not null,
  -- When this version was saved, and by whom (the song's values before the change).
  salvata timestamptz not null,
  autore uuid references auth.users (id) on delete set null
);
alter table plettro_versioni enable row level security;
create index if not exists plettro_versioni_brano_idx on plettro_versioni (brano_id, id desc);

-- Members only read: versions are written by the trigger and restored by plettro_ripristina.
drop policy if exists "la band legge le versioni" on plettro_versioni;
create policy "la band legge le versioni" on plettro_versioni for select to authenticated
  using (is_band());

create or replace function plettro_versiona()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.titolo is not distinct from new.titolo and old.artista is not distinct from new.artista
     and old.dati is not distinct from new.dati then
    return null;
  end if;
  -- The same member saving again within 10 minutes is still the same edit: keep the version from
  -- before it started. A restore always keeps the version it replaces.
  if coalesce(current_setting('plettro.ripristino', true), '') <> '1'
     and old.aggiornata_da is not distinct from auth.uid()
     and old.aggiornata > now() - interval '10 minutes'
     and exists (select 1 from plettro_versioni v where v.brano_id = old.id) then
    return null;
  end if;
  insert into plettro_versioni (brano_id, titolo, artista, dati, salvata, autore)
  values (old.id, old.titolo, old.artista, old.dati, old.aggiornata, old.aggiornata_da);
  delete from plettro_versioni v
  where v.brano_id = old.id
    and v.id not in (select id from plettro_versioni where brano_id = old.id order by id desc limit 5);
  return null;
end;
$$;
revoke execute on function plettro_versiona() from public, anon, authenticated;
drop trigger if exists plettro_brani_versiona on plettro_brani;
create trigger plettro_brani_versiona after update on plettro_brani
  for each row execute function plettro_versiona();

-- Restore a version (band's admin only). The current song becomes a version in its turn.
create or replace function plettro_ripristina(versione bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v plettro_versioni;
begin
  if not is_band_admin() then
    raise exception 'Solo l''admin della band può rimettere una versione' using errcode = '42501';
  end if;
  select * into v from plettro_versioni where id = versione;
  if not found then
    raise exception 'Versione non trovata' using errcode = 'P0002';
  end if;
  perform set_config('plettro.ripristino', '1', true);
  update plettro_brani set titolo = v.titolo, artista = v.artista, dati = v.dati where id = v.brano_id;
  perform set_config('plettro.ripristino', '', true);
end;
$$;
revoke execute on function plettro_ripristina(bigint) from public, anon;
grant execute on function plettro_ripristina(bigint) to authenticated;
