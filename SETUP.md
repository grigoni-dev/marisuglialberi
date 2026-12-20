# Messa online e gestione

Il sito gira su **Vercel**. I dati (richieste di ingaggio, e poi date e foto) stanno su **Supabase**. Le email delle richieste partono con **Resend**. Il codice è su GitHub: https://github.com/grigoni-dev/marisuglialberi.

Tutti gli account si creano con **la Gmail del progetto**, mai con la casella personale di qualcuno. Così il sito si può passare di mano.

Le chiavi segrete non si scrivono mai in chat né in un file che finisce su GitHub: vanno solo nel file `.env` sul proprio computer e nelle impostazioni di Vercel.

## 1. Supabase (database)

Servono **due progetti**, entrambi in **Europa, Irlanda** (`eu-west-1`):

- `marisuglialberi-dev`: per le prove, collegato al `.env` sul computer;
- `marisuglialberi-prod`: il sito pubblicato, collegato a Vercel.

Il piano gratuito permette due progetti per organizzazione. Un progetto senza attività va in pausa dopo una settimana: si riattiva dalla dashboard con *Restore*.

Per **ciascuno dei due** progetti:

1. supabase.com → *New project*. Organizzazione: quella del progetto. Nome come sopra. **Region: West EU (Ireland)**. Scegli una password del database e conservala (non serve al sito, ma serve a chi gestisce).
2. **SQL Editor** → *New query* → incolla tutto il file `supabase/migrations/0001_richieste.sql` → *Run*. Deve dire "Success. No rows returned". Si può rieseguire senza danni.
3. **Authentication → Sign In / Providers → Email**: disattiva *Allow new users to sign up*. Gli accessi al pannello li creeremo noi a mano.
4. **Project Settings → API Keys** (o *Data API*): servono tre valori.
   - *Project URL* → `PUBLIC_SUPABASE_URL`
   - chiave *anon* / *publishable* → `PUBLIC_SUPABASE_ANON_KEY`
   - chiave *service_role* / *secret* (segreta, non va mai nel browser) → `SUPABASE_SERVICE_ROLE_KEY`

   I valori di **dev** vanno nel file `.env` sul computer. Quelli di **prod** vanno su Vercel (passo 3).

### Migrazioni

Le migrazioni si eseguono a mano nel SQL Editor, in ordine, **prima su dev e poi su prod**. Se il codice nuovo usa una colonna nuova, la migrazione va eseguita su prod **prima** di pubblicare.

| File | Cosa fa | dev | prod |
|---|---|---|---|
| `0001_richieste.sql` | Richieste di ingaggio e limite di richieste | ✅ 12/11/2026 | ✅ 12/11/2026 |
| `0002_date_e_pannello.sql` | Pannello admin (`staff`), date dei concerti, vista pubblica `concerti_pubblici`, lettura delle richieste dal pannello | ✅ 12/11/2026 | ✅ 12/11/2026 |
| `0003_foto.sql` | Galleria foto (tabella `foto` e bucket `foto` nello Storage) | ✅ 12/11/2026 | ✅ 12/11/2026 |
| `0004_giorni_occupati.sql` | "Siamo liberi quella sera?": vista con i soli giorni occupati | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0005_frasi_e_testimonianze.sql` | Frasi celebri (con le prime 7) e testimonianze | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0006_mappa.sql` | Coordinate delle città per la mappa del giro (`lat`, `lng` e la vista pubblica aggiornata) | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0007_ospiti.sql` | Albo d'oro degli ospiti sul palco | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0008_pulizia.sql` | Pulizia automatica con `pg_cron`: limite di richieste dopo 1 ora, richieste dopo 2 anni | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0009_collab.sql` | Collaboratori (`collab`) e scelta del DJ nelle richieste (`dj_tipo`, `dj_collab`) | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0010_merch.sql` | Merch (articoli e foto) e categoria "Grafica e disegni" in Collab | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0011_giochi.sql` | Punteggi dei giochi e funzione `classifica` | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0012_gara.sql` | La gara dei giochi va da un live pubblico al successivo (`gare()`, `classifica` per periodo) | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0013_caddy.sql` | Terzo gioco "In Caddy fino in Toscana" nella classifica | ✅ 13/11/2026 | ✅ 13/11/2026 |
| `0014_canzoni_e_gara.sql` | Canzoni richieste ("Chiedicela"); gara su un solo gioco, ripartenze, premi consegnati, storico dei vincitori | ✅ 30/11/2026 | ✅ 30/11/2026 |
| `0015_video.sql` | Video (Instagram e YouTube) gestiti dal pannello, uno in evidenza, con i primi due | ✅ 30/11/2026 | ✅ 30/11/2026 |
| `0016_video_lettura.sql` | Correzione della 0015: il pubblico può leggere i video (la regola non chiama più `is_admin()` per `anon`) | ✅ 30/11/2026 | ✅ 30/11/2026 |
| `0017_instagram_giocatori.sql` | Instagram facoltativo e privato dei giocatori (`punteggi_contatti`), vincitore = primo contattabile, `ultimo_vincitore()` pubblico, pulizia dopo 30 giorni | ✅ 1/12/2026 | ✅ 1/12/2026 |
| `0018_finestra_gara.sql` | Finestra della gara decisa a mano dal pannello (`gara_finestre`), premi legati alla gara (`premi_gare`, con i premi già segnati ripresi) | ✅ 1/12/2026 | ✅ 1/12/2026 |
| `0019_plettro_canzoniere.sql` | Canzoniere della band di Plettro: membri (`plettro_membri`, funzione `is_band()`), canzoni (`plettro_brani`, già con le 43 della scaletta, solo titoli) e scalette (`plettro_scalette`), leggibili e modificabili solo dai membri | ✅ 18/12/2026 | ✅ 18/12/2026 |
| `0020_plettro_impostazioni.sql` | Impostazioni personali di Plettro (`plettro_impostazioni`): capotasto, semplificazione, velocità e dimensione del testo di ogni membro, per canzone; ognuno vede e scrive solo le sue | ✅ 18/12/2026 | ✅ 18/12/2026 |
| `0021_plettro_commenti_versioni.sql` | Note della band sulle canzoni (`plettro_commenti`) e storico delle ultime 5 versioni di ogni canzone (`plettro_versioni`, scritto dal database), admin della band (`plettro_membri.admin`) e ripristino (`plettro_ripristina`, solo l'admin) | ✅ 18/12/2026 | ✅ 18/12/2026 |
| `0022_merch_prenotazioni.sql` | Prenotazioni del merch dal sito (`merch_prenotazioni`, pulizia dopo 6 mesi) e i 6 articoli arrivati a dicembre al posto dei 4 provvisori | ✅ 20/12/2026 | ✅ 20/12/2026 |

## 2. Resend (email delle richieste)

1. resend.com → account con la Gmail del progetto → **API Keys** → *Create API key* (permesso *Sending access*) → `RESEND_API_KEY`.
2. `EMAIL_NOTIFICHE` = la Gmail del progetto: lì arrivano le richieste.
3. Finché non c'è un dominio, `EMAIL_FROM` resta `Mari sugli alberi <onboarding@resend.dev>`. In questo modo Resend consegna **solo** all'indirizzo con cui è stato creato l'account: per noi va bene, perché le notifiche arrivano proprio lì.
4. Il piano gratuito manda al massimo 100 email al giorno: per le richieste di ingaggio basta e avanza.

## 3. Vercel (il sito)

1. Sul computer: `vercel login` con la Gmail del progetto. Lo stesso account si usa su vercel.com.
2. vercel.com → *Add New → Project* → *Import Git Repository*. Si collega GitHub e si sceglie `grigoni-dev/marisuglialberi`. Il repository è pubblico apposta: con il piano gratuito, un repository privato si pubblica solo se i commit sono del proprietario dell'account Vercel.
3. Vercel riconosce Astro da solo. Prima di *Deploy*, apri **Environment Variables** e inserisci (con i valori di **prod**):
   - `SITE_URL` = `https://marisuglialberi.it`
   - `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_NOTIFICHE`
   - `RATE_LIMIT_SALT` = una stringa casuale lunga (per esempio da `openssl rand -hex 24`)
4. *Deploy*. Il nome del progetto su Vercel è `marisuglialberi`, così l'indirizzo tecnico è `marisuglialberi.vercel.app` (quello pubblico è il dominio, vedi sotto).
5. Da qui in poi **ogni push su `main` pubblica il sito**.

Le funzioni del sito girano a Dublino (`regions: ["dub1"]` in `vercel.json`), vicino al database in Irlanda.

## Dominio (marisuglialberi.it)

Il dominio è registrato su **Aruba** (rinnovo annuale da lì) e punta al sito su Vercel. I DNS restano su Aruba, così lì si possono aggiungere anche i record per le email (Resend).

**Su Vercel** (già fatto il 30/11/2026): progetto `marisuglialberi` → *Settings → Domains*, con `marisuglialberi.it` come indirizzo principale e `www.marisuglialberi.it` che rimanda lì (308).

**Su Aruba**: area clienti → *Gestione domini* → `marisuglialberi.it` → **Gestione DNS** (a volte *Pannello DNS*). Si cancellano gli eventuali record A e CNAME già presenti su `@` e `www` (quelli della pagina di parcheggio di Aruba) e si inseriscono:

| Tipo | Nome | Valore |
|---|---|---|
| A | `@` (vuoto, il dominio nudo) | `216.198.79.1` |
| CNAME | `www` | `b6c3927e35f86aef.vercel-dns-017.com.` |

I valori esatti si rileggono sempre con `vercel domains verify marisuglialberi.it` e `vercel domains verify www.marisuglialberi.it` (sezione `records`), o in Vercel → *Settings → Domains*.

Dopo qualche minuto (al massimo qualche ora) Vercel verifica i record e crea da solo il certificato HTTPS. `marisuglialberi.vercel.app` continua a funzionare, quindi i QR già stampati non si rompono.

## Kit per chi organizza

I testi del kit (bio e scheda tecnica) stanno in `src/lib/kit.ts`; i file da scaricare in `public/kit/`. Se cambia la scheda tecnica:
1. si aggiorna `src/lib/kit.ts`;
2. si rigenera il PDF aprendo `/kit/rider` e stampandolo in PDF (A4, con lo sfondo) come `public/kit/rider-tecnico.pdf`;
3. si rifà lo ZIP: dentro `public/kit`, `zip -r -X mari-sugli-alberi-kit.zip rider-tecnico.pdf mari-sugli-alberi-logo-* foto`.

## Controllare la pulizia automatica

Nel SQL Editor di ciascun progetto: `select jobname, schedule, active from cron.job order by jobname;` deve mostrare `pulizia-limiti` (`17 * * * *`), `pulizia-richieste` (`23 3 * * 0`) e, dalla 0017, `pulizia-instagram` (`41 3 * * *`), tutti attivi.

## Statistiche

Le visite si contano con **Vercel Web Analytics**: niente cookie e nessun dato personale, quindi non serve il banner. Si attiva una volta sola: Vercel → progetto `marisuglialberi` → **Analytics** → **Enable**. I numeri si leggono nella stessa pagina. Il piano Hobby include un numero limitato di eventi al mese, che per un sito di band basta.

## 4. Prova completa

1. Apri il sito, vai in fondo alla home e manda una richiesta dal modulo "Portaci alla tua festa".
2. Deve comparire "Ricevuto!", deve arrivare l'email sulla Gmail del progetto, e su Supabase (prod) → *Table Editor* → `richieste` deve esserci una riga.
3. Poi cancella la riga di prova dal Table Editor.

## Sviluppo in locale

```sh
cp .env.example .env   # e riempi i valori del progetto dev
npx astro dev --background
```

Senza chiavi il sito funziona lo stesso: il modulo risponde "non ancora attivo".

## Gestire chi accede al pannello

Il pannello è su `/admin`. Per scelta della band c'è **un solo accesso condiviso**, con la Gmail del progetto. Va creato su **entrambi** i progetti Supabase (dev e prod).

**Creare l'accesso**
1. Supabase → **Authentication → Users → Add user → Create new user**: email = la Gmail del progetto, una password robusta, **Auto Confirm User** attivo.
2. **SQL Editor** → incolla ed esegui (al posto dell'indirizzo, la Gmail del progetto):
   ```sql
   insert into staff (user_id, ruolo)
   select id, 'admin' from auth.users where email = 'GMAIL-DEL-PROGETTO'
   on conflict (user_id) do nothing;
   ```
3. Su `/admin` si entra con quell'email e quella password.

**Vedere chi ha accesso**: `select u.email, s.ruolo from staff s join auth.users u on u.id = s.user_id;`

**Togliere l'accesso**: `delete from staff where user_id = (select id from auth.users where email = '…');`, poi si può eliminare l'utente da Authentication → Users.

**Password dimenticata**: Authentication → Users → l'utente → *Send password recovery*, oppure si imposta una password nuova dallo stesso menu.

## Canzoniere della band (Plettro)

Su `/plettro` → Canzoni la band entra con **un account a testa** (email e password) e vede canzoni e scalette condivise. Chi non è nella tabella `plettro_membri` non vede niente. Gli account vanno creati su **entrambi** i progetti Supabase (dev e prod), dopo la migrazione 0019.

**Aggiungere un membro**
1. Supabase → **Authentication → Users → Add user → Create new user**: l'email del membro, una password (gliela dai tu, poi può cambiarla con *Send password recovery*), **Auto Confirm User** attivo.
2. **SQL Editor** → incolla ed esegui, con l'email e il nome che comparirà in Plettro («ultima modifica di …»):
   ```sql
   insert into plettro_membri (user_id, nome)
   select id, 'Giova' from auth.users where email = 'EMAIL-DEL-MEMBRO'
   on conflict (user_id) do update set nome = excluded.nome;
   ```
3. Il membro apre `/plettro`, Canzoni → «Entra nel canzoniere».

**Vedere i membri**: `select m.nome, u.email from plettro_membri m join auth.users u on u.id = m.user_id;`

**Togliere un membro**: `delete from plettro_membri where user_id = (select id from auth.users where email = '…');`. Le canzoni restano; al prossimo aggiornamento il suo telefono non legge più niente.

**Scaletta dal vivo**: usa Supabase Realtime (solo presenza, niente tabelle). Non serve configurare niente: basta che in Supabase → Project Settings → Realtime resti consentito l'accesso ai canali pubblici, come di default. Il **karaoke sul maxischermo** usa lo stesso canale: anche lì non c'è niente da configurare.

**Impostazioni personali**: dopo la migrazione 0020 ognuno ritrova capotasto, semplificazione, velocità e dimensione del testo su ogni dispositivo con cui entra. Non c'è niente da gestire: le righe sono di ciascun membro e spariscono se si elimina la canzone o l'account. Se la 0020 manca, il canzoniere funziona lo stesso e le impostazioni restano in attesa sul telefono.

**Note e versioni** (migrazione 0021): sotto ogni canzone della band ci sono le «Note della band» e, tra i pannelli del lettore, le «Versioni precedenti». Si vedono solo con la rete; senza la 0021 non compaiono. L'**admin della band** rimette una versione ed elimina le note degli altri. Va scelto con una riga nel SQL Editor, su dev e su prod:
```sql
update plettro_membri set admin = true
where user_id = (select id from auth.users where email = 'EMAIL-DELL-ADMIN');
```
Per toglierlo, la stessa riga con `admin = false`. Conta come admin anche l'account del pannello `/admin`. Il membro vede il cambio al prossimo aggiornamento del canzoniere.

**Verificare le policy senza toccare dev o prod**: in `supabase/verifiche/` ci sono gli script che provano le RLS con un membro, un estraneo e l'admin (`plettro_rls.sql`, poi `plettro_impostazioni_rls.sql` e `plettro_commenti_versioni_rls.sql`). Va eseguito solo su un Postgres locale vuoto (dentro c'è scritto come): non su dev né su prod.
