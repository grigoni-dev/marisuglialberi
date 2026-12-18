-- 0020 · Plettro: le impostazioni personali di ogni membro, per canzone.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod.
-- Richiede la 0019 (plettro_brani, is_band). Si può rieseguire senza danni.
--
-- The key is the band's; capo, chord simplification, scroll speed and text size are each member's
-- own. Every member reads and writes only their own rows. Deleting a song deletes its settings.

create table if not exists plettro_impostazioni (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  brano_id text not null references plettro_brani (id) on delete cascade,
  dati jsonb not null default '{}'::jsonb check (jsonb_typeof(dati) = 'object' and pg_column_size(dati) < 2000),
  aggiornata timestamptz not null default now(),
  primary key (user_id, brano_id)
);
alter table plettro_impostazioni enable row level security;

drop policy if exists "ognuno gestisce le sue impostazioni" on plettro_impostazioni;
create policy "ognuno gestisce le sue impostazioni" on plettro_impostazioni for all to authenticated
  using (user_id = auth.uid() and is_band()) with check (user_id = auth.uid() and is_band());

create or replace function plettro_impostazioni_timbro()
returns trigger language plpgsql set search_path = public as $$
begin
  new.aggiornata := now();
  return new;
end;
$$;
drop trigger if exists plettro_impostazioni_timbro on plettro_impostazioni;
create trigger plettro_impostazioni_timbro before insert or update on plettro_impostazioni
  for each row execute function plettro_impostazioni_timbro();
