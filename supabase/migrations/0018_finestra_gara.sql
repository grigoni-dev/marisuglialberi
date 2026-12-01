-- 0018 · La finestra della gara si può decidere a mano dal pannello.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0014 (gara) e la 0017 (vincitori con Instagram). Si può rieseguire senza danni.
--
-- By default a race still runs from one public gig to the next. From the panel the band can set
-- the start and end of the race running now: gigs inside that window no longer close it.
-- When a hand-made window ends, the next race is automatic again (until the next gig).

create table if not exists gara_finestre (
  id uuid primary key default gen_random_uuid(),
  inizio timestamptz not null,
  fine timestamptz not null,
  created_at timestamptz not null default now(),
  check (fine > inizio)
);
alter table gara_finestre enable row level security;
drop policy if exists "admin gestisce le finestre" on gara_finestre;
create policy "admin gestisce le finestre" on gara_finestre for all to authenticated
  using (is_admin()) with check (is_admin());

-- Prizes are now tied to the race (its closing moment), not to a gig: a race can end without one.
create table if not exists premi_gare (
  fine timestamptz primary key,
  consegnato boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table premi_gare enable row level security;
drop policy if exists "admin gestisce i premi delle gare" on premi_gare;
create policy "admin gestisce i premi delle gare" on premi_gare for all to authenticated
  using (is_admin()) with check (is_admin());
-- Carry over the prizes already marked (they were keyed by the gig that closed the race).
insert into premi_gare (fine, consegnato, updated_at)
select inizio_live(c.data, c.ora), p.consegnato, p.updated_at
from premi p join concerti c on c.id = p.concerto_id
on conflict (fine) do nothing;

-- Every race: when it opened, when it closes, which game counts, and what closes it
-- (a gig, or a window set by hand).
drop function if exists gare_tutte();
create or replace function gare_tutte()
returns table (inizio timestamptz, fine timestamptz, gioco text, concerto_id uuid, live_data date, live_citta text, live_locale text,
               manuale boolean, finestra_id uuid)
language sql stable security definer set search_path = public as $$
  with live as (
    select id, inizio_live(data, ora) as t, data, citta, locale
    from concerti
    where pubblicato and not privato
  ),
  chiusure as (
    -- Gigs close a race, unless they fall inside a window set by hand...
    select l.t, l.id, l.data, l.citta, l.locale, false as manuale, null::uuid as finestra_id, null::timestamptz as inizio_manuale
    from live l
    where not exists (select 1 from gara_finestre f where l.t > f.inizio and l.t < f.fine)
    union all
    -- ...and every window set by hand closes its race at its end.
    select f.fine, null, null, null, null, true, f.id, f.inizio from gara_finestre f
  ),
  scelte as (
    select * from chiusure where t <= now()
    union all
    (select * from chiusure where t > now() order by t limit 1)
  ),
  con_prima as (
    select c.*, lag(c.t) over (order by c.t) as prima from scelte c
  ),
  gare as (
    select
      greatest(
        coalesce(case when cp.manuale then cp.inizio_manuale else cp.prima end, '-infinity'::timestamptz),
        coalesce((select max(r.quando) from gara_ripartenze r where r.quando < cp.t and r.quando <= now()), '-infinity'::timestamptz)
      ) as inizio,
      cp.*
    from con_prima cp
  )
  select
    g.inizio,
    g.t,
    coalesce((select r.gioco from gara_ripartenze r where r.quando <= least(g.t, now()) order by r.quando desc limit 1), 'tequila'),
    g.id, g.data, g.citta, g.locale, g.manuale, g.finestra_id
  from gare g
  union all
  -- Nothing ahead (no gig, no window): the race runs with no end.
  select
    greatest(
      coalesce((select max(t) from chiusure where t <= now()), '-infinity'::timestamptz),
      coalesce((select max(quando) from gara_ripartenze where quando <= now()), '-infinity'::timestamptz)
    ),
    null,
    coalesce((select gioco from gara_ripartenze where quando <= now() order by quando desc limit 1), 'tequila'),
    null, null, null, null, false, null
  where not exists (select 1 from chiusure where t > now())
$$;
grant execute on function gare_tutte() to anon, authenticated;

-- The race running now and the last closed one. "manuale" and "finestra_id" tell the panel
-- whether the dates were set by hand.
drop function if exists gare();
create or replace function gare()
returns table (gara text, inizio timestamptz, fine timestamptz, gioco text, live_data date, live_citta text, live_locale text,
               manuale boolean, finestra_id uuid)
language sql stable security definer set search_path = public as $$
  (select 'corrente', nullif(inizio, '-infinity'), fine, gioco, live_data, live_citta, live_locale, manuale, finestra_id
   from gare_tutte() where fine is null or fine > now() order by fine nulls last limit 1)
  union all
  (select 'precedente', nullif(inizio, '-infinity'), fine, gioco, live_data, live_citta, live_locale, manuale, finestra_id
   from gare_tutte() where fine <= now() order by fine desc limit 1)
$$;
grant execute on function gare() to anon, authenticated;

-- Recreated because they read gare() (same bodies as 0014 and 0017).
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

create or replace function ultimo_vincitore()
returns table (gioco text, nome text, punti integer)
language sql stable security definer set search_path = public as $$
  select g.gioco, w.nome, w.punti
  from (select * from gare() where gara = 'precedente') g
  cross join lateral vincitore_di(g.gioco, coalesce(g.inizio, '-infinity'), g.fine) w
  where w.nome is not null
$$;
grant execute on function ultimo_vincitore() to anon, authenticated;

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

-- Panel: winners of every closed race, keyed by when the race closed.
drop function if exists vincitori();
create or replace function vincitori()
returns table (fine timestamptz, manuale boolean, concerto_id uuid, live_data date, live_citta text, live_locale text, gioco text,
               nome text, punti integer, instagram text, primo_nome text, primo_punti integer, consegnato boolean)
language sql stable security definer set search_path = public as $$
  select g.fine, g.manuale, g.concerto_id, g.live_data, g.live_citta, g.live_locale, g.gioco,
         w.nome, w.punti, w.instagram, w.primo_nome, w.primo_punti, coalesce(pr.consegnato, false)
  from gare_tutte() g
  cross join lateral vincitore_di(g.gioco, g.inizio, g.fine) w
  left join premi_gare pr on pr.fine = g.fine
  where g.fine <= now() and is_admin()
  order by g.fine desc
$$;
revoke execute on function vincitori() from public, anon;
grant execute on function vincitori() to authenticated;

-- The nightly clean-up of Instagram handles (0017) reads gare_tutte(): reschedule it unchanged,
-- so it keeps working after the function was recreated.
select cron.schedule('pulizia-instagram', '41 3 * * *', $$
  delete from public.punteggi_contatti c
  using public.punteggi p
  where p.id = c.punteggio_id
    and p.created_at < coalesce((select max(fine) from public.gare_tutte() where fine <= now() - interval '30 days'), '-infinity');
$$);
