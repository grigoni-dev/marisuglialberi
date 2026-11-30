-- 0016 · Correzione della 0015: il pubblico non riusciva a leggere i video.
-- La regola di lettura chiamava is_admin(), che i visitatori (anon) non possono eseguire.
-- Si esegue nel SQL Editor di Supabase: prima sul progetto dev, poi su prod. Si può rieseguire senza danni.

drop policy if exists "pubblico legge i video pubblicati" on video;
-- Visitors: only published videos, without touching is_admin().
create policy "pubblico legge i video pubblicati" on video for select to anon using (pubblicato);
-- Logged in: published videos, plus the hidden ones for the admin (the panel lists them all).
drop policy if exists "chi è collegato legge i video" on video;
create policy "chi è collegato legge i video" on video for select to authenticated using (pubblicato or is_admin());
