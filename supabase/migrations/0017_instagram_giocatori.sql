-- 0017 · Instagram dei giocatori, per trovare chi vince la gara.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0002 (is_admin), la 0008 (pg_cron), la 0011 (punteggi) e la 0014 (gara, premi). Si può rieseguire senza danni.
--
-- The handle is optional and private: it lives in its own table that only the panel can read,
-- because the scores table is public (the leaderboards read it).

create table if not exists punteggi_contatti (
  punteggio_id uuid primary key references punteggi (id) on delete cascade,
  instagram text not null check (instagram ~ '^[a-z0-9._]{1,30}$'),
  created_at timestamptz not null default now()
);
alter table punteggi_contatti enable row level security;
drop policy if exists "admin legge i contatti" on punteggi_contatti;
create policy "admin legge i contatti" on punteggi_contatti for select to authenticated using (is_admin());
drop policy if exists "admin cancella i contatti" on punteggi_contatti;
create policy "admin cancella i contatti" on punteggi_contatti for delete to authenticated using (is_admin());
-- Only the API writes here (service role).

-- The winner of a race is the best player we can reach: the first one, among those who left
-- their Instagram. Returns also who was first overall, when that is someone else.
create or replace function vincitore_di(p_gioco text, p_dal timestamptz, p_al timestamptz)
returns table (nome text, punti integer, instagram text, primo_nome text, primo_punti integer)
language sql stable security definer set search_path = public as $$
  with tutti as (
    select p.nome, p.punti, p.created_at, c.instagram
    from punteggi p left join punteggi_contatti c on c.punteggio_id = p.id
    where p.gioco = p_gioco and p.created_at >= p_dal and p.created_at < p_al
  ),
  primo as (select nome, punti from tutti order by punti desc, created_at asc limit 1),
  vince as (select nome, punti, instagram from tutti where instagram is not null order by punti desc, created_at asc limit 1)
  select v.nome, v.punti, v.instagram, pr.nome, pr.punti
  from primo pr left join vince v on true
$$;
revoke execute on function vincitore_di(text, timestamptz, timestamptz) from public, anon, authenticated;

-- Panel: winners of every closed race, with their Instagram and the prize status.
drop function if exists vincitori();
create or replace function vincitori()
returns table (concerto_id uuid, live_data date, live_citta text, live_locale text, gioco text,
               nome text, punti integer, instagram text, primo_nome text, primo_punti integer, consegnato boolean)
language sql stable security definer set search_path = public as $$
  select g.concerto_id, g.live_data, g.live_citta, g.live_locale, g.gioco,
         w.nome, w.punti, w.instagram, w.primo_nome, w.primo_punti, coalesce(pr.consegnato, false)
  from gare_tutte() g
  cross join lateral vincitore_di(g.gioco, g.inizio, g.fine) w
  left join premi pr on pr.concerto_id = g.concerto_id
  where g.fine <= now() and is_admin()
  order by g.fine desc
$$;
revoke execute on function vincitori() from public, anon;
grant execute on function vincitori() to authenticated;

-- Public: who won the last closed race (the nickname only, never the Instagram).
create or replace function ultimo_vincitore()
returns table (gioco text, nome text, punti integer)
language sql stable security definer set search_path = public as $$
  select g.gioco, w.nome, w.punti
  from (select * from gare() where gara = 'precedente') g
  cross join lateral vincitore_di(g.gioco, coalesce(g.inizio, '-infinity'), g.fine) w
  where w.nome is not null
$$;
grant execute on function ultimo_vincitore() to anon, authenticated;

-- Panel: the Instagram of each nickname in the race running now (to read the full leaderboard at the gig).
create or replace function contatti_gara()
returns table (nome text, instagram text)
language sql stable security definer set search_path = public as $$
  select distinct on (lower(p.nome)) p.nome, c.instagram
  from punteggi p
  join punteggi_contatti c on c.punteggio_id = p.id
  join gare() g on g.gara = 'corrente' and g.gioco = p.gioco
  where p.created_at >= coalesce(g.inizio, '-infinity') and p.created_at < coalesce(g.fine, 'infinity') and is_admin()
  order by lower(p.nome), p.created_at desc
$$;
revoke execute on function contatti_gara() from public, anon;
grant execute on function contatti_gara() to authenticated;

-- Every night: Instagram handles go away 30 days after the race they were left in has closed.
select cron.schedule('pulizia-instagram', '41 3 * * *', $$
  delete from public.punteggi_contatti c
  using public.punteggi p
  where p.id = c.punteggio_id
    and p.created_at < coalesce((select max(fine) from public.gare_tutte() where fine <= now() - interval '30 days'), '-infinity');
$$);
