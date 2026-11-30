-- 0014 · Canzoni richieste dal pubblico ("Chiedicela") e gara dei giochi con un solo gioco.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0002 (concerti, is_admin), la 0011 e la 0012 (punteggi, gare). Si può rieseguire senza danni.

-- ---------- "Chiedicela": songs people would like us to play ----------
-- Only the song text is stored: no name, no contact. Only the API writes here (service role).
create table if not exists canzoni_richieste (
  id uuid primary key default gen_random_uuid(),
  testo text not null check (char_length(testo) between 2 and 120),
  created_at timestamptz not null default now()
);
create index if not exists canzoni_richieste_data_idx on canzoni_richieste (created_at desc);
alter table canzoni_richieste enable row level security;
drop policy if exists "admin gestisce le canzoni richieste" on canzoni_richieste;
create policy "admin gestisce le canzoni richieste" on canzoni_richieste for all to authenticated
  using (is_admin()) with check (is_admin());

-- ---------- The race: one game at a time ----------
-- Every row restarts the race from zero: a change of game or a manual reset from the panel.
-- The game of the race is the one in the latest row.
create table if not exists gara_ripartenze (
  id uuid primary key default gen_random_uuid(),
  quando timestamptz not null default now(),
  gioco text not null check (gioco in ('tequila', 'ritardo', 'caddy')),
  motivo text not null default 'cambio' check (motivo in ('inizio', 'cambio', 'azzeramento'))
);
alter table gara_ripartenze enable row level security;
drop policy if exists "pubblico legge le ripartenze" on gara_ripartenze;
create policy "pubblico legge le ripartenze" on gara_ripartenze for select to anon, authenticated using (true);
drop policy if exists "admin aggiunge ripartenze" on gara_ripartenze;
create policy "admin aggiunge ripartenze" on gara_ripartenze for insert to authenticated with check (is_admin());

-- Starting point: "3 tequila" counts, without resetting the race already running.
insert into gara_ripartenze (quando, gioco, motivo)
select '-infinity', 'tequila', 'inizio'
where not exists (select 1 from gara_ripartenze);

-- Prize handed over, per closed race (keyed by the gig that closed it).
create table if not exists premi (
  concerto_id uuid primary key references concerti (id) on delete cascade,
  consegnato boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table premi enable row level security;
drop policy if exists "admin gestisce i premi" on premi;
create policy "admin gestisce i premi" on premi for all to authenticated
  using (is_admin()) with check (is_admin());

-- Every race, from the first gig on: when it opened, when it closed (the gig that closed it,
-- null for the one running now) and which game counted.
create or replace function gare_tutte()
returns table (inizio timestamptz, fine timestamptz, gioco text, concerto_id uuid, live_data date, live_citta text, live_locale text)
language sql stable security definer set search_path = public as $$
  with live as (
    select id, inizio_live(data, ora) as t, data, citta, locale
    from concerti
    where pubblicato and not privato
  ),
  chiusure as (
    -- Each past gig closes a race; the next gig closes the one running now.
    select id, t, data, citta, locale from live where t <= now()
    union all
    (select id, t, data, citta, locale from live where t > now() order by t limit 1)
  ),
  con_prima as (
    select c.*, lag(c.t) over (order by c.t) as live_prima from chiusure c
  ),
  gare as (
    select
      greatest(
        coalesce(cp.live_prima, '-infinity'::timestamptz),
        coalesce((select max(r.quando) from gara_ripartenze r where r.quando < cp.t and r.quando <= now()), '-infinity'::timestamptz)
      ) as inizio,
      cp.t, cp.id, cp.data, cp.citta, cp.locale
    from con_prima cp
  )
  select
    g.inizio,
    g.t as fine,
    coalesce((select r.gioco from gara_ripartenze r where r.quando <= least(g.t, now()) order by r.quando desc limit 1), 'tequila'),
    g.id, g.data, g.citta, g.locale
  from gare g
  union all
  -- No gig announced yet: the race runs with no end.
  select
    greatest(
      coalesce((select max(t) from live where t <= now()), '-infinity'::timestamptz),
      coalesce((select max(quando) from gara_ripartenze where quando <= now()), '-infinity'::timestamptz)
    ),
    null,
    coalesce((select gioco from gara_ripartenze where quando <= now() order by quando desc limit 1), 'tequila'),
    null, null, null, null
  where not exists (select 1 from live where t > now())
$$;
grant execute on function gare_tutte() to anon, authenticated;

-- The race running now and the last closed one (same shape as before, plus the game).
drop function if exists gare();
create or replace function gare()
returns table (gara text, inizio timestamptz, fine timestamptz, gioco text, live_data date, live_citta text, live_locale text)
language sql stable security definer set search_path = public as $$
  (select 'corrente', nullif(inizio, '-infinity'), fine, gioco, live_data, live_citta, live_locale
   from gare_tutte() where fine is null or fine > now() order by fine nulls last limit 1)
  union all
  (select 'precedente', nullif(inizio, '-infinity'), fine, gioco, live_data, live_citta, live_locale
   from gare_tutte() where fine <= now() order by fine desc limit 1)
$$;
grant execute on function gare() to anon, authenticated;

-- Best score per nickname. 'gara' and 'precedente' only answer for the game of that race:
-- the other games have just the all-time board.
create or replace function classifica(p_gioco text, p_periodo text)
returns table (nome text, punti integer, personaggio text, quando timestamptz)
language sql stable security invoker set search_path = public as $$
  with g as (
    select coalesce(inizio, '-infinity'::timestamptz) as dal, coalesce(fine, 'infinity'::timestamptz) as al, gioco
    from gare() where gara = case p_periodo when 'precedente' then 'precedente' else 'corrente' end
  )
  select distinct on (lower(p.nome)) p.nome, p.punti, p.personaggio, p.created_at
  from punteggi p
  where p.gioco = p_gioco
    and (p_periodo = 'sempre' or exists (select 1 from g where g.gioco = p.gioco and p.created_at >= g.dal and p.created_at < g.al))
  order by lower(p.nome), p.punti desc, p.created_at asc
$$;
grant execute on function classifica(text, text) to anon, authenticated;

-- Winners of every closed race that had at least one game, newest first, with the prize status (panel only).
create or replace function vincitori()
returns table (concerto_id uuid, live_data date, live_citta text, live_locale text, gioco text, nome text, punti integer, consegnato boolean)
language sql stable security definer set search_path = public as $$
  select g.concerto_id, g.live_data, g.live_citta, g.live_locale, g.gioco, w.nome, w.punti, coalesce(pr.consegnato, false)
  from gare_tutte() g
  left join lateral (
    select p.nome, p.punti from punteggi p
    where p.gioco = g.gioco and p.created_at >= g.inizio and p.created_at < g.fine
    order by p.punti desc, p.created_at asc limit 1
  ) w on true
  left join premi pr on pr.concerto_id = g.concerto_id
  where g.fine <= now() and w.nome is not null and is_admin()
  order by g.fine desc
$$;
revoke execute on function vincitori() from public, anon;
grant execute on function vincitori() to authenticated;
