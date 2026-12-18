# Plettro: specifiche per l'integrazione nel sito

Documento di consegna per Claude Code. Descrive le scelte già prese per **Plettro**, un'app per un cantante-chitarrista: teoria musicale, accordatore e, più avanti, un lettore di testi con accordi. Va integrata nel repository del sito esistente.

Il prototipo funzionante della Fase 1 è il file `index.html` allegato: un'unica pagina con HTML, CSS e JavaScript, senza dipendenze. **Usalo come riferimento di comportamento e di logica**, non come codice da incollare così com'è: va adattato allo stack e alle convenzioni del repository.

---

## 0. Prima di scrivere codice

1. **Lo stack è Astro + Supabase + Vercel** (dettagli nella sezione 2.1). Esplora il repository e riassumi:
   - versione di Astro e `output` (static, server o hybrid);
   - adapter Vercel;
   - integrazioni UI già presenti (React, Svelte, Preact, nessuna…);
   - stile (CSS, Tailwind…);
   - come è configurato Supabase: client, variabili d'ambiente, cartella `supabase/` con le migrazioni, tipi generati;
   - eventuali `vercel.json` o header di sicurezza;
   - `@astrojs/sitemap` e `robots.txt`.
2. **Proponi dove montare l'app**, per esempio la rotta `/plettro`, e come isolarla dal resto del sito.
3. **Chiedi all'utente** se la sezione deve essere:
   - pubblica e linkata nel menu,
   - pubblica ma non linkata (URL diretto, `noindex`),
   - protetta (login o password).

   È uno strumento per uso personale: il default consigliato è *non linkata, con `noindex`*.
4. Fai vedere il piano e aspetta conferma prima di implementare.

## 1. Decisioni prese

| Tema | Decisione |
|---|---|
| Destinatario | Solo uso personale. Non va negli store e non serve la distribuzione. |
| Dispositivi | Tablet sul leggio e smartphone, con iPad/iPhone **e** Android. |
| Forma | Web app installabile (PWA) dentro il sito: si aggiunge alla schermata Home. |
| Lingua dell'interfaccia | Italiano. |
| Notazione | Do Re Mi **e** C D E, con un interruttore memorizzato. |
| Livello dell'utente | Suona a orecchio e parte da zero con la teoria. Le spiegazioni sono semplici, in semitoni e tasti. |
| Metodo didattico | Un esploratore interattivo più lezioni brevi, ognuna collegata all'esploratore. |
| Ordine di sviluppo | Fase 1: accordatore e teoria. Fase 2: lettore di canzoni. Fase 3: modalità ascolto (sperimentale). Fase 4: voce (estensione, intonazione, armonizzazione), metronomo, modalità palco e canzoniere condiviso della band. La Fase 4 può partire subito dopo la Fase 2, anche prima della 3. |
| Band | Il canzoniere condiviso è privato, riservato ai membri invitati. È l'unica parte con backend. |
| Fonte delle canzoni | Testo e accordi incollati, oppure file ChordPro. **Niente ricerca o scraping sul web.** |
| Modalità ascolto | Deve seguire l'utente che canta e suona dal vivo, il caso più difficile. Si fa per ultima e serve sempre un'alternativa manuale. |

## 2. Requisiti tecnici trasversali

- **HTTPS obbligatorio**: `getUserMedia` (microfono) funziona solo in un contesto sicuro. Va verificato in produzione e in anteprima.
- **PWA**: `manifest.webmanifest` (nome "Plettro", icone, `display: standalone`, `theme_color #e8412f`), meta Apple (`apple-mobile-web-app-capable`, icona touch). Un service worker è facoltativo. Se lo aggiungi, metti in cache solo le risorse di `/plettro`.
- **Nessun backend nella Fase 1.** Le preferenze e i progressi delle lezioni vanno in `localStorage`, sotto la chiave `plettro`. Le letture stanno dentro `try/catch`.
- **Audio** con Web Audio API. L'`AudioContext` va creato o ripreso solo dopo un gesto dell'utente, come chiede iOS.
- **Nessuna libreria esterna necessaria.** Se lo stack del sito usa componenti (per esempio Astro con un'isola JS), la logica musicale va in moduli TS puri e testabili, separati dall'interfaccia.
- **Mobile first**: target di tocco di almeno 44 px, input di 16 px. Il manico scorre in orizzontale sotto i 780 px. Il tema chiaro e quello scuro si basano su `prefers-color-scheme`.
- `prefers-reduced-motion` va rispettato.

### 2.1 Stack del sito: Astro + Supabase + Vercel

**Astro**
- Pagine sotto `src/pages/plettro/`: una sola pagina con le sezioni via hash (come nel prototipo) oppure sottorotte (`/plettro/accordi`, `/plettro/accordatore`…). Scegli la soluzione più coerente con il sito.
- L'app è quasi tutta interattiva. Montala come **una sola isola client** (`client:only` o `client:load`) usando il framework UI già presente nel repo. Se il repo non ne ha uno, usa TypeScript vanilla in un `<script>` del componente Astro: **non aggiungere un framework solo per questo** senza chiedere.
- La logica musicale (`theory/`, `tuner/`, `audio/`) sta in TypeScript puro sotto `src/lib/plettro/`, senza dipendenze dal DOM, ed è testata con **Vitest**. Se Vitest non c'è, aggiungilo come devDependency.
- Fasi 1–4 locali: la pagina può essere prerenderizzata (`export const prerender = true`) anche se il sito è in modalità server.
- **Layout dedicato** per `/plettro`: niente header e footer del sito, oppure una versione minima. Va a tutta altezza, con `viewport-fit=cover` e i margini `env(safe-area-inset-*)` per iPhone.
- **Escludi `/plettro` da `@astrojs/sitemap`** (`filter`), aggiungi `<meta name="robots" content="noindex">` e una regola in `robots.txt`.

**PWA**
- Manifest in `public/plettro/manifest.webmanifest` con `start_url` e `scope` impostati su `/plettro/`, così l'installazione non coinvolge il resto del sito. Icone in `public/plettro/icons/`.
- Service worker facoltativo, con scope `/plettro/`. Se lo aggiungi, valuta `@vite-pwa/astro` e limitalo a quel percorso. Per l'offline della modalità palco (6.5) serve davvero.

**Vercel**
- HTTPS c'è già su produzione e anteprime, quindi il microfono funziona anche nelle anteprime dei PR.
- **Controlla gli header** (`vercel.json`, middleware, `astro.config`): un `Permissions-Policy` con `microphone=()` bloccherebbe l'accordatore. Su `/plettro` deve essere `microphone=(self)`. Se c'è una CSP, verifica che consenta `blob:` per i worker e `wss://<progetto>.supabase.co` per Realtime.
- Facoltativo: header `Cache-Control` lunghi per gli asset di `/plettro`.

**Supabase** (solo per il canzoniere condiviso, 6.5)
- Riusa il client e le variabili d'ambiente già presenti (in genere `PUBLIC_SUPABASE_URL` e `PUBLIC_SUPABASE_ANON_KEY`). **Mai la service role key nel client.**
- Le tabelle si creano con **migrazioni** in `supabase/migrations/`, usando un prefisso `plettro_` o uno schema separato per non mescolarle con quelle del sito. Dopo, rigenera i tipi TypeScript.
- **RLS attivo su ogni tabella.** Si legge e si scrive solo se `auth.uid()` è membro della band (tabella `plettro_members`). Solo un admin gestisce i membri. Scrivi i test delle policy, oppure almeno uno script SQL di verifica con due utenti.
- **Auth con magic link.** Aggiungi in Supabase → Auth → URL Configuration l'URL di produzione e il pattern delle anteprime Vercel (`https://*-<team>.vercel.app/**`). Se il sito è in modalità server, gestisci la sessione con `@supabase/ssr`. Se `/plettro` è prerenderizzato, basta il client del browser.
- Gli inviti si possono fare con una Edge Function o un endpoint Astro lato server (`src/pages/api/plettro/invite.ts`) che usa la service role **solo lato server**. In alternativa, un codice di invito verificato da una funzione SQL `security definer`.
- Avanzamento sincronizzato durante il concerto: un canale **Realtime** (broadcast) per ogni scaletta, `plettro:setlist:<id>`. Non serve scrivere nel database.
- Registrazioni e file: se in futuro servono (per esempio il registratore delle prove), vanno in un bucket **privato** di Storage, con policy per membro.

### Struttura dei moduli suggerita

```
src/lib/plettro/        # logica pura, testata con Vitest
  theory/notes.ts       # spelling delle note (lettera + alterazione), nomi IT/EN, intervalli
  theory/chords.ts      # definizioni degli accordi + spiegazioni
  theory/scales.ts      # definizioni delle scale
  theory/diatonic.ts    # accordi della tonalità, gradi romani, funzioni
  theory/voicings.ts    # ricerca delle posizioni sul manico
  audio/synth.ts        # pluck Karplus-Strong, strum, arpeggio, tono di riferimento
  tuner/pitch.ts        # YIN
  tuner/tunings.ts      # strumenti e accordature
  (UI in src/components/plettro/, pagine in src/pages/plettro/)
```

Scrivi test unitari almeno per `notes`, `voicings`, `diatonic` e `pitch` (quest'ultimo con sinusoidi e segnali sintetici a frequenza nota).

---

## 3. Fase 1: accordatore e teoria (prototipo già fatto)

Cinque sezioni, ognuna raggiungibile con un hash o una sottorotta: `accordi`, `scale`, `armonia`, `lezioni`, `accordatore`.

### 3.1 Modello delle note (importante)

- Le note sono `{lettera 0–6, alterazione −2…+2}` e **non** semplici classi di altezza, così lo spelling resta corretto: Fa minore = Fa La♭ Do, non Fa Sol♯ Do. Do♯dim7 contiene Si♭.
- Ogni grado si ricava dalla fondamentale: la lettera è `(lettera radice + grado − 1) mod 7`, l'alterazione è quella che serve per raggiungere i semitoni giusti.
- Spelling della fondamentale scelta, sulle 12 classi:
  - contesto maggiore: Do Re♭ Re Mi♭ Mi Fa Fa♯ Sol La♭ La Si♭ Si;
  - contesto minore (terza minore): Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si.
- Etichette dei gradi: R, ♭3, 3, 4, ♭5, 5, ♯5, 6, ♭♭7, ♭7, 7, 9 (riferimento: scala maggiore 1=0, 2=2, 3=4, 4=5, 5=7, 6=9, 7=11, 9=14).
- I nomi degli intervalli in italiano si generano (terza maggiore, quinta giusta, settima diminuita…). Giusta, diminuita e aumentata valgono per 1, 4 e 5; maggiore, minore, diminuita e aumentata per gli altri gradi.
- Colori per funzione del grado: R rosso `#e8412f`, terze blu `#2f7de1`, quinte grigio inchiostro, settime viola `#8a4fd6`, estensioni (2, 4, 6, 9) teal `#0e9aa7`.

### 3.2 Accordi (sezione "Accordi")

Ci sono 15 tipi, in tre gruppi.

- **Triadi**: maggiore, minore, dim, aug, sus2, sus4.
- **Settime**: 7, maj7, m7, m7♭5, dim7.
- **Colori**: 6, m6, add9, 9.

Ogni tipo ha intervalli `[grado, semitoni]`, un "carattere" (una riga) e un "perché è fatto così" (2–3 frasi). I testi sono nel prototipo.

La pagina di un accordo mostra:

1. Il nome grande, l'elenco delle note e il carattere. Due pulsanti: *Suona* (strum) e *Arpeggio*.
2. Una scheda per nota: nome, intervallo, semitoni. Sotto c'è una "scala dei semitoni", da 0 a 12–14, con i gradi posizionati.
3. Il box "Perché è fatto così".
4. **Dove farlo**: fino a 6 diagrammi di posizioni. Il pallino riporta il grado e sotto ogni corda c'è il nome della nota. Toccando un diagramma si ascolta la posizione e la si evidenzia sul manico.
5. **Manico completo**, tasti 0–15, con le note dell'accordo e un interruttore Gradi/Note.
6. **Con cosa abbinarlo**: le tonalità maggiori e minori naturali in cui l'accordo è diatonico, col grado romano e la funzione. Toccandone una si va ad Armonia con quella tonalità.

**Algoritmo delle posizioni** (`voicings.ts`), con accordatura standard `[40,45,50,55,59,64]` in MIDI:

- Per ogni finestra base `b` da 0 a 12, i tasti candidati per corda sono `[b, b+3]` se la nota appartiene all'accordo, più "muta".
- Le corde mute sono ammesse solo sul lato grave, prima della prima corda suonata. Servono almeno 4 corde suonate.
- **Il basso deve essere la fondamentale.**
- Devono esserci tutte le note richieste. Negli accordi da 4 o più note la quinta giusta è facoltativa.
- Estensione massima dei tasti premuti: 3. Al massimo 4 dita: se i tasti premuti sono più di 4, è ammesso il barrè sul tasto minimo, purché non ci siano corde a vuoto sopra il barrè.
- Punteggio (più basso = migliore): `estensione + 0.12·tasto minimo + 0.9·corde mute gravi + 1.2·barrè + 0.4·(4 dita) − 0.15·corde a vuoto`.
- Si tengono fino a 6 posizioni diverse, scartando quelle con la stessa corda di basso e una posizione entro 1 tasto. Si ordinano per posizione. Il pulsante *Suona* usa quella con il punteggio migliore.
- Etichetta: "posizione aperta" se ci sono corde a vuoto, altrimenti "dal tasto N".
- Risultati attesi (da mettere nei test): Do → `x32010`, Re → `xx0232` tra i risultati, Fa → `133211`, Mim → `022000`, Lam → `x02210`, Do♯dim7 → `x42323`.

### 3.3 Scale (sezione "Scale")

Le scale sono 12: maggiore, minore naturale, armonica, melodica, pentatonica maggiore e minore, blues, dorica, frigia, lidia, misolidia, locria.

Ogni scala mostra:
- i passi calcolati (T, S, T½);
- un uso tipico in una riga;
- le schede delle note e la scala dei semitoni;
- il manico completo;
- la riproduzione in salita e discesa.

Per maggiore e minore c'è il link "Vedi gli accordi di questa scala", che porta ad Armonia.

### 3.4 Armonia (sezione "Armonia")

- Si scelgono tonalità (12), modo maggiore o minore (naturale) e triadi o settime.
- Compaiono i 7 accordi diatonici: grado romano (minuscolo per i minori, ° per i diminuiti, ø7 per il semidiminuito), nome, funzione e note.
- **Funzioni**:
  - maggiore: T S T S D T D;
  - minore: T S T S D S D.
- Colori: tonica rossa, sottodominante blu, dominante viola.
- Un primo tocco suona l'accordo. Un secondo tocco lo apre nell'esploratore.
- Nota per il minore: il v spesso diventa V o V7, dalla scala minore armonica.
- **Progressioni** con pulsante play: ogni accordo dura circa 1,3 s, con due strum, e si illumina mentre suona. Il giro si ripete due volte.
  - Maggiore: I–V–vi–IV, I–vi–IV–V, I–IV–V–I, ii–V–I, vi–IV–I–V, I–iii–IV–V.
  - Minore: i–VI–III–VII, i–iv–v–i, i–VII–VI–v (cadenza andalusa), i–iv–VII–III, ii°–v–i.

### 3.5 Lezioni (sezione "Lezioni")

Ci sono 13 lezioni brevi. Ognuna ha da 2 a 4 paragrafi, pulsanti che aprono l'esempio (sezione più parametri) e un pulsante "Fatto ✓". Sopra c'è una barra di avanzamento e si apre in automatico la prima lezione non completata.

Elenco:
1. Le 12 note e il semitono
2. Gli intervalli
3. La scala maggiore
4. Perché l'accordo maggiore è fatto così
5. Il minore: basta un semitono
6. Le settime
7. Gli accordi della tonalità
8. Tonica, sottodominante, dominante
9. Le progressioni che trovi ovunque
10. Diminuiti e semidiminuiti
11. Sus e add
12. Lo stesso accordo in tante posizioni (CAGED)
13. La pentatonica per improvvisare

I testi completi sono nel prototipo.

### 3.6 Accordatore (sezione "Accordatore")

- **Strumenti e accordature** (MIDI, dal grave all'acuto):
  - Chitarra:
    - Standard 40 45 50 55 59 64
    - Mezzo tono sotto
    - Un tono sotto
    - Drop D
    - Drop C
    - Open G 38 43 50 55 59 62
    - Open D 38 45 50 54 57 62
    - Open E 40 47 52 56 59 64
    - DADGAD 38 45 50 55 57 62
  - Basso 4 corde: Standard 28 33 38 43, Mezzo tono sotto, Drop D.
  - Basso 5 corde: Standard 23 28 33 38 43, Mezzo tono sotto.
- **Diapason** La regolabile da 430 a 450 Hz (default 440).
- **Modalità**:
  - automatica: riconosce la corda più vicina;
  - bloccata: si tocca una corda per sceglierla;
  - cromatica: qualsiasi nota.
- **Interfaccia**:
  - quadrante a semicerchio da −50 a +50 cent, con la zona verde a ±4 cent;
  - nome della nota grande, con l'ottava;
  - Hz misurati, Hz obiettivo e cent;
  - pulsanti delle corde, che diventano verdi dopo 400 ms stabili entro ±4 cent;
  - consigli: «Troppo bassa: tendi la corda ↑», «Troppo alta: allenta ↓»; sopra i 300 cent di scarto, «controlla di essere sulla corda giusta».
- **Tono di riferimento** continuo: triangolo più seconda armonica, con un filtro passa-basso. Si accende e si spegne. Serve anche come ripiego se il microfono non c'è.
- **Microfono**: `getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}})`. Se viene negato si mostra un messaggio chiaro e si propone il tono di riferimento.
- **Riconoscimento dell'altezza: YIN.**
  - Funzione di differenza, poi media normalizzata cumulativa.
  - Soglia 0.15, poi discesa al minimo locale. Se non si trova nulla sotto la soglia, si prende il minimo globale purché sia sotto 0.3.
  - Interpolazione parabolica sul minimo.
  - Soglia RMS 0.008.
  - Finestra: chitarra 4096 campioni, 60–1000 Hz, analisi ogni ~60 ms; basso 8192 campioni, 27–450 Hz, ogni ~110 ms.
  - Si fa la mediana delle ultime 5 stime.
- Da verificare su dispositivi reali (non è stato possibile nel prototipo):
  - precisione sulle corde basse del basso (Si0 ≈ 30,9 Hz) e sugli armonici: rischio di errori d'ottava;
  - latenza;
  - comportamento di Safari iOS con il PWA in modalità standalone.

### 3.7 Suono

Il pluck è sintetizzato con Karplus-Strong: buffer di rumore filtrato, decadimento 0,995–0,997, 2,6 s, con cache per nota e diapason. Lo strum ha 35 ms tra una corda e l'altra. Il master passa per un passa-basso a 5 kHz.

### 3.8 Grafica

Fascia superiore rosso `#e8412f`, barra delle schede color legno `#3a2418` (chiaro) / `#2c1b13` (scuro), sfondo `#fbfaf7` / `#16110f`. Font: Sora per i titoli, Inter per il testo. Se il sito ha già un'identità visiva, **adatta i colori e i font al sito** e mantieni solo la codifica a colori dei gradi.

---

## 4. Fase 2: lettore di canzoni (fatta il 18/12/2026, regole in `LOGICHE.md`)

Riferimento di funzionalità: le pagine di accordiespartiti.it (trasposizione ±, semplifica, dimensione del testo, auto-scroll, preferiti, stampa).

- **Inserimento**:
  - incolla testo con accordi, nel formato "riga di accordi sopra la riga di testo";
  - importa un file ChordPro (`.cho`, `.chopro`, `.chordpro`) con le direttive `{title}`, `{artist}`, `{key}`, `{capo}` e `{start_of_chorus}`/`{soc}`.
- **Parser** che riconosce le righe di soli accordi: token che corrispondono a `^[A-G](#|b)?(m|maj|min|dim|aug|sus|add|°|ø|\d|\(|\)|\/[A-G](#|b)?)*$`, più i nomi italiani `Do|Re|Mi|Fa|Sol|La|Si` con le stesse estensioni. Il risultato va convertito in un modello interno ChordPro, con gli accordi ancorati alla posizione nel testo.
- **Trasposizione** ±1 semitono, da −11 a +11, con spelling coerente con la tonalità di arrivo.
- **Capotasto suggerito**: proporre la posizione che riduce i barrè.
- **Semplifica**:
  - maj7, 6 e add9 → maggiore;
  - m7, m6 → minore;
  - 7 e 9 → 7, oppure maggiore nel livello 2;
  - sus → maggiore;
  - si toglie il basso dagli accordi con lo slash.
  Due livelli.
- **Diagramma al tocco** di un accordo, riusando `voicings.ts`.
- **Visualizzazione**:
  - testo ingrandibile da A− ad A+ (14–40 px);
  - modalità palco: schermo intero, tema scuro, Wake Lock API per tenere lo schermo acceso;
  - notazione IT/EN.
- **Scorrimento**:
  - manuale;
  - auto-scroll a velocità regolabile;
  - BPM, oppure tap tempo con battute per riga;
  - avanzamento con tocco o con pedale Bluetooth (tasti PageDown/freccia/spazio).
- **Libreria personale** in IndexedDB: elenco, ricerca, preferiti, scaletta, tonalità e capotasto salvati per canzone. Esportazione e importazione in ChordPro o JSON con un pulsante.
- **Diritti d'autore**: i testi incollati restano **solo nel browser dell'utente**. Non vanno salvati nel repository né su un server pubblico del sito.

## 5. Fase 3: modalità ascolto (sperimentale; passo 1 fatto il 18/12/2026, regole in `LOGICHE.md`)

Obiettivo: l'app ascolta dal microfono l'utente che canta e suona dal vivo e fa avanzare il testo come un karaoke.

- È la parte più difficile, perché voce e chitarra sono mescolate e il tempo è libero. Va trattata come una funzione sperimentale, con la Fase 2 sempre disponibile come ripiego.
- **Approccio suggerito, in passi crescenti:**
  1. *Avanzamento per accordo*: riconoscere l'accordo suonato con un cromagramma (FFT → 12 classi di altezza) confrontato con le sagome degli accordi della canzone, e avanzare quando arriva l'accordo atteso successivo. È robusto e non richiede di capire le parole.
  2. *Allineamento con la voce*: il riconoscimento vocale (Web Speech API, dove esiste) confrontato con le parole della riga successiva tramite fuzzy matching. Va verificata la disponibilità su iOS e Android e il funzionamento offline.
  3. Combinare i due segnali con una macchina a stati che non salti mai avanti di più di una o due righe e preveda una correzione manuale con un tocco.
- **Criterio di successo**: su 3 canzoni di prova, il testo resta allineato entro una riga per almeno il 90% del brano.

**Cosa è stato fatto (18/12/2026):** il passo 1, l'avanzamento per accordo, con la correzione a mano del passo 3 (un tocco sulla riga). Il riconoscimento della voce (passo 2) è rimandato per scelta: su Chrome Android manda l'audio ai server di Google e senza rete non funziona.
- La logica è in `src/lib/plettro/ascolto/accordi.ts`, testata con spettri sintetici di chitarra, anche con una voce che canta sopra. Il microfono e il ciclo sono in `src/components/plettro/canzoni/orecchio.ts`.
- È stata provata nel browser con un microfono simulato (un file audio di accordi). **Il criterio di successo va ancora verificato con la band**, su 3 canzoni vere.

## 6. Fase 4: voce, prove e band (parte locale fatta il 18/12/2026, regole in `LOGICHE.md`)

Cinque blocchi. 6.1–6.4 sono locali e non hanno bisogno di backend. 6.5, il canzoniere condiviso, è l'unica parte con account e database.

**Stato:** 6.1, 6.2, 6.3, 6.4 e la parte locale di 6.5 (modalità palco, scalette con nota da palco e tonalità della serata, conto iniziale) sono fatti. Dal 18/12 c'è anche il **canzoniere condiviso della band** (6.5, backend), in una versione più semplice di quella descritta sotto: vedi «Cosa è stato fatto» in 6.5.

### 6.1 Estensione vocale e tonalità consigliata

- **Misura dell'estensione** (riusa `tuner/pitch.ts` con una finestra adatta alla voce, 70–1100 Hz):
  - l'utente tiene la nota più grave e poi la più acuta che canta *comode*, e facoltativamente anche quelle *estreme*;
  - una nota vale se resta stabile (±30 cent) per almeno 1 s;
  - si salvano quattro valori MIDI: comodo basso e alto, estremo basso e alto;
  - la misura si può ripetere e se ne tiene lo storico.
- **Estensione della melodia di una canzone**, con tre modi per inserirla:
  1. si scelgono a mano la nota più grave e la più acuta nella tonalità originale;
  2. si cantano nella tonalità originale;
  3. si ricavano dalla trascrizione della melodia (vedi 6.4).
- **Tonalità consigliata**:
  - si cerca la trasposizione t (da −6 a +6) che fa stare la melodia dentro l'estensione comoda, centrandola il più possibile;
  - a parità, conviene la tonalità più facile per la chitarra: meno barrè, oppure un capotasto da 0 a 7 con forme aperte (Do, La, Sol, Mi, Re);
  - si mostrano 2–3 alternative ("Sol con capo 2 · comodo", "La senza capo · tocca il tuo limite alto");
  - con un tocco la scelta si applica alla canzone nel lettore.
- Il risultato viene salvato nella canzone (tonalità e capotasto personali).

### 6.2 Intonazione e riscaldamento vocale

- **Esercizio "ripeti la nota"**: l'app suona una nota, l'utente la canta e vede in tempo reale lo scarto in cent con il quadrante dell'accordatore. Una nota è riuscita se resta entro ±15 cent per 1 s. A fine serie c'è un punteggio.
- **Scale e arpeggi da cantare**: l'app suona e poi l'utente ripete: scala maggiore, triade, pentatonica, sirene. I pattern salgono di un semitono a ogni ripetizione, restando dentro l'estensione salvata in 6.1.
- **Vista a rullo di pianoforte**: nota attesa come barra, voce dell'utente come linea, che scorrono nel tempo. Questo componente si riusa in 6.4.
- I programmi di riscaldamento si possono salvare (5 o 10 minuti).
- **Riscaldamento guidato** (fatto il 18/12/2026, regole in `LOGICHE.md`): gradini in pixel che si accendono quando prendi la nota, con Giova che segue la voce; ogni esercizio prima «ti aspetta» e poi va a tempo. Esercizi: note tenute e respiro, sirena, scale e arpeggi, intervalli.

### 6.3 Metronomo

- Scheduler con Web Audio a **lookahead**: timer ogni 25 ms e programmazione circa 100 ms in anticipo su `AudioContext.currentTime`. Mai `setInterval` per i colpi.
- **Impostazioni**:
  - BPM da 30 a 250;
  - tap tempo: media delle ultime 4 battute, con azzeramento dopo 2 s di pausa;
  - tempi 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 12/8;
  - accento sull'1 attivabile o no;
  - suddivisioni: ottavi, terzine, sedicesimi.
- **Conto iniziale** di 1 o 2 battute, con voce ("uno, due, tre, quattro") o click. Si può usare da solo o prima di avviare l'auto-scroll del lettore.
- Lampeggio visivo sincronizzato, utile anche a volume zero sul palco.
- BPM, tempo e conto iniziale vengono salvati in ogni canzone.

### 6.4 Armonizzazione vocale: teoria ed esercizio

**Lezioni**, nello stesso formato della sezione Lezioni, collegate agli esercizi:
1. Cos'è una seconda voce: unisono, ottava, voce sopra e voce sotto.
2. La terza sopra *diatonica*, non parallela cromatica: si resta nella scala, quindi a volte è maggiore e a volte minore.
3. La terza e la sesta sotto. Perché la sesta sotto è la terza sopra un'ottava più giù.
4. Scegliere le note dell'accordo: la seconda voce cade su note dell'accordo del momento (R, 3, 5) nei tempi forti.
5. Moto parallelo, contrario e obliquo. La nota "pedale" ferma mentre la melodia si muove.
6. Cori a tre voci: triade stretta sulle note dell'accordo e condotta delle voci (muoversi il meno possibile).
7. Botta e risposta ed eco: armonizzare solo le parole chiave del ritornello.

**Esercizi**, che riusano il riconoscimento dell'altezza e la vista a rullo di 6.2:
- **Bordone e note dell'accordo**: l'app tiene un accordo e l'utente canta R, 3 e 5 a richiesta.
- **Terza sopra una scala**: l'app suona la scala maggiore nota per nota e l'utente canta la terza diatonica sopra. Il rullo mostra la nota attesa. Varianti: terza sotto e sesta sotto.
- **Seconda voce su frasi brevi**: una libreria di 10–15 frasi melodiche originali (da scrivere, non tratte da canzoni esistenti) su giri comuni (I–V–vi–IV…). L'app suona la melodia e gli accordi, l'utente canta l'armonia calcolata e alla fine vede un punteggio per nota.
- **Ascolto**: l'app suona melodia e armonia insieme, poi solo la melodia mentre l'utente canta l'armonia. Ci sono volumi separati per la melodia e per l'accompagnamento.
- **Registra e confronta**: l'utente registra sé stesso sopra la melodia e riascolta il risultato a due voci. La registrazione resta in locale e si può cancellare.

**Generatore di armonia** (`theory/harmony.ts`):
- Input: una melodia (note MIDI con durate), la tonalità e gli accordi per battuta.
- Output: una voce a scelta tra terza sopra, sesta sotto o "seconda voce intelligente".
- Regola di base: grado diatonico + 2, o − 5 per la sesta sotto. Nei tempi forti si corregge verso la nota dell'accordo più vicina. Si evitano unisoni e incroci con la melodia e salti oltre la quinta.
- Il risultato resta dentro l'estensione salvata in 6.1. Se esce, si sposta di ottava.

**Melodia dalla voce** (facoltativo): l'utente canta la melodia di una sua canzone e l'app la trascrive (riconoscimento dell'altezza → segmentazione delle note → quantizzazione sul BPM della canzone). Si corregge sul rullo e poi la si passa al generatore. La melodia trascritta resta collegata alla canzone e serve anche al 6.1.

Test unitari per `harmony.ts`: per esempio, in Do maggiore la terza sopra di Mi è Sol e quella di Si è Re. Su Sol7 nel tempo forte, la seconda voce sopra un Re deve andare su Fa o Si e mai su Mi.

### 6.5 Modalità palco, scalette e canzoniere condiviso della band

**Modalità palco e scalette** (funzionano anche senza account):
- la scaletta è un elenco ordinato di canzoni con tonalità, capotasto, BPM e una nota da palco per brano ("attacca la batteria", "finale doppio");
- schermo intero e tema scuro, con Wake Lock;
- in alto il titolo del brano corrente e il prossimo brano;
- pedale o tocco per avanzare nel testo; tenendo premuto si passa al brano successivo;
- conto iniziale del metronomo prima di ogni brano;
- tutta la scaletta viene caricata in anticipo per funzionare **offline** (IndexedDB, e il service worker per l'app).

**Canzoniere condiviso** (richiede backend):
- **Backend**: il Supabase del sito, cioè Auth, Postgres con RLS e Realtime, configurato come in 2.1. Le tabelle sotto hanno il prefisso `plettro_`.
- **Accesso**:
  - solo i membri della band, invitati per email (magic link);
  - ruoli: admin (gestisce i membri) e membro (modifica canzoni e scalette);
  - **niente pagine pubbliche**: tutto passa dalle API autenticate e le rotte hanno `noindex`.
- **Modello dati**:
  - `bands`;
  - `members` (band, utente, ruolo, strumento);
  - `songs` (band, titolo, artista, ChordPro, tonalità originale, BPM, tempo, durata, note);
  - `song_settings` per utente (tonalità e capotasto personali, dimensione del testo);
  - `parts` (canzone, strumento, testo libero o ChordPro, per esempio il giro di basso o la seconda voce);
  - `setlists` (band, nome, data, luogo);
  - `setlist_items` (scaletta, canzone, posizione, tonalità della serata, nota da palco).
- **Funzioni**:
  - si importano nel canzoniere della band le canzoni della libreria personale della Fase 2;
  - ogni canzone ha una **tonalità di band** concordata, e ciascuno la vede con il proprio capotasto;
  - vista per strumento: il bassista vede accordi e giro di basso, la voce vede testo e armonie (6.4);
  - storico delle modifiche per canzone, almeno ultimo autore e data;
  - commenti brevi per canzone.
- **Sincronizzazione dal vivo** (facoltativa): chi guida la scaletta avanza di brano e gli altri dispositivi lo seguono, tramite un canale realtime della scaletta. Si può sempre sganciare il proprio dispositivo.
- **Offline**: copia locale della scaletta e delle canzoni. Le modifiche fatte offline si mettono in coda e si sincronizzano al ritorno della rete. In caso di conflitto vince l'ultima modifica e l'altra versione resta nello storico.
- **Diritti d'autore**: il canzoniere è privato e limitato ai membri. Non si espongono testi in pagine pubbliche, nelle anteprime social o nella sitemap.

**Cosa è stato fatto (18/12/2026, regole in `LOGICHE.md`):**
- una band sola, quindi niente `bands`: le tabelle sono `plettro_membri`, `plettro_brani` e `plettro_scalette` (migrazione 0019). Il ChordPro e le impostazioni della canzone stanno in una colonna `dati`; le voci della scaletta (tonalità della serata, nota da palco) in `voci`;
- accesso con **email e password**, account creati dall'admin in Supabase; niente magic link e niente inviti;
- tutti i membri modificano tutto; l'admin gestisce i membri;
- copia offline sul telefono con coda delle modifiche; vince l'ultima modifica, **senza storico** (si tengono solo ultimo autore e data);
- le preferite restano personali.

- dal 18/12 c'è anche la **sincronizzazione dal vivo**: presenza Realtime sul canale `plettro:scaletta:<id>`; vince la scelta più recente e ognuno si può sganciare (regole in `LOGICHE.md`).
- e il **karaoke sul maxischermo** (aggiunta, non prevista all'inizio): un portatile della band entra nella scaletta dal vivo come schermo e mostra al pubblico la riga che il telefono sul palco gli manda, con la band in pixel ai lati e il cartello tra le canzoni (regole in `LOGICHE.md`).

- e le **impostazioni personali** (il `song_settings` di sopra, migrazione 0020): capotasto, semplificazione, velocità e dimensione del testo di ogni membro, per canzone, sull'account. La tonalità resta della band (regole in `LOGICHE.md`).

- e le **parti per strumento** (le `parts` di sopra, senza tabella: stanno nella canzone): una parte per strumento e per tipo di sezione, letta dentro il testo da chi ha scelto quello strumento; la voce legge senza accordi (regole in `LOGICHE.md`).

- e le **note della band** e lo **storico delle versioni** (migrazione 0021): note brevi sotto ogni canzone; le ultime 5 versioni di ogni canzone con cosa è cambiato, che solo l'admin della band può rimettere (regole in `LOGICHE.md`).

Con questo il punto 6.5 è completo.

### 6.6 Ordine suggerito per la Fase 4

1. 6.3 Metronomo (fatto)
2. 6.1 Estensione e tonalità consigliata (fatto)
3. 6.5 Modalità palco e scalette, locale (fatto)
4. 6.2 Intonazione (fatto)
5. 6.4 Armonizzazione (fatto)
6. 6.5 Canzoniere condiviso (backend): fatto, versione semplice (18/12/2026)

## 7. Fuori dal perimetro (deciso)

- Ricerca e scraping automatico di testi e accordi da siti web: fragile e vietato dai termini d'uso. Al suo posto, dal 18/12/2026, c'è «Cerca e incolla»: la ricerca si apre nel browser di chi usa l'app, e il testo copiato viene ripulito nell'editor (regole in `LOGICHE.md`).
- Pubblicazione sugli store.
- Account utente aperti al pubblico. Gli account esistono solo per i membri della band, nel canzoniere condiviso (6.5).

## 8. Criteri di accettazione della Fase 1

- [ ] La rotta dell'app è raggiungibile in HTTPS, è installabile sulla schermata Home di iPad e Android e si apre a schermo intero.
- [ ] Le cinque sezioni funzionano. La navigazione via hash o rotta si può salvare nei preferiti.
- [ ] L'interruttore Do Re Mi / C D E vale per tutte le schermate e resta memorizzato.
- [ ] I test di spelling, posizioni e accordi diatonici passano (vedi 3.2 e 3.4).
- [ ] L'accordatore riconosce Mi2 (82,4 Hz) e La4 (440 Hz) entro ±2 cent su un segnale sintetico, e Si0 sul basso 5 corde senza errori d'ottava.
- [ ] Con il microfono negato compare il messaggio e il tono di riferimento funziona.
- [ ] Nessuno scroll orizzontale della pagina a 360 px, tranne il manico, che scorre dentro il suo riquadro.
- [ ] Il resto del sito non cambia. Lighthouse sulla nuova rotta: Accessibility ≥ 90.
