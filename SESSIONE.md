# Diario di lavoro – sito Mari sugli alberi

## Dove siamo rimasti (2 dicembre 2026)

Il sito è online su **https://marisuglialberi.it** (dominio su Aruba, DNS verso Vercel; `www`, `http` e `marisuglialberi.vercel.app` portano tutti lì). Ci sono queste pagine:
- home ("Il retro del vinile"), con il modulo "Portaci alla tua festa" (DJ: no, Chambers o un altro DJ da Collab), "Siamo liberi quella sera?", "Fate anche…?" con "Chiedicela", la sezione B4 "In video" e la foto di gruppo in fondo alle note di copertina;
- `/link`, `/date` (con l'archivio e la mappa "Il giro delle osterie"), `/foto` ("Foto e video"), `/kit` (con il rider su fondo bianco e la lista dei canali), `/collab`, `/merch` (vetrina con "Lo voglio"), `/privacy`;
- `/gioco` ("Gioca" nel menu, anche sul computer), con tre giochi. **La gara vale su un solo gioco**, scelto dal pannello (ora "3 tequila"); gli altri hanno solo la classifica "di sempre";
- il pannello `/admin`, con le schede Date, Richieste, Canzoni, Video, Foto, Frasi, Testimonianze, Ospiti, Collab, Merch e Giochi.

Le migrazioni sono eseguite su dev e su prod fino alla **0022**, e la pulizia automatica dei dati è attiva.

**Cookie:** il sito di suo non ne usa. L'eccezione sono i lettori di Instagram e YouTube, che si caricano con la pagina solo dopo "Carica sempre i video" (scelta revocabile dalla Privacy). Prima c'è un'anteprima: quella di YouTube passa dal nostro dominio.

Le Fasi 1 e 2 sono complete. Della Fase 3 sono fatti la mappa, l'albo degli ospiti e i giochi; "Stasera" è in sospeso e "Avvisami" aspetta il dominio su Resend. Il controllo Impeccable di tutto il sito ha dato 20/20 (`.impeccable/audit-2026-11-13.md`); dopo i lavori del 30/11 non è stato rifatto (la skill non era disponibile).

## Da qui si riparte

0. **3 tequila (23/12):** provare dal telefono brindisi, cicchetti e tregua. Il brindisi a 50 bevute di fila (x4) si raggiunge? Celi e Coraz ora reggono il confronto con Giova? Se il gioco resta troppo duro, la riserva è una salita più dolce (un livello ogni 35 secondi, tetti più bassi). Non servono migrazioni.
0. **Note e versioni (18/12):** migrazione 0021 eseguita su dev e prod, admin della band scelto. Da provare: una nota scritta da un telefono si vede su un altro; una modifica a una canzone crea una versione; l'admin ne rimette una.
0. **Riscaldamento guidato (18/12):** Voce → Intonazione. Da provare sul telefono con una voce vera, con e senza cuffie: i gradini si accendono davvero quando prendi la nota? 0,6 secondi entro 25 cent sono troppo severi o troppo larghi? La sirena si segue bene? Il giro a tempo è alla velocità giusta (usa i BPM dell'intonazione)? Provarlo con una voce femminile e una maschile. In sviluppo è stato provato con una voce simulata.
0. **Parti per strumento (18/12):** ognuno sceglie «Il tuo strumento» nel lettore e scrive la sua parte in «Parti per strumento» (per esempio il giro di basso del ritornello, le armonie dei cori). Da provare dopo la pubblicazione: scrivere una parte su un telefono e ritrovarla su quello di un altro membro; la voce con e senza accordi in modalità palco. Non servono migrazioni.
0. **Riempire il canzoniere (18/12):** Canzoni → «Solo da completare» → una canzone → «Cerca testo e accordi», copiare la versione giusta, incollarla, controllare gli accordi, «Salva e passa alla prossima». Conviene dividersi le 43 canzoni. Provare la pulizia con pagine di siti diversi (Accordi e Spartiti, Ultimate Guitar, altri), da telefono e da computer, e annotare cosa non viene tolto.
0. **Impostazioni personali (18/12):** migrazione 0020 eseguita su dev e prod. Da provare dopo la pubblicazione: cambiare il capotasto su un telefono, ritrovarlo su un altro dispositivo con lo stesso account, e controllare che un altro membro veda ancora quello della canzone.
0. **Karaoke sul maxischermo (18/12):** provarlo prima di un live con il portatile collegato a un televisore. Aprire la scaletta, «Karaoke sul maxischermo», accedere al canzoniere sul portatile, poi aprire il palco dal telefono. Controllare che cambi canzone con «Dopo», che la riga arrivi con «Ascolta» e con un tocco, e che il testo si legga dal fondo della sala. Per il karaoke servono il testo e i BPM nelle canzoni del repertorio. Per la SIAE, chiedere a chi organizza (vedi `LOGICHE.md`). Non servono migrazioni.
1. **Plettro (`/plettro`) su telefono e tablet veri**, dopo la pubblicazione: aggiungerlo alla schermata Home di un iPhone/iPad e di un Android e verificare che si apra a schermo intero. Accordatore: precisione sulle corde basse del basso (Si0), errori d'ottava, latenza, microfono nell'app installata su iOS. **Lettore di canzoni (fase 2):** incollare un testo vero, modalità palco con schermo acceso (Wake Lock su iOS solo da 16.4), pedale Bluetooth, uso offline in aereo, backup e ripristino su un altro telefono. **Fase 4 (voce e metronomo):** il metronomo a tempo lungo (con lo schermo bloccato si ferma su iOS), il conto a voce (c'è una voce italiana?), la misura dell'estensione con una voce vera, gli esercizi con e senza cuffie (l'eco degli altoparlanti può confondere il rilevamento), la registrazione su iOS (Safari registra in mp4), la trascrizione di una melodia vera. In sviluppo è stata provata con un microfono simulato. **Repertorio e PDF:** aggiungere testo, capotasto e BPM alle canzoni del repertorio, poi stampare il PDF di una scaletta vera e provarlo a terra sul palco (si legge a due metri?). Su iPhone il PDF si apre in anteprima: da lì Condividi → Salva su File o Stampa. **Modalità ascolto (fase 3):** provare «Ascolta» con la chitarra vera su 3 canzoni della scaletta, nel lettore e in modalità palco, in una stanza silenziosa e con la band che suona. Il criterio è che il testo resti entro una riga per almeno il 90% del brano. Annotare dove si perde: accordi simili tra loro, ritornelli ripetuti, assoli. **Scaletta dal vivo:** due o più telefoni entrati nel canzoniere, stessa scaletta in modalità palco; «Dopo» su uno deve spostare gli altri in un attimo, anche con la rete del locale. Provare a sganciarsi e riagganciarsi.
2. **Provare dal telefono le novità del 30/11:** "Aggiungi al calendario" (su iPhone deve aprire il calendario, su Android Google Calendar), Foto e video (anteprime, "Carica sempre i video", revoca dalla Privacy), "Chiedicela" e la scheda Canzoni, la scelta "Un altro DJ" nel modulo, Celi più veloce nel primo gioco. Cambiare dal pannello il titolo provvisorio del reel ("Dal vivo, in un reel").
3. **La gara dei giochi si chiude l'11 dicembre a Salgareda**, all'inizio del live: il vincitore compare in /admin → Giochi → Vincitori e premi, dove si segna il premio consegnato. Decidere quale gadget dare. Dopo, scegliere dal pannello il gioco della gara successiva (se si cambia a metà, la gara riparte da zero).
4. **Merch (20/12)**: la migrazione 0022 (nata come 0019, rinumerata perché la 0019 era già di Plettro) è eseguita su dev e prod. Dal pannello: aggiungere Giulia, Monica e Giu Mangi in Collab (categoria "Grafica e disegni", con l'Instagram), scegliere la grafica di ogni articolo e caricare le foto. Infine provare una prenotazione vera dal telefono e controllare che arrivi l'email. Post e reel per i social: nella cartella `../../social/`.
5. **Resend con il dominio**: aggiungere su Aruba i record DNS che indica Resend; sblocca "Avvisami" e le email da un indirizzo `@marisuglialberi.it`. Poi QR e volantini nuovi con `marisuglialberi.it`.
6. **Contenuti dal pannello**: date nuove, foto, video, testimonianze, ospiti, collaboratori. Dopo aver inserito date passate già salvate prima della mappa: Date → "Trova le posizioni".
7. **Foto di Giovanni Marinelli**: per ora no, per scelta. Se arriva, va accanto al suo nome nelle note di copertina.
8. **Provare sul telefono pausa, musica e il Caddy** (volume, effetti, difficoltà). In locale: `/gioco/caddy?immortale`, e `&da=420` per partire da un certo km (solo in sviluppo).
9. **Statistiche**: attivare Web Analytics dal pannello di Vercel (il codice c'è già).
10. Da completare nel kit: prese di corrente; foto più grandi per la stampa.
11. Ultima rilettura dei testi con la band: Aziendale, bonus track, storia del panificio, bio del kit, didascalia della foto di gruppo.
12. **In locale manca il `.env`** in questa cartella (clone del 17/11): per provare pannello e API su dev va ricreato da `.env.example` con le chiavi di dev.
13. `npx astro check` segnala 2 errori in `src/lib/giochi/gettone.ts` (manca il tipo `Buffer`, servirebbe `@types/node`): non bloccano la build.

## Scelte sui testi (12/11/2026)

- "Osteria" diventa "Bar/Osteria".
- Non si scrive "in tutta Italia" ma "dove vuoi tu": veniamo anche nel tuo salotto.
- Il salotto, cioè il concerto a casa, è un formato a sé (A4).
- Testi dei formati e delle note di copertina rivisti dall'utente; nei crediti ci sono i soprannomi e i link Instagram dei tre.
- La band è di quattro persone: c'è anche Chambers, «lo zio» (sul sito si chiama solo Chambers), fonico e service. È nei crediti (@chambers.marco). Fa anche il dj: nel Lato A c'è la "Bonus track 2: Concerto + DJ set" e nel modulo una spunta per aggiungerlo.
- Gli slogan sono il motto in fascia nera sotto la copertina ("Uno spettacolo non richiesto, ma che tutti vogliono") e "Meno male che domani è domenica" nel piè di pagina.
- Sopra la scaletta si legge "Impara quelle che facciamo già, per cantarle con noi", non "Tutte le 43 canzoni".

## Direzione grafica scelta (12/11/2026)

**"Manifesto, ma cool".** La direzione è stata scelta con Taste tra tre proposte; l'utente ha chiesto esplicitamente un sito *cool*.
- Fondo color carta `#F3EEE4`, inchiostro `#111111`. Rosso `#C8202A` (luci di scena, energia, azioni) e teal `#1F6F6A` (pause, frasi celebri), con un teal chiaro `#D6E8E4` per i fondi (era `#CFE3DF`, schiarito per il contrasto). Il rosso e il teal a piena forza non stanno mai nella stessa schermata.
- I titoli parlano come il logo: bastone nero pesantissimo, maiuscole, righe impilate e strette. Candidati: Schibsted Grotesk 900 per i titoli e Atkinson Hyperlegible Next per il testo.
- L'attitudine cool: foto in bianco e nero ad alto contrasto (quelle serali con le luci rosse e verdi restano a colori), poche parole, molto spazio. L'occhiolino è affidato alle frasi celebri, ai bollini e al "fate anche…?".
- La pagina "Stasera" (il QR durante il concerto) può avere il fondo scuro.
- Le direzioni scartate erano: "Osteria a tarda sera" (scura e calda), "Sugli alberi" (verde, elegante) e "Occhiali da sole" (tutto nero).

## La band (risposte del passo A)

- **Mari sugli alberi**: un trio. Giova suona la chitarra acustica ed è la prima voce, Celi suona la prima chitarra acustica ed è la seconda voce, Coraz suona percussioni e batteria.
- La band esiste da ottobre 2023, quando erano in due (Giova e Coraz). Il primo concerto è stato in un panificio: 4 ore di musica, con tanti ospiti saliti sul palco a suonare con loro.
- Il set è acustico ma molto energico e coinvolgente. Giocano con il pubblico e spesso bevono con lui. Lo spettacolo somiglia quasi a un cabaret.
- Il loro posto naturale sono le osterie. Hanno anche un "animo corporate": hanno già suonato a matrimoni ed eventi aziendali, e chi c'era è rimasto molto contento.
- **Repertorio**: cover, soprattutto in italiano. La scaletta arriverà.
- **Atmosfera**: gioviale, energica, autoironica. Interessanti, coinvolgenti, riconosciuti.
- **Cosa non devono sembrare**: saccenti, distaccati dal pubblico.
- **A cosa serve il sito**: è una vetrina, con foto, video, chi siamo, prossime date e merch. Soprattutto serve a **trovare nuovi ingaggi**.
- **Da dove arrivano le persone**: QR code e Instagram, quindi quasi sempre dal telefono.
- **Materiale che c'è già**: logo (forse da aggiornare insieme), foto, video, musica e profili social. I testi si scrivono insieme.
- **Dominio**: all'inizio nessuno, il sito stava su `marisuglialberi.vercel.app`. Dal 30/11/2026 c'è `marisuglialberi.it` (Aruba).

## Feature: priorità e stato

Si fanno tutte. L'ordine dice cosa viene prima. Il numero tra parentesi è quello della proposta originale.

Stati: ⚪ da fare · 🟠 bloccata (manca materiale) · 🔵 in corso · ✅ fatta. Il 🔵 nella colonna "Peso" vuol dire invece "servizio esterno".
Peso: 🟢 statica · 🟡 con pannello · 🔵 servizio esterno

### Fase 1: prima uscita (il sito serve a trovare ingaggi)

| # | Feature | Peso | Stato | Cosa serve |
|---|---|---|---|---|
| 1 | "Portaci alla tua festa": modulo guidato con notifica sulla Gmail (3) | 🟡🔵 | 🔵 | Modulo e API fatti, nella home. Servizio email scelto: Resend. Mancano Supabase, Resend e la conferma di `LOGICHE.md` |
| 2 | Formati per gli eventi: bar/osteria, matrimonio, aziendale, salotto (9) | 🟢 | 🔵 | Nella home (Lato A), con la bonus track dello spettacolo a tema. Il salotto è stato aggiunto dall'utente il 12/11. Testi provvisori da rivedere con la band |
| 3 | Chi siamo: il trio e la storia del panificio (1) | 🟢 | 🔵 | Nella home (Note di copertina). Testo provvisorio da rivedere |
| 4 | Link in bio per Instagram e per i QR (6) | 🟢 | 🔵 | Pagina `/link` fatta, a fondo scuro: prossima data (o il motto), Instagram, il sito, "Fate anche…?", "Portaci alla tua festa". Spotify collegato (profilo artista), anche nel piè di pagina della home. Prima: Instagram: https://www.instagram.com/marisuglialberi/ (YouTube non c'è ancora) |
| 5 | Prossime date con .ics e archivio (2) | 🟡 | ✅ | Pannello `/admin` (un accesso condiviso), date in home, `/link` e `/date` con l'archivio, file .ics. Feste private senza locale. Migrazione 0002 su dev e prod. Mancano le date vere, da inserire dal pannello |
| 6 | Foto (galleria con visore) e video (4) | 🟡 | ✅ foto · 🟠 video | Galleria unica `/foto` caricata dal pannello, con visore e tasto Scarica. Foto del pubblico pubblicate con la nota per toglierle. Migrazione 0003 su dev e prod. Video: manca il canale YouTube |
| 7 | Kit per gli organizzatori (11) | 🟢 | ✅ | `/kit`: bio corta e lunga da copiare, scheda tecnica, rider in PDF (`/kit/rider`), logo SVG e PNG, 6 foto e lo ZIP con tutto. Prezzo su preventivo. Da completare: prese di corrente e lista canali, e foto più grandi per la stampa (alcune originali sono di soli 1280-1600 px) |
| 8 | Anteprime per la condivisione, Open Graph (7) | 🟢 | 🔵 | Fatti i meta tag e `public/condivisione.jpg`. Il 18/12 anche la scaletta dal vivo: in modalità palco i telefoni della band sulla stessa scaletta si seguono. Da provare con un link vero dopo la messa online |
| 9 | Statistiche senza cookie (12) | 🟢 | ✅ | Vercel Web Analytics nelle pagine pubbliche (non in `/admin` e `/grazie`). Va attivato una volta su Vercel → progetto → Analytics → Enable. Da citare nella futura pagina privacy |

### Fase 2: subito dopo

| # | Feature | Peso | Stato | Cosa serve |
|---|---|---|---|---|
| 10 | Repertorio con ricerca, "fate anche…?" (8) | 🟡 | 🔵 | Nella home (Lato B): ricerca e scaletta completa da `src/data/repertorio.json`. Manca la gestione dal pannello |
| 11 | Dicono di noi: testimonianze (10) | 🟡 | ✅ codice · 🟠 contenuti | Scheda nel pannello e sezione "Dicono di noi" nel Lato A, nascosta finché è vuota. Mancano le testimonianze vere |
| 12 | "Siamo liberi quella sera?" nel booking (16) | 🟡 | ✅ | Nel modulo, alla scelta della data. Vista `giorni_occupati` (0004): esce solo il giorno |
| 13 | Merch (5) | 🟡 | ✅ codice · 🟠 contenuti | Vetrina `/merch` (ritiro al live, spedizione su richiesta, "Lo voglio" via Instagram), scheda Merch nel pannello con più foto per articolo, credit agli artisti da Collab (categoria "Grafica e disegni"). Migrazione 0010. Mancano foto e prezzi |
| 14 | Le frasi celebri: cose dette dalla band o dai fan (19, aggiunta dall'utente) | 🟡 | ✅ | Scheda Frasi nel pannello e sezione in home (una alla volta, "Un'altra"). Le prime 7 sono nella migrazione 0005 |

### Aggiunte durante il lavoro

| # | Feature | Peso | Stato | Cosa serve |
|---|---|---|---|---|
| 20 | Collab: DJ, foto e video, altri musicisti, locali amici (aggiunta dall'utente) | 🟡 | ✅ codice · 🟠 contenuti | Pagina `/collab` e scheda nel pannello (migrazione 0009). Mancano i collaboratori, con il loro permesso |
| 21 | DJ nel modulo: Chambers, oppure un DJ dei collaboratori per matrimoni e aziende (aggiunta dall'utente) | 🟡 | ✅ | L'opzione dei collaboratori compare solo per matrimonio/aziendale e solo se c'è almeno un DJ in Collab |
| 22 | Pagina privacy e pulizia automatica dei dati | 🟢 | ✅ | `/privacy` (titolare Giovanni Rigoni) e migrazione 0008 |
| 23 | Menu a tutto schermo su telefono, con il tasto a occhiali da sole | 🟢 | ✅ | |
| 24 | Giochi arcade e classifiche (aggiunta dall'utente) | 🟡 | ✅ | `/gioco`, "3 tequila sul palco, grazie", "Arrivo comunque in ritardo" e "In Caddy fino in Toscana", in pixel art, con livelli annunciati a schermo, pausa e musica a 8 bit. Sul telefono si gioca a tutto schermo con i tasti. La gara va da un live pubblico al successivo; scheda Giochi nel pannello con i vincitori. Migrazioni 0011, 0012 e 0013 |
| 25 | Plettro: teoria, accordi e accordatore per chitarra e basso (aggiunta dall'utente, `PLETTRO.md`) | 🟢 | 🔵 fasi 1, 2, 3 (passo 1) e 4 fatte | `/plettro`, non linkata e `noindex`; login solo per il canzoniere della band. Fase 1 fatta il 18/12: accordi, scale, armonia, 13 lezioni, accordatore, installabile. Fase 2 fatta il 18/12: lettore di canzoni (libreria solo nel browser, trasporto, capotasto consigliato, semplifica, scorrimento, scalette, modalità palco, offline). Fase 4 locale fatta il 18/12: metronomo e conto iniziale, estensione e tonalità consigliata, intonazione e riscaldamento, seconde voci (7 lezioni nuove, esercizi, frasi, registrazione, trascrizione), nota da palco e tonalità della serata nelle scalette. Il 18/12 anche: repertorio della band già nella libreria (solo titoli) e PDF della scaletta da palco con il capotasto. Il 18/12 anche il canzoniere della band: canzoni e scalette su Supabase, visibili e modificabili solo dai membri (email e password: la scheda Canzoni chiede subito l'accesso), con copia offline sul telefono. Il 18/12 anche la fase 3, la modalità ascolto: «Ascolta» segue gli accordi suonati e fa avanzare il testo (solo accordi, tutto sul telefono). Da provare su telefono e tablet veri |

### Fase 3: idee in più

| # | Feature | Peso | Stato | Cosa serve |
|---|---|---|---|---|
| 15 | "Stasera": richieste dal pubblico con classifica dal vivo (13) | 🟡 | ⏸ in sospeso | L'utente non è convinto (13/11/2026): vedi "Idee per dopo" |
| 16 | Mancia digitale via PayPal (18) | 🔵 | ❌ tolta | C'era la riga "Offrici da bere" in `/link`; tolta il 30/11/2026 perché non serve più |
| 17 | Gli ospiti sul palco: albo d'oro (15) | 🟡 | ✅ codice · 🟠 contenuti | Scheda Ospiti nel pannello e albo nelle note di copertina, nascosto finché è vuoto (migrazione 0007). Mancano gli ospiti, con il loro permesso |
| 18 | Il giro delle osterie: mappa (14) | 🟡 | ✅ | In `/date`: Italia disegnata (Natural Earth, `scripts/mappa-italia.mjs`) con un punto per ogni città dei concerti passati. Le coordinate le cerca il pannello su OpenStreetMap al salvataggio (migrazione 0006) |
| 19 | "Avvisami quando suonate vicino a me" (17) | 🟡🔵 | ⏸ rimandata | Serve un dominio verificato su Resend (senza, Resend scrive solo alla Gmail del progetto). Scelte già fatte: newsletter con tutte le date pubbliche, invio a mano dal pannello, iscrizione con conferma via email e disiscrizione. Da aggiungere a `/privacy` prima di andare online |

## Il tono della scaletta

Sono 43 cover, quasi tutte italiane, che vanno dagli anni Sessanta (Mina, Caselli, Pavone) all'indie di oggi (Fulminacci, Calcutta, Coma_Cose, Baustelle). In mezzo ci sono classici da cantare tutti insieme (Battisti, Rino Gaetano, Negrita) e scelte apertamente ironiche (Sex Bomb, Geghege, Maniac, Me so' 'mbriacato).
Ne viene fuori un tono da festa trasversale, che piace a più generazioni. Il pubblico canta, nessuno si prende troppo sul serio, e l'ironia è affettuosa, non snob. Per il sito questo vuol dire: popolare, caldo, un po' da balera e da osteria, e mai "cool" in modo distaccato.

Nella scaletta ho sistemato alcuni titoli. Da confermare con la band:
- "Me so imbriagato" è diventato "Me so' 'mbriacato".
- "Time of your life" è diventato "Good Riddance (Time of Your Life)".
- "Cuccuruccucù Paloma" è diventato "Cuccurucucù" (il titolo del brano di Battiato).

## Fatto

- Feature scelte e messe in ordine di priorità (12/11/2026).
- Scaletta salvata in `src/data/repertorio.json`.
- `PRODUCT.md` scritto con `/impeccable init` e confermato. Aggiunte le frasi celebri; la voce è "cool, ma mai distaccati".
- Logo e 14 foto caricati in `assets/` (esclusi da git).
- Direzione grafica scelta: "Manifesto, ma cool".
- Logo convertito in SVG (`src/assets/logo.svg`) dal PDF. Favicon rossa con il logo.
- `DESIGN.md` scritto da Impeccable a partire dalla home. Piccoli valori da trasformare in token: il fondo rosato degli errori `#f5e1dd` e il grigio della nota nel piè di pagina `#bdb6aa`.
- Home "Il retro del vinile" costruita, con il modulo e l'API (`src/pages/api/richiesta.ts`, `supabase/migrations/0001_richieste.sql`).
- Il logo si ricava dal PDF. Per le foto non serve il credito. Instagram: https://www.instagram.com/marisuglialberi/.
- Ossatura: Astro 7.4, `@astrojs/vercel`, `@supabase/supabase-js`, `env.schema`, `vercel.json` (`dub1`), `.env.example`, `.gitignore`, `CLAUDE.md`, `src/lib/supabase.ts`. Build e check passano.

- Installati Impeccable (plugin), Playwright MCP, la CLI di Vercel, awesome-design-md (in `~/Development/riferimenti/`) e Taste.
- `gh` ha il login come `grigoni-dev`.
- Repository pubblico: https://github.com/grigoni-dev/marisuglialberi (branch `main`). È collegato a Vercel: **ogni push su `main` pubblica il sito**.

- **23/12/2026, 3 tequila più giocabile:** il primo in classifica (680 con Giova) scoraggiava gli altri. Tregua di 2,5 secondi a inizio livello (solo drink), dal livello 5 il **brindisi** (x2 a 10 bevute di fila, x3 a 25, x4 a 50; si azzera perdendo una vita) e i **cicchetti** (una vita, o 10 punti). Ognuno ha il suo drink: Celi spritz 4, Coraz birra 2, Giova invariato (tequila 10). Classifica intatta, niente trucchi. Tetto anti-imbroglio alzato. In sviluppo `/gioco/tequila?da=99` parte dal livello 5. Regole in `LOGICHE.md`. Sistemata anche la barra in alto sul computer: con lo schermo basso le bande nere ai lati coprivano "Punti".
- **20/12/2026, merch, ritocchi:** il bottone "Prenotalo" diventa "Lo voglio"; le foto degli articoli (e il riquadro "Foto in arrivo") sono in 3:4, in verticale; tre colonne sul computer (da 1100 px), due sul tablet (da 640 px), una sul telefono.
- **20/12/2026, merch aperto:** `/merch` è aperta a tutti, senza prezzi né riferimenti alla vendita. Sotto ogni articolo c'è "Prenotalo" (taglia, nome, contatto): la prenotazione arriva nel pannello (Merch → Prenotazioni, con il numero delle nuove sulla scheda) e per email. Tolte le foto di esempio e il campo prezzo del pannello. Nel menu la nota "lo ritiri al live", in `/link` "felpe, t-shirt e berretti". Privacy aggiornata (prenotazioni cancellate dopo 6 mesi). Migrazione 0022 con i 6 articoli nuovi, provata in locale con PGlite; pagina e modulo provati con dati finti, con e senza JavaScript.
- **13/11/2026, giochi:** livelli ogni 25 secondi con avviso a schermo; Giova frontman (tequila 10, la visiera nasconde l'ultimo tratto); buttafuori evitabile (freccia rossa, arriva a metà palco e torna indietro); bicchieri rotti; Giova e Coraz alla stessa velocità, Celi il più veloce. "In ritardo": abbassarsi, piccioni, lucine, bottiglie, striscione "Ultima e poi andiamo", bis. Tutto schermo e tasti sul telefono. Gara da un live all'altro (0012). Regole riviste confrontandole con il codice.
- **13/11/2026, controllo Impeccable:** 20/20 dopo le correzioni (verde chiaro `#D6E8E4` per il contrasto, paragrafi a 58ch, colori dei giochi dai token).
- **13/11/2026, giochi sul telefono:** provati su un telefono vero, funzionano (tutto schermo, tasti, X per uscire, salvataggio).
- **13/11/2026, link e merch:** in `/link` icone dedicate (joypad, maglietta, macchina fotografica, disco) al posto del logo. In `/merch` foto di esempio da Unsplash: copie ridotte in `src/assets/foto/merch-esempio/`, originali in `assets/images/merch_mockups/` (fuori da git).
- **13/11/2026, terzo gioco "In Caddy fino in Toscana":** il viaggio al Pachamama Festival nel Caddy verde (Chambers guida, Coraz accanto, Celi e Giova dietro). Gomme, Braulio contro polizia, caffè, tappe fino alla Toscana, marachelle, arrivo con Iaia e Matti e lo yoga, ritorno di notte. Migrazione 0013 su dev e prod; salvataggio e anti-imbroglio provati su dev. Regole in `LOGICHE.md`.
- **15/11/2026, pausa, musica e vite:** pausa in tutti i giochi (tasto, P o Esc, automatica se si cambia app) con il gioco velato; musica a 8 bit originale e effetti, generati nel browser (`src/lib/giochi/audio.ts`), spegnibili. Caddy: 4 gomme senza scorta; le puzzette di Coraz (nuvola verde attorno al Caddy) da Bologna; le gomme si recuperano sotto il ponte dell'Autogrill (uno all'andata, uno al ritorno) e dalla ragazza a bordo strada. Il ritorno è lungo quanto l'andata (stesse tappe al contrario, più veloce): al Pachamama yoga con Matti e Iaia (gomme e tasso a posto), concerto (+200) e notte nel Caddy; a 710 km si torna a Oderzo e la partita finisce. Il percorso è quello vero (Oderzo, Padova, Ferrara, Bologna, Appennino, Firenze, Toscana, 355 km). In sviluppo `?da=<km>` fa partire da un punto del viaggio. Tequila invariato (5 vite, Coraz 6). Classifica della gara in corso lasciata com'è. Partite valide fino a 6 ore.
- **30/11/2026, dominio:** il sito è su https://marisuglialberi.it (Aruba, DNS verso Vercel, `www` e `http` rimandano lì). `marisuglialberi.vercel.app` funziona ancora.
- **30/11/2026, fix chiesti dalla band:** "Chiedicela" salva la canzone e la mostra nel pannello (scheda Canzoni); nuova frase sotto la copertina; Giovanni Marinelli, presidente onorario, nelle note di copertina dopo Chambers; video di Instagram in B4 che si carica al tocco (manca il link); titolo della home "Trio acustico per osterie, matrimoni e feste"; kit con la nuova durata ed extra e rider su fondo bianco (PDF e ZIP rifatti); il vinile esce dalla copertina anche sul telefono; `/merch` "in arrivo per Natale"; "Gioca" nel menu del computer; la gara dei giochi vale su un solo gioco scelto dal pannello, con azzeramento, cancellazione dei punteggi, classifica completa e premi consegnati (migrazione 0014, provata in locale con PGlite). Privacy aggiornata.
- **30/11/2026, video, foto di gruppo e rider:** scheda Video nel pannello (Instagram o YouTube, uno in evidenza, gli altri in lista) e sezione B4 "In video" che carica i lettori solo al tocco (migrazione 0015, con il reel e la puntata 94 di MeteoRitivo); foto di gruppo in fondo alle note di copertina; lista dei canali e monitor nel rider (PDF e ZIP rifatti, una pagina A4). Migrazione 0014 eseguita su dev e prod.
- **30/11/2026, Foto e video, Celi, disco:** `/foto` diventa "Foto e video" con tutti i video in cima; i lettori di Instagram e YouTube si caricano con la pagina dopo il consenso ("Carica sempre i video", revocabile dalla Privacy), prima c'è l'anteprima (YouTube vera, dal nostro dominio). Privacy aggiornata: il sito non usa cookie, tranne i video se scelti. Celi +80% di velocità (125 → 225). Sul telefono il disco della copertina non esce più a sinistra né sotto. Migrazione 0016 (lettura pubblica dei video) su dev e prod.
- **2/12/2026, giochi (bug dal telefono):** i tasti del gioco non "rubano" più le lettere mentre si scrive il soprannome o l'Instagram (in 3 tequila mancavano le "a"); lo schermo di fine partita ha lo sfondo pieno, non viene più tagliato e nasconde comandi e barre del gioco; in "Arrivo comunque in ritardo" metri e plettri sono scuri su una fascia chiara. Testi della gara slegati dai live: dicono solo quando si chiude (data e ora decise dal pannello) e che il premio lo comunichiamo noi al vincitore.
- **2/12/2026, foto e video in home:** B3 e B4 in una sezione a fondo nero, staccata dal teal del Lato B; in B4 solo il video in evidenza con "Guarda tutti i video" (link, non un secondo bottone) verso la pagina Foto e video. Poi tolti "Aprilo su…" e la barra dei cookie dalla sezione video della home (la barra resta nella pagina Foto e video).
- **2/12/2026, copertina e Lato A:** tolta la tracklist dalla copertina (ripeteva i formati e "cliccavo e non succedeva niente"); in copertina ora c'è la prossima data, il bottone e "Che festa è? Lato A ↓". Ogni formato del Lato A finisce con "Portaci…" che porta al modulo con la festa scelta. "Dicono di noi" diventa una fascia nera tra Lato A e Note di copertina. Corretta la frase sul DJ dei collaboratori (vale per ogni festa).
- **1/12/2026, finestra della gara:** nel pannello si decidono inizio e fine della gara in corso (di base: fino al prossimo live); "Torna automatica" annulla. Dopo una gara a mano la successiva riparte automatica. Premi legati alla gara invece che al live. Migrazione 0018, provata in locale con PGlite.
- **30/11/2026, Instagram dei giocatori:** quando salvano il punteggio, i giocatori possono lasciare il loro Instagram (facoltativo, privato: lo vede solo il pannello, si cancella 30 giorni dopo la fine della gara). Vince il primo in classifica che l'ha lasciato; il pannello mostra l'Instagram del vincitore e di chi è nella classifica della gara, e segnala se il primo non l'aveva messo. Privacy aggiornata. Migrazione 0017, provata in locale con PGlite.
- **30/11/2026, social:** nuova cartella `../../social/` (fuori da questo repository, che è pubblico) con il plugin Figma per il lancio del sito e la prima sfida: grafiche, template dei post, frasi celebri dal sito, storia della classifica con i dati veri. Calendario e didascalie in `social/CALENDARIO.md` e `social/DIDASCALIE.md`.
- **30/11/2026, DJ, calendario, merch, frasi:** nel modulo "Un altro DJ" per qualsiasi festa, con il menu dei DJ di Collab (corretto anche il menu che si vedeva sempre). "Aggiungi al calendario" sistemato: il file `.ics` si apre invece di scaricarsi (iPhone e computer), su Android il link apre Google Calendar con l'evento già compilato; orari in UTC con l'ora legale giusta e promemoria il giorno prima. Merch: tolto il logo rosso, "Intanto, le prossime date" porta a `/date`. Le frasi celebri non escono più dallo schermo sul telefono ("INTELLIGENZA" sbordava di 13-60 px).
- **13/11/2026, testi e dati:** "Gioca" nel menu, "Meno male che domani è domenica", Pachamama pubblico, Setten "luogo segreto" (dev e prod).

## Da fare

- Supabase **dev** creato e collegato al `.env`, con la migrazione 0001 eseguita. Il modulo è provato: la richiesta si salva, il pubblico non può leggerla. Il ref del progetto è in `NOTE-PRIVATE.md`.
- **Sito online** su https://marisuglialberi.vercel.app (Vercel Hobby, account della Gmail del progetto, collegato a GitHub: ogni push su `main` pubblica). Le funzioni girano a Dublino (`dub1`). Variabili di prod inserite su Vercel (12/11/2026).
- Resend creato con la Gmail del progetto e provato in locale: l'email della richiesta arriva (12/11/2026).
- Supabase **prod** creato (Irlanda), con la migrazione 0001 eseguita e le registrazioni chiuse. Le sue chiavi vanno solo su Vercel.

## Materiale che manca

- Le frasi celebri della band e dei fan.
- Elenco delle date, passate e future.
- I video: per ora non c'è un canale YouTube. Al suo posto c'è un segnaposto.
- I testi, da scrivere insieme.
- I dati del titolare per la pagina privacy.
- Il permesso di pubblicare le foto del pubblico.

## Idee per dopo

- **Gioco musicale** (13/11/2026, rimandato): gioco a ritmo con l'audio. Servirebbe musica originale (non le cover, per i diritti) e attenzione al ritardo dell'audio sul telefono.

- **"Stasera"** (13/11/2026, in sospeso): pagina del QR sul palco per votare le canzoni con la classifica dal vivo. L'utente non è convinto. Se si riprende, l'idea discussa era: la apre la band dal pannello e i voti ripartono da zero a ogni serata.

## Archivio foto (originali in `assets/images/`)

**Già usate nella home:** WA0033 (copertina), WA0029 (risate, note di copertina), CAR04986 (nocche, bonus track), CAR04995 (completo b/n, video), `_aphafotografa_` -2/-5/-18/-34, WA0044, WA0020, CAR05378, `6030…771` (Giova che urla, fisheye), `6030…774` (il trio sul palco all'aperto), `6030…775` (Giova e Celi a letto, nel piè di pagina con "Meno male che domani è domenica").

**Da usare man mano:**
- `6030…769`: i tre in tenuta sportiva (fascia, guantoni da boxe, casacca) davanti agli alberi. Autoironica: va bene per la pagina Chi siamo, il kit stampa o un 404.
- `6030…777`: Celi sorride con gli occhiali da sole e la camicia rosa, all'aperto. È un ritratto: crediti, Chi siamo, kit.
- `6030…776`: Coraz sdraiato in una carriola. Per il ritratto di Coraz o una pagina d'errore.
- `CAR04983`, `CAR04997`: la posa da Blues Brothers. Per la pagina dello spettacolo a tema.
- `IMG-20240415-WA0006`: il selfie in cantina, per il link in bio.

**Con Chambers «lo zio»** (fonico, fa parte della band, quindi si possono usare):
- `6030…773`: Giova e lo zio urlano insieme, in fisheye. È già nella striscia "Dal vivo".
- `6030…772`: lo zio balla con il cappello in mezzo al pubblico. Per "Stasera" o per il suo ritratto; sullo sfondo c'è il pubblico.
- `6030…778`: lo zio vestito da arbitro fluo e Coraz in pelliccia e cappello, in uno spogliatoio. Per Chi siamo o per la pagina d'errore.

- `6030…779`: il santino di Chambers vestito da papa. È già nei crediti, in piccolo, dentro una cornice e ingrandibile.
- `6030…780`: disegno a mano "Del nostro peggio col poco che abbiamo". Non va nella home (scelta dell'utente); è per le pagine dedicate (date, kit). Le locandine della band sono sempre i tre stilizzati.
- `6030…781`: i tre eleganti appoggiati a una Lancia. Per la pagina dedicata al matrimonio, non per la home.
- Nella home i formati restano senza foto: le foto andranno nelle pagine dedicate a ciascun formato.

**Da usare solo con il permesso di chi c'è nella foto:**
- `IMG-20240528-WA0013`, `_aphafotografa_-153`: il pubblico.

## Note tecniche

- Le note riservate (account, soldi, piano Vercel) stanno in `NOTE-PRIVATE.md`, che è escluso da git perché il repository è pubblico.

- **Foto.** Gli originali stanno in `assets/images/` (fuori da git). Le versioni usate dal sito sono in `src/assets/foto/`, ridotte a 1800 px; Astro le converte in AVIF e WebP. Le foto di giorno sono mostrate in bianco e nero (classe `.bn`), quelle con le luci di scena a colori. Le foto del pubblico (`IMG-20240528-WA0013`, `_aphafotografa_-153`) per ora non si usano: manca il permesso.
- **Caratteri** ospitati in locale con Fontsource: Schibsted Grotesk (titoli) e Atkinson Hyperlegible Next (testo).
- **Dev server**: `npx astro dev --background`. Sul Mac la porta 4321 è spesso occupata da un altro progetto, quindi il server parte sulla 4322.

- Sul Mac c'è Node 25. Il progetto userà `engines: node 24.x` per Vercel.
