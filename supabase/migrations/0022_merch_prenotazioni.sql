-- 0022 · Merch vero (dicembre 2026) e prenotazioni dal sito.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0008 (pg_cron) e la 0010 (merch). Si può rieseguire senza danni.

-- ===========================================================================
-- Prenotazioni. Il sito non vende: chi prenota lascia nome e contatto,
-- la band gli tiene da parte l'articolo e gli scrive. Scrive solo l'API (service role).
-- ===========================================================================
create table if not exists merch_prenotazioni (
  id uuid primary key default gen_random_uuid(),
  merch_id uuid references merch on delete set null,
  articolo text not null check (char_length(articolo) between 2 and 80),  -- the item's name when booked
  taglia text check (char_length(taglia) <= 10),
  nome text not null check (char_length(nome) between 2 and 80),
  contatto text not null check (char_length(contatto) between 3 and 120),
  stato text not null default 'nuova' check (stato in ('nuova', 'fatta')),
  created_at timestamptz not null default now()
);
create index if not exists merch_prenotazioni_data_idx on merch_prenotazioni (created_at desc);
alter table merch_prenotazioni enable row level security;
drop policy if exists "admin gestisce le prenotazioni del merch" on merch_prenotazioni;
create policy "admin gestisce le prenotazioni del merch" on merch_prenotazioni for all to authenticated
  using (is_admin()) with check (is_admin());

-- Ogni domenica notte: le prenotazioni più vecchie di sei mesi (lo promette la pagina /privacy).
select cron.schedule('pulizia-prenotazioni-merch', '29 3 * * 0', $$
  delete from public.merch_prenotazioni where created_at < now() - interval '6 months';
$$);

-- ===========================================================================
-- Il merch arrivato a dicembre 2026 prende il posto dei quattro articoli provvisori della 0010.
-- I provvisori si tolgono solo se non hanno foto; i nuovi si aggiungono solo se mancano.
-- Graphic credits are picked from Collab in the panel, where the artists live.
-- ===========================================================================
delete from merch m
where m.nome in ('Berretto invernale stampato', 'Berretto invernale ricamato', 'T-shirt', 'Felpa')
  and not exists (select 1 from merch_foto f where f.merch_id = m.id);

insert into merch (nome, taglie, ordine)
select v.n, v.t, v.o from (values
  ('Felpa bianca «Surf»', array['M', 'L'], 1),
  ('T-shirt bianca «Surf»', array['S', 'M', 'L', 'XXL'], 2),
  ('T-shirt bianca «Non ho capito un cazzo»', array['S', 'M', 'L', 'XXL'], 3),
  ('T-shirt bianca «Pacco di fuori»', array['S', 'M', 'L', 'XXL'], 4),
  ('T-shirt nera «Menomale»', array['S', 'M', 'L', 'XXL'], 5),
  ('Berretto nero «Mari Christmas»', null::text[], 6)
) as v(n, t, o)
where not exists (select 1 from merch m where m.nome = v.n);
