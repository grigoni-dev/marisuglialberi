-- 0015 · Video (Instagram e YouTube) gestiti dal pannello, con uno in evidenza.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0002 (is_admin). Si può rieseguire senza danni.

create table if not exists video (
  id uuid primary key default gen_random_uuid(),
  url text not null check (url ~ '^https://(www\.)?(instagram\.com|youtube\.com|youtu\.be|m\.youtube\.com)/'),
  titolo text not null check (char_length(titolo) between 2 and 120),
  in_evidenza boolean not null default false,
  pubblicato boolean not null default true,
  ordine integer not null default 0,
  created_at timestamptz not null default now()
);
-- Only one video can be the featured one.
create unique index if not exists video_una_evidenza on video (in_evidenza) where in_evidenza;
alter table video enable row level security;

-- (Corrected by 0016: anon must not call is_admin(), which is revoked from anon.)
drop policy if exists "pubblico legge i video pubblicati" on video;
create policy "pubblico legge i video pubblicati" on video for select to anon using (pubblicato);
drop policy if exists "chi è collegato legge i video" on video;
create policy "chi è collegato legge i video" on video for select to authenticated using (pubblicato or is_admin());
drop policy if exists "admin gestisce i video" on video;
create policy "admin gestisce i video" on video for all to authenticated using (is_admin()) with check (is_admin());

-- The first two videos (30/11/2026).
insert into video (url, titolo, in_evidenza, ordine)
select 'https://www.instagram.com/reel/DfZnNCPIdEt/', 'Dal vivo, in un reel', true, 0
where not exists (select 1 from video where url = 'https://www.instagram.com/reel/DfZnNCPIdEt/');
insert into video (url, titolo, in_evidenza, ordine)
select 'https://www.youtube.com/watch?v=Eyc0ugvY-a8', 'MeteoRitivo 94 · Tra Mari e Meteo, noi ospiti al podcast', false, 1
where not exists (select 1 from video where url = 'https://www.youtube.com/watch?v=Eyc0ugvY-a8');
