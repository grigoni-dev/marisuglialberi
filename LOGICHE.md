# Regole di funzionamento

Ogni regola va confermata dalla band. Accanto c'è la data della conferma; "da confermare" vuol dire che è una proposta.

## Modulo "Portaci alla tua festa" (in uso dal 12/11/2026)

- **Chi lo usa:** chiunque, senza registrarsi.
- **Come ci si arriva (2/12/2026):** dal bottone "Portaci alla tua festa" (copertina, menu) o dai formati del Lato A, che finiscono ognuno con "Portaci in osteria / al tuo matrimonio / in azienda / in salotto": quel link porta al modulo con la festa già scelta (lampeggia una volta), la riga "…: ottima scelta. Ora dicci quando e dove." e il cursore su "Quando". La tracklist in copertina è stata tolta: ripeteva la lista del Lato A e toccandola sembrava che non succedesse niente. Al suo posto in copertina c'è la prossima data.
- **Cosa chiede:** che festa è (bar/osteria, matrimonio, aziendale, salotto, altra festa), dove, il nome e un contatto (email o telefono). La data, il numero di persone e il messaggio sono facoltativi. Si può aggiungere un DJ dopo il concerto: Chambers o un altro DJ (vedi "Collab e scelta del DJ").
- **Data:** può essere vuota ("non lo so ancora"). Se c'è, non può essere già passata.
- **Dove va la richiesta:** si salva nella tabella `richieste` su Supabase e arriva per email alla Gmail del progetto. Se l'email non parte, la richiesta resta comunque salvata; se il salvataggio non va, basta che parta l'email. Se non riesce nessuna delle due, chi scrive vede un errore e il suggerimento di scrivere su Instagram.
- **Rispondere:** risponde la band, a mano. Se il contatto è un'email, nella notifica basta premere "Rispondi".
- **Stato della richiesta:** nuova → risposta → confermata, oppure scartata. Si gestirà dal pannello admin.
- **Contro lo spam:** un campo nascosto che le persone non vedono, e al massimo 5 richieste all'ora dallo stesso indirizzo. L'indirizzo IP non si salva mai in chiaro, solo un'impronta con il sale.
- **Quanto teniamo i dati:** le richieste si cancellano dopo due anni (pulizia automatica con `pg_cron`, da attivare). I dati del limite di richieste si cancellano dopo un'ora.
- **Tracklist in home:** toccando "Bar/Osteria", "Matrimonio", "Aziendale" o "Salotto" sotto la copertina, nel modulo si seleziona quel tipo di festa. Si può cambiare sempre.

## Date dei concerti (12/11/2026, scelte dell'utente)

- **Chi le gestisce:** un unico accesso al pannello `/admin`, con la Gmail del progetto. Le registrazioni da fuori sono chiuse: l'account si crea a mano su Supabase (vedi `SETUP.md`).
- **Cosa c'è in una data:** giorno, ora (facoltativa), città, locale (facoltativo), link all'evento (facoltativo, per esempio il post Instagram), "festa privata" sì/no, "mostra sul sito" sì/no, note interne.
- **Feste private** (matrimoni, aziende, compleanni): sul sito si vedono la data, la città e la scritta "Festa privata". Il locale, il link e le note **non escono mai** dal database: il sito pubblico legge solo una vista che non li contiene.
- **"Mostra sul sito" spento:** la data resta solo nel pannello (per esempio una data ancora da confermare).
- **Le note interne** non si vedono mai sul sito.
- **Prossime e passate:** una data è "passata" dal giorno dopo. Le prossime stanno in home, in `/link` (la prima) e in cima a `/date`; le passate stanno nell'archivio di `/date`, anno per anno.
- **Aggiungi al calendario (rivisto il 30/11/2026):** ogni data pubblica ha un file `.ics` (durata di 3 ore se c'è l'ora; giornata intera se non c'è; promemoria il giorno prima). Il file si apre direttamente nel calendario su iPhone e computer. **Su Android** il link apre invece Google Calendar con l'evento già compilato, perché Google Calendar non apre i file `.ics`. Gli orari sono salvati in UTC, con l'ora legale italiana giusta.

## Richieste di ingaggio nel pannello (12/11/2026)

- Nel pannello si vedono tutte le richieste, le più recenti in alto, e se ne cambia lo stato: nuova → risposta → confermata, oppure scartata.

## Foto (12/11/2026, scelte dell'utente)

- **Un'unica galleria** su `/foto`, le più recenti in alto. Si carica dal pannello (scheda Foto), anche più foto alla volta.
- Le foto si **ridimensionano sul dispositivo** prima del caricamento: una versione grande (lato lungo 2048 px) e una miniatura (640 px), in WebP. Con il piano gratuito di Supabase (1 GB) ci stanno circa 3.000 foto.
- **Foto con il pubblico:** si pubblicano. Sotto la galleria c'è la nota "Ti riconosci in una foto e vuoi che la togliamo? Scrivici su Instagram". Dal pannello una foto si nasconde o si elimina con un tocco.
- **Scaricare:** nel visore c'è il tasto "Scarica".
- **Descrizione per chi non vede:** facoltativa al caricamento. Se manca, vale "Foto dal vivo di Mari sugli alberi".

## "Siamo liberi quella sera?" (13/11/2026)

- Nel modulo, appena si sceglie una data, il sito controlla se quel giorno c'è già un concerto. Contano tutti: quelli pubblici, le feste private e anche le date non mostrate sul sito.
- Se il giorno è libero il sito dice "Quella sera, per ora, siamo liberi". Se è occupato dice "Quella sera abbiamo già una data. Scrivici lo stesso: a volte ci si organizza". La richiesta si può mandare in entrambi i casi.
- Dal database esce solo il giorno, mai la città, il locale, l'ora o le note (vista `giorni_occupati`).

## Frasi celebri e testimonianze (13/11/2026)

- **Frasi celebri:** si gestiscono dal pannello (scheda Frasi). In home ne compare una alla volta, scelta a caso, con il tasto "Un'altra". Se "chi l'ha detta" è vuoto, la firma è "Mari sugli alberi". Le frasi dei fan si pubblicano solo con il loro permesso, oppure senza nome. Le prime 7 le ha date la band.
- **Testimonianze:** si gestiscono dal pannello (scheda Testimonianze): testo, chi, occasione. In home, nel Lato A, la sezione "Dicono di noi" **compare solo quando ce n'è almeno una pubblicata**: niente segnaposto e niente testimonianze inventate.

## Il giro delle osterie e la mancia (13/11/2026)

- **Mappa:** in `/date`, sotto l'archivio, compare la **zona dove abbiamo suonato** (la mappa si adatta da sola alle città, con una piccola Italia nell'angolo che mostra dov'è la zona), con un punto rosso per ogni città dei concerti **passati** (anche le feste private: della festa privata la città è già pubblica). Il punto è più grande se ci abbiamo suonato più volte. Il nome sta accanto al punto o, se non c'è spazio, un po' più in là con una lineetta; l'elenco accanto le contiene tutte.
- **Trasferte lontane:** la mappa grande inquadra le città entro 150 km dal centro dei concerti; quelle più lontane compaiono come pallini rossi sulla piccola Italia nell'angolo (e nell'elenco).
- **Nome della città:** la provincia, tra parentesi o dopo la virgola, non conta: "Motta di Livenza (TV)" e "Capannoli, Pisa" diventano "Motta di Livenza" e "Capannoli" sulla mappa.
- **Coordinate:** quando si salva una data, il pannello cerca la città su OpenStreetMap e salva latitudine e longitudine **della città**, mai l'indirizzo del locale. Se una città non si trova, la data si salva lo stesso e non compare sulla mappa; il tasto "Trova le posizioni" riprova per tutte.
- **Mancia:** tolta il 30/11/2026 su richiesta della band (non serve più): in `/link` non c'è più "Offrici da bere" e il sito non ha link a PayPal.

## Albo d'oro degli ospiti (13/11/2026)

- Chi è salito sul palco a suonare o cantare con la band. Si gestisce dal pannello (scheda Ospiti): nome o soprannome, cosa ha fatto, quando e dove, Instagram e foto, tutti facoltativi tranne il nome.
- **Solo con il permesso dell'ospite.** La foto è facoltativa e sul sito compare come un quadratino in bianco e nero; senza foto compare l'iniziale.
- Sul sito l'albo sta nelle note di copertina, sotto i crediti della band, e **resta nascosto finché non c'è almeno un ospite**.

## Privacy (13/11/2026)

- Titolare del trattamento: Giovanni Rigoni, per conto del gruppo (Mari sugli alberi è un gruppo informale; per la fatturazione si appoggia all'associazione Esibirsi, che non tratta i dati del sito). Il codice fiscale non si pubblica.
- Contatto per la privacy: la Gmail del progetto. Sulla pagina arriva dalla variabile `EMAIL_NOTIFICHE`, quindi non è scritta nel codice.
- La pulizia automatica (migrazione 0008, `pg_cron`) cancella le impronte del limite di richieste dopo un'ora e le richieste di ingaggio dopo due anni, come dice la pagina `/privacy`.
- Ogni nuova raccolta di dati (per esempio "Avvisami") va aggiunta alla pagina `/privacy` prima di andare online.

## Collab e scelta del DJ (13/11/2026)

- **Collab** (`/collab`): DJ, foto e video, altri musicisti, locali amici. Si gestiscono dal pannello (scheda Collab), solo con il loro permesso. Le categorie vuote non compaiono; se sono tutte vuote, la pagina dice "arrivano presto".
- **DJ nel modulo (aggiornato il 30/11/2026):** tre scelte, per qualsiasi festa: "No, grazie", "Il DJ set di Chambers" e "Un altro DJ". Con "Un altro DJ" si apre il menu "Quale DJ": "Consigliatemelo voi" oppure uno dei DJ pubblicati in Collab (categoria DJ). La scelta arriva nell'email e nel pannello.

## Merch (13/11/2026, scelte dell'utente)

- **Aperto il 20/12/2026**, con il merch vero. La pagina "in arrivo per Natale" e le foto di esempio di Unsplash non ci sono più.
- **Niente prezzi e nessun riferimento alla vendita** (20/12/2026, scelta della band): la band non può vendere. Sul sito non compaiono prezzi né parole come comprare, pagare, spedire. Non si mostrano nemmeno le quantità disponibili.
- **Due modi per prenderlo:** lo ritiri al prossimo live, al banchetto, oppure lo **prenoti dal sito**. Sotto ogni articolo c'è "Lo voglio" (20/12: prima si chiamava "Prenotalo"), che apre un modulo breve: taglia (se ce n'è più di una), nome e un contatto (Instagram, telefono o email). La prenotazione si salva in `merch_prenotazioni`, arriva per email alla band e si vede nel pannello, scheda Merch → Prenotazioni, con "Fatta" ed "Elimina". La band mette da parte l'articolo e scrive a chi l'ha prenotato. Funziona anche senza JavaScript. Le prenotazioni si cancellano da sole dopo sei mesi.

- La sezione si chiama **Merch** (`/merch`). È una vetrina, **non un negozio**: il sito non incassa e non raccoglie ordini.
- **Articoli:** si gestiscono dal pannello (scheda Merch): nome, due righe, taglie (vuoto = taglia unica), esaurito, ordine, mostra sul sito, e **più foto** per articolo (la prima è la copertina). Sul sito le foto si vedono in **3:4, in verticale** (20/12/2026): quelle con proporzioni diverse vengono ritagliate al centro, quindi conviene scattarle già in 3:4. Senza foto compare il riquadro "Foto in arrivo".
- **Credit:** ogni articolo può indicare chi ha disegnato la grafica, scelto tra i collaboratori. In Collab c'è la categoria **"Grafica e disegni"**, e il credit porta lì.
- **Articoli di dicembre 2026** (migrazione 0022): felpa bianca «Surf» (M, L), t-shirt bianca «Surf», t-shirt bianca «Non ho capito un cazzo», t-shirt bianca «Pacco di fuori», t-shirt nera «Menomale» (le t-shirt in S, M, L, XXL) e berretto nero «Mari Christmas» (taglia unica). La grafica di «Surf» è di Giulia, quella di «Pacco di fuori» è di Giu Mangi e le altre sono di Monica: i nomi si scelgono da Collab nel pannello. La colonna `prezzo` resta nel database ma non si usa più.

## Giochi e classifiche (13/11/2026)

- **Due giochi arcade in pixel art** su `/gioco`: "3 tequila sul palco, grazie" (`/gioco/tequila`) e "Arrivo comunque in ritardo" (`/gioco/ritardo`). Si gioca dal telefono con un dito, o da tastiera.
- **3 tequila:** si sceglie Giova, Celi o Coraz. Si beve quello che cade: birra 1 punto, spritz 2, tequila 5. Sveglia del lunedì, conto, multa e acqua tolgono una vita (5 vite). **Se si prende Chambers la partita finisce**; prima di cadere è annunciato da un punto esclamativo rosso. Ci si muove liberamente a destra e a sinistra (dito o frecce): il personaggio resta dove lo si lascia.
  - Giova, il frontman: per lui la tequila vale 10, ma la visiera del cappellino copre la vista: quello che gli cade proprio sopra la testa sparisce negli ultimi centimetri.
  - Celi: il più veloce (225 px/s contro 112 degli altri; +80% dal 30/11/2026), lo spritz per lui vale 4 (dal 23/12/2026), ma ogni 5 bevute va in bagno e resta fermo per circa 2 secondi.
  - Coraz: 6 vite e la birra per lui vale 2 (dal 23/12/2026), ma quando passa una ragazza che lo saluta va in tilt (comandi invertiti e tremolanti per circa 3 secondi).
  - **Livelli ogni 25 secondi**, annunciati a schermo: a ogni livello caduta più veloce, più cose da evitare, Chambers più frequente e con meno preavviso. Dal livello 3 il buttafuori entra da un lato (annunciato da una freccia rossa), arriva fino a metà palco circa, si ferma e torna indietro: si evita restando nell'altra metà; se lo tocchi perdi una vita e ti spinge via, dal 4 cadono due o tre cose insieme, dal 5 arrivano i bicchieri rotti a zig-zag.
  - **Più punti e più fiato (23/12/2026)**, perché il primo in classifica (680 con Giova) scoraggiava gli altri. La classifica resta com'è: i punteggi vecchi restano validi e ora sono più superabili. Niente trucchi.
    - **Tregua:** dal livello 2, nei primi 2,5 secondi di ogni livello (mentre c'è la scritta) cade solo da bere: niente cose da evitare, niente Chambers, il buttafuori aspetta.
    - **Brindisi** dal livello 5 (100 secondi, insieme ai bicchieri rotti): si contano le bevute di fila. A 10 i punti valgono x2, a 25 x3, a 50 x4 (tetto). Lasciar cadere un drink non lo azzera; **perdere una vita sì** (oggetti, bicchieri, buttafuori). Il bagno di Celi e il tilt di Coraz non lo azzerano. Il moltiplicatore si vede accanto ai punti e ogni salto è annunciato.
    - **Cicchetti** dal livello 5: al massimo uno ogni 40-60 secondi (il primo 15-30 secondi dopo l'inizio del livello 5), cade veloce come la tequila. Ridà una vita, mai oltre quelle di partenza; con le vite al completo vale 10 punti (senza moltiplicatore). Non è un drink: non conta per il brindisi né per il bagno di Celi.
    - **Ognuno ha il suo drink:** Giova tequila 10, Celi spritz 4, Coraz birra 2 (gli altri drink valgono come per tutti). Così un drink in media vale circa lo stesso per i tre (Giova 2,41, Celi 2,47, Coraz 2,36).
    - Anti-imbroglio: il tetto del punteggio tiene conto del x4 dopo i 100 secondi.
- **In ritardo:** corre sempre Giova. Tocco = salto (tenuto = più alto), scorri giù o freccia giù = si abbassa. Si perde al primo ostacolo. Un punto per metro, 10 per ogni plettro. Le tappe sono annunciate a schermo e aggiungono ostacoli: la piazza (casse, cavi, custodie, piccioni bassi da saltare), dai 250 m la sagra (transenne e lucine: non saltare; piccioni anche alti), dai 600 m l'osteria (bottiglie lanciate: abbassarsi), dai 1000 m il palco (lo striscione "Ultima e poi andiamo": abbassarsi). Poi ogni 400 m un "Bis!", sempre più veloce.
- **In Caddy fino in Toscana** (13/11/2026): il Caddy verde visto dall'alto; guida Chambers, accanto Coraz, dietro Celi e Giova. Ci si sposta a destra e a sinistra (dito, tasti, frecce). 4 gomme, niente ruota di scorta. Buche, camion, coni, pecore e la macchina della polizia ne bucano una. Le gomme bucate si recuperano, mai oltre 4: passando sotto il ponte dell'Autogrill, sull'Appennino all'andata (240 km) e al ritorno (470 km), e dalla ragazza a bordo strada, che compare in circa 4 tappe su 10 all'andata e 7 su 10 al ritorno e gonfia una ruota se le passi accanto nella corsia esterna dalla sua parte; con tutte le gomme sia il ponte sia la ragazza valgono 10 punti. Il Braulio non fa recuperare gomme. Il Braulio vale 15 punti e alza il tasso (scende da solo e con il caffè, che vale 2); sopra metà barra il Caddy sbanda. La polizia controlla quando ti passa accanto: con il tasso oltre la metà la partita finisce ("Patente ritirata"). Il percorso è quello vero, Oderzo → Capannoli, 355 km (A27/A4, A13, A1, FI-PI-LI). Tappe: Oderzo (0), Padova (75, polizia e cantieri), Ferrara (150, nebbia), Bologna (195, più traffico), l'Appennino (205, camion in salita), Firenze (285, buche della FI-PI-LI), la Toscana (315, pecore e cipressi). Da Ferrara le marachelle di Celi e Giova: occhi coperti a Chambers (si vede poco), solletico a Coraz (si sbanda), "quanto manca?" (comandi al contrario). Da Bologna le puzzette di Coraz (ogni 18-28 secondi, 12-22 al ritorno, mai insieme agli occhi coperti): una nuvola verde avvolge il Caddy per 3,5 secondi e nasconde la strada intorno. A 355 km il Pachamama Festival, una sosta in tre momenti: yoga con Matti e Iaia (si recuperano le energie: 4 gomme e tasso a zero), il concerto sul palco (+200 punti) e la notte nel Caddy; poi il ritorno di notte per la stessa strada, 355 km con le stesse tappe al contrario (la Toscana, Firenze, l'Appennino, Bologna, Ferrara con la nebbia, Padova, "Quasi a casa"), più veloce a ogni tappa. A 710 km si arriva a casa, a Oderzo: +200 punti e la partita finisce. Un punto per km.
- **Sul telefono** i giochi vanno a tutto schermo quando parte la partita, con i tasti grandi in basso (Sinistra/Destra nel primo, Giù/Salta nel secondo) e una X per uscire, che chiude la partita. A fine partita si torna alla pagina per salvare il punteggio. Sul computer niente tasti: si usa la tastiera.
- **Classifiche:** una per gioco, con il miglior punteggio per soprannome. **La gara va da un live al successivo**: si apre all'inizio di un live pubblico e si chiude all'inizio del live pubblico successivo (all'ora della data, o alle 21:00 se manca). Le feste private e le date nascoste non contano. Poi si riparte da zero da sola. Solo un soprannome da 2 a 16 caratteri, con un filtro per le parolacce più comuni.
- **Un solo gioco per la gara (30/11/2026):** tra un live e l'altro vale **un solo gioco**, scelto dal pannello (scheda Giochi), e quindi c'è **un solo vincitore**. Su `/gioco` il gioco della gara sta in cima, con l'etichetta "Vale per la gara" e i primi tre della gara; gli altri due si giocano normalmente e mostrano solo la classifica "di sempre". Nelle pagine dei giochi fuori gara c'è solo "di sempre", con il rimando al gioco che vale.
  - **Cambiare gioco** fa ripartire la gara da zero in quel momento: i punteggi fatti prima restano in "di sempre" ma non valgono per il premio.
  - **Azzerare la gara** (pannello) la fa ripartire da zero adesso, con lo stesso gioco. I punteggi restano in "di sempre".
  - **Cancellare tutti i punteggi** di un gioco (pannello, con doppia conferma: bisogna scrivere CANCELLA) li toglie anche da "di sempre". Non si torna indietro.
  - Una gara azzerata o interrotta da un cambio non ha vincitore: il vincitore c'è solo quando la gara si chiude a un live.
  - All'avvio (migrazione 0014) il gioco della gara è "3 tequila", senza azzerare la gara in corso.
- **Pausa e musica (15/11/2026):** in tutti i giochi si mette in pausa con il tasto Pausa (accanto alla X sul telefono, sotto il gioco sul computer), con P o con Esc. Il gioco va in pausa da solo se si cambia app o scheda. In pausa il gioco è velato e non si sente nulla. Musica a 8 bit originale (un tema per gioco, più veloce con i livelli) ed effetti sonori, generati nel browser senza file audio; si spengono con Musica (o M) e la scelta resta sul dispositivo.
- **Contro chi bara:** la partita parte con un gettone firmato dal server, e un punteggio impossibile per il tempo giocato viene rifiutato. Una partita, pause comprese, vale fino a 6 ore. Al massimo 40 partite salvate all'ora dallo stesso indirizzo. Dal pannello (scheda Giochi) si tolgono soprannomi offensivi e punteggi sospetti.
- **La gara non è legata ai live (2/12/2026):** inizio e fine li decide la band dal pannello; se non li tocca, la gara va fino all'inizio del prossimo live pubblico. I testi del sito non parlano più di live: dicono solo **"La gara si chiude <giorno> alle <ora>."** (o "La data di chiusura della gara arriva presto." se non c'è una fine). Il premio: "se vinci, ti scriviamo noi per dirti come ritirarlo" (sull'Instagram lasciato dal giocatore).
- **Finestra della gara decisa a mano (1/12/2026):** nel pannello (Giochi → "Quando è aperta") si scelgono **inizio e fine** della gara in corso. I campi partono dalla gara com'è: di base fino all'inizio del **prossimo live pubblico**. Con le date scelte a mano i live che cadono in mezzo non chiudono la gara; i punteggi fatti prima dell'inizio non contano. "Torna automatica" cancella la scelta. Quando una gara con le date a mano finisce, la successiva **riparte automatica** fino al live dopo. Sul sito la scritta diventa "La gara si chiude <giorno> alle <ora>." Il premio si ritira al live in cui si chiude la gara, o **al primo live dopo** se la fine l'ha decisa la band. Lo storico dei vincitori e "Premio consegnato" sono legati alla gara (al momento in cui si chiude), non più al live (migrazione 0018).
- **Instagram del giocatore (30/11/2026):** quando salva il punteggio, il giocatore può lasciare il suo nome Instagram. È **facoltativo e privato**: sta in una tabella a parte (`punteggi_contatti`) che legge solo il pannello, non compare mai sul sito né nelle classifiche, e si cancella da solo **30 giorni dopo la fine della gara** in cui è stato lasciato (pulizia notturna `pulizia-instagram`). Il browser lo ricorda sul dispositivo, come il soprannome.
- **Chi vince (30/11/2026):** vince **il primo in classifica che ha lasciato il suo Instagram**, così la band può trovarlo. Se il primo non l'ha lasciato, il pannello lo segnala ("Primo in classifica: …, senza Instagram") e il premio va al primo contattabile. Sul sito "L'ultima gara l'ha vinta…" segue la stessa regola.
- **Premio:** chi vince la gara riceve un gadget del merch e lo ritira a quel live (se quella sera non c'è, a un live successivo). Sul sito si vede chi ha vinto l'ultima gara. Nel pannello (scheda Giochi) c'è la classifica completa della gara in corso, da leggere al live, e lo storico dei vincitori con la spunta "Premio consegnato".

## Canzoni richieste: "Chiedicela" (30/11/2026)

- In "Fate anche…?" (home, sezione B2, e `/link`) si cerca una canzone nella scaletta. Se non c'è compare **"Chiedicela"**: un tocco salva il testo cercato e risponde "Segnata!".
- Si salva **solo il testo**, nessun dato di chi la chiede. Al massimo 10 richieste all'ora dallo stesso indirizzo (impronta cifrata dell'IP, come per il modulo).
- Nel pannello, scheda **Canzoni**: le richieste raggruppate per titolo (senza badare a maiuscole e accenti), le più chieste in cima, con quante volte e quando l'ultima. "Togli" le cancella.

## Video: home e Foto e video (30/11/2026)

- I video si gestiscono dal pannello, scheda **Video**: link (post o reel di Instagram, o video di YouTube), titolo, ordine, "In evidenza", "Mostra sul sito". Il link viene controllato: altri siti non sono accettati.
- **Home, sezione B4 "In video"** (dal 2/12/2026): **solo il video in evidenza**, con "Guarda il video" e il link **"Guarda tutti i video"** che porta alla pagina Foto e video. Niente "Aprilo su…" né barra dei cookie in home (2/12/2026). Ce n'è **uno solo in evidenza** (il database non ne accetta due). Foto (B3) e video (B4) sono in una sezione a fondo nero, staccata dal teal del Lato B (date e "Fate anche…?").
- **Pagina Foto e video** (`/foto`, nel menu "Foto/Video"): in cima tutti i video pubblicati, a griglia, poi le foto.
- **Consenso (scelta dell'utente: i lettori caricati subito):** Instagram e YouTube possono usare i loro cookie, quindi i lettori si caricano con la pagina **solo dopo "Carica sempre i video"** (barra sopra i video nella pagina Foto e video; in home dal 2/12/2026 non c'è, per non distrarre: lì il video si carica solo premendo Guarda, o con la pagina se la scelta è già stata fatta). La scelta resta sul dispositivo e si toglie con "Non caricarli più" o dalla pagina Privacy (sezione Video).
  - Prima della scelta: YouTube mostra la sua anteprima vera, servita dal nostro dominio (`/api/anteprima/<id>`, in cache una settimana), quindi Google non riceve nulla; Instagram mostra la foto della band in completo nero. Il play carica solo quel video.
  - YouTube usa il lettore `youtube-nocookie`. Per i reel di Instagram, dentro il lettore va premuto anche il play di Instagram.
- Senza video pubblicati resta il riquadro "Il video arriva presto" in home, e in Foto e video ci sono solo le foto.
- Primi video (migrazione 0015): il reel dello spettacolo a tema (in evidenza) e la puntata 94 del podcast MeteoRitivo, "Tra Mari e Meteo", con la band ospite. I titoli si cambiano dal pannello.

## Note di copertina (30/11/2026)

- Dopo Chambers c'è **Giovanni Marinelli**, presidente onorario: "Felice papà di Nina: lo vedi poco, ma c'è sempre. Dà il nome alla band." Per ora senza foto, per scelta.
- La sezione si chiude con la **foto di gruppo** sotto il gazebo (`src/assets/foto/gruppo-gazebo.jpg`, copia ridotta senza metadati), larga, con la didascalia "Tutti noi. Il palco è piccolo, ma ci stiamo."

## Rider tecnico (30/11/2026)

- Il rider (`/kit/rider`, il PDF del kit e la scheda in `/kit`) ha la **lista dei canali** (10, dalla cassa alla voce dell'ospite) e i **monitor** (2 frontali e 1 batteria, in ear; in ear e bodypack sono nostri), presi dal rider della band (rev. 2, 29/11/2024). Il numero di telefono del rider originale **non** è sul sito: i contatti passano dal modulo.
- Su fondo bianco, perché si stampa spesso in bianco e nero. In stampa il carattere è un po' più piccolo, così tutto sta in una pagina A4.

## Plettro: teoria e accordatore (18/12/2026)

Le specifiche complete sono in `PLETTRO.md`. Queste sono le scelte prese per il sito.

- **Dove sta:** `/plettro`, una pagina sola con le sezioni via hash (`#canzoni`, `#accordi`, `#scale`, `#armonia`, `#lezioni`, `#voce`, `#metronomo`, `#accordatore`). Accordi, Scale, Armonia e Lezioni stanno sotto la scheda **Teoria**, con una riga di sottoschede. Si apre su Canzoni. Ogni sezione si può salvare nei preferiti.
- **Chi la vede:** è pubblica ma **non linkata** da nessuna parte del sito. Ha `noindex, nofollow`, non c'è Analytics e non c'è nella sitemap (il sito non ne ha una). In `robots.txt` **non** c'è il `Disallow`: se il crawler non potesse aprire la pagina, non leggerebbe neanche il `noindex`.
- **Login solo per la band:** il resto di Plettro gira nel browser e non chiede account. Il login serve solo al **canzoniere della band** (vedi in fondo): un account a testa, email e password, nella tabella `plettro_membri`. Il pannello `/admin` resta solo per l'admin.
- **Memoria:** preferenze e lezioni fatte stanno in `localStorage`, sotto la chiave `plettro`, e solo sul dispositivo. I testi delle canzoni stanno in IndexedDB, solo nel browser (vedi sotto).
- **Grafica:** è quella del sito (carta, inchiostro, angoli vivi, filetti, Schibsted e Atkinson), senza Barra e senza piè di pagina. La testata è nera. In più c'è il **tema scuro**, che segue il telefono. L'unico codice in più sono i colori dei gradi: fondamentale rossa, terze blu, quinte neutre, settime viola, estensioni teal. Sono stati scuriti un po' rispetto al prototipo, per il contrasto del testo bianco nei pallini.
- **Installabile:** si aggiunge alla schermata Home da `/plettro` (manifest in `public/plettro/`, scope `/plettro/`). Si apre a schermo intero, con il nome "Plettro". Dalla fase 2 funziona anche **offline** (vedi sotto).
- **Microfono:** si accende solo con "Avvia il microfono" e si spegne uscendo dalla sezione Accordatore. Se il microfono è negato compare il messaggio e resta il tono di riferimento. Sul sito non ci sono header che blocchino il microfono.
- **Codice:** la logica musicale sta in `src/lib/plettro/` (TypeScript puro, testato con `npm test`), l'interfaccia in `src/components/plettro/`. Non ci sono framework.

## Plettro: lettore di canzoni (fase 2, 18/12/2026)

- **Diritti d'autore:** senza Supabase configurato, testi e accordi stanno **solo nel browser**, in IndexedDB (database `plettro`, archivi `brani` e `scalette`). Per la band, testi e accordi stanno anche su Supabase, ma li legge e li scrive **solo chi è in `plettro_membri`** (vedi «Canzoniere della band»): non sono mai pubblici. Dal 18/12 la libreria parte con **la scaletta della band** (vedi sotto): solo titoli e artisti, che sono già pubblici sul sito. Se IndexedDB non c'è (navigazione privata su alcuni browser), le canzoni restano in memoria fino alla chiusura e la pagina lo dice. Al primo salvataggio si chiede al browser di non cancellare i dati (`navigator.storage.persist`).
- **Rotte:** `#canzoni` (libreria), `#canzoni/scalette`, `#canzoni/nuova`, `#canzoni/<id>` (lettore; `?s=<id scaletta>` se si arriva da una scaletta), `#canzoni/<id>/modifica`, `#canzoni/scaletta/<id>`.
- **Formati in ingresso:** testo con gli accordi sulla riga sopra (come nei canzonieri) oppure ChordPro (`[C]` dentro il testo, `{title}`, `{artist}`, `{key}`, `{capo}`, `{tempo}`, `{soc}`/`{eoc}`, `{comment}`). Gli accordi si leggono in Do Re Mi e in C D E. Una riga è "di accordi" se tutte le parole sono accordi o segni neutri (`|`, `x2`, `N.C.`…). "Rit:", "Strofa:", "Intro:" diventano etichette; "Intro: Am F" tiene gli accordi. Quello che non si riconosce resta grigio in anteprima. Dentro si salva sempre in ChordPro.
- **Trasporto:** da −11 a +11 semitoni. Il nome delle note segue la tonalità di arrivo (diesis in Sol Re La Mi Si Fa♯, bemolli in Fa Si♭ Mi♭ La♭ Re♭; in Do/Lam: Do♯ Mi♭ Fa♯ La♭ Si♭). La tonalità è quella di `{key}` o, se manca, del primo accordo.
- **Capotasto:** gli accordi mostrati sono le **forme** da fare con il capotasto (suono − capo). Il consiglio prova i capotasti da 0 a 7 e sceglie quello con meno barrè (barrè +2, nessuna forma +3, nessuna corda a vuoto +1, e un piccolo costo per ogni tasto di capo). Si mostra solo se fa risparmiare almeno un barrè.
- **Semplifica:** "Un po'" riduce a maggiore, minore, 7, m7♭5, dim e aum; "Molto" lascia solo maggiore, minore e dim. Tutti e due tolgono il basso (`/Mi`).
- **Per canzone si salvano** trasporto, capotasto, semplificazione, BPM, battute per riga, battiti per battuta, velocità e preferita. La grandezza del testo (14–40 px) è una sola per tutte, in `localStorage`.
- **Scorrimento:** a mano, oppure automatico in px al secondo. "Velocità dai BPM" calcola la velocità perché passi una riga ogni N battute. "Batti il tempo" fa la media degli ultimi 4 intervalli e ricomincia dopo 2 secondi di pausa. Lo scorrimento si ferma in fondo e quando si esce dalla canzone.
- **Modalità palco:** schermo intero, sempre scuro, schermo che non si spegne (Wake Lock, ripreso al ritorno nell'app). In alto restano solo titolo, Prima, Scorri, Dopo ed Esci. Un tocco nel terzo alto dello schermo torna indietro di una pagina, altrove va avanti; una pressione lunga passa alla canzone dopo della scaletta. **Pedale Bluetooth:** Pagina giù, freccia giù/destra e spazio vanno avanti; Pagina su e freccia su/sinistra tornano indietro. "Suona dal vivo" in una scaletta entra in palco dalla prima canzone.
- **Backup:** "Esporta tutto" scarica un JSON (`formato: plettro`, `versione: 1`) con canzoni e scalette. "Importa file" accetta quel JSON (se una canzone c'è già vince la copia modificata più di recente) e file `.cho`, `.chopro`, `.chordpro`, `.txt`. Ogni canzone si scarica anche da sola in ChordPro. "Stampa" stampa solo titolo, testo e accordi, in nero.
- **Offline:** il service worker (`public/plettro/sw.js`, scope `/plettro/`) si registra solo in produzione. La pagina va prima in rete e, se non c'è, usa la copia salvata. CSS, JS e font sono presi dalla cache. Alla prima visita la pagina passa al service worker le risorse già caricate, così è pronta subito. Per forzare un aggiornamento si cambia `CACHE` in `sw.js`.
- **Telefono:** sotto i 700 px le sezioni sono una barra in basso, a portata di pollice. Dalla fase 4 le schede sono cinque: Canzoni, Teoria, Voce, Tempo (il Metronomo) e Accorda (l'Accordatore).

## Plettro: voce, metronomo e palco (fase 4 locale, 18/12/2026)

Tutto gira nel browser: niente server, niente account. Il canzoniere condiviso della band (punto 6.5 di `PLETTRO.md`) **non** è in questa consegna.

- **Metronomo (`#metronomo`):** da 30 a 250 BPM, tempi 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 12/8. In x/4 i BPM contano le semiminime; in x/8 contano gli ottavi e l'accento cade sui gruppi (6/8 = 3+3, 7/8 = 2+2+3, 12/8 = 3+3+3+3). Suddivisioni: nessuna, ottavi, terzine, sedicesimi (in x/8 solo "Doppi"). Accento sull'uno a scelta. Il clic è programmato sull'orologio audio, non con i timer della pagina. Il quadrato lampeggia a ogni colpo, anche a volume zero (pieno sull'uno, chiaro sugli altri, verde durante il conto). Un cambio di tempo vale dalla battuta dopo. Barra spaziatrice: avvia e ferma. Il metronomo **continua** se si cambia sezione, finché non lo si ferma.
- **Conto iniziale:** 0, 1 o 2 battute, a voce («uno, due…») se il browser ha una voce italiana e l'utente l'ha scelto. Ogni canzone ha i suoi BPM, tempo e conto. «Scorri», anche in modalità palco, parte dopo il conto; con «Continua a battere il tempo» il clic resta acceso mentre scorre.
- **Microfono per la voce:** si accende solo durante un esercizio e si spegne uscendo dalla sezione Voce o dalla canzone. Rilevamento fra 70 e 1100 Hz. Se è negato compare un messaggio, e restano l'ascolto degli esercizi e l'inserimento a mano.
- **Estensione (`#voce`):** quattro passi: grave comoda, acuta comoda, grave estrema, acuta estrema. Gli estremi si possono saltare. Una nota vale se resta entro ±30 cent per 1 secondo, e l'acuta deve stare sopra la grave. Si può anche inserire a mano. Si salva in `localStorage` con lo storico delle misure (le ultime 20). Senza una misura gli esercizi usano Mi3–La4.
- **Tonalità consigliata (nel lettore, «La tua voce»):** servono la nota più grave e la più acuta della melodia nella tonalità originale. Si inseriscono a mano, si cantano, o vengono dalla melodia trascritta. Si provano i trasporti da −6 a +6. Un trasporto costa 100 punti se tocca un limite (estremi misurati o, se mancano, due semitoni oltre la zona comoda) e 1000 se esce dall'estensione. Ogni semitono di distanza dalla tonalità originale aggiunge 1,5 punti. Si aggiunge poi il costo della chitarra: barrè e capotasto, come nel consiglio del capotasto. Si mostrano le tre migliori. Toccarne una applica trasporto e capotasto alla canzone.
- **Intonazione (`#voce/intonazione`):** in «Ripeti la nota» ci sono 8 note nella zona comoda. La nota riesce se resta entro ±15 cent per 1 secondo e vale anche un'ottava sopra o sotto; dopo 9 secondi si passa alla successiva. **Scale e arpeggi** (scala maggiore, triade, pentatonica, sirena): l'app suona lo schema, poi l'utente lo ripete sul tempo. Il punteggio è la parte di ogni nota cantata entro 50 cent, saltando i primi 150 ms. A ogni giro la nota di partenza sale di un semitono, finché lo schema sta nell'estensione comoda. **Riscaldamento:** dal 18/12 è guidato, vedi «Plettro: riscaldamento guidato».
- **Armonie (`#voce/armonia`):**
  - **Le note dell'accordo:** l'app tiene un accordo e chiede la fondamentale, la terza o la quinta. Vale qualsiasi ottava, entro ±20 cent per 1 secondo.
  - **La terza sopra una scala:** scala maggiore con terza sopra, terza sotto o sesta sotto, nella tonalità che sta meglio nell'estensione.
  - **Seconda voce su frasi brevi:** 12 frasi originali sui giri più comuni, più la melodia della canzone se è stata trascritta.
  - **Regola della seconda voce:**
    - si parte dalla terza (o sesta) diatonica;
    - nella voce «Seconda voce», sui tempi forti si passa alla nota dell'accordo più vicina dal lato giusto;
    - un salto più largo di una quinta si corregge di un'ottava;
    - la seconda voce non va mai all'unisono con la melodia e non la incrocia;
    - tutta la linea si sposta di ottava per stare nell'estensione.
  - **Registra e confronta** usa la registrazione del browser. Il file resta solo in memoria, finché lo si cancella o si chiude la pagina, e si riascolta insieme alla melodia.
- **Trascrizione della melodia (nel lettore):** una battuta di conto sui BPM della canzone, poi si canta sul clic e si tocca «Ferma». Il percorso:
  - le altezze si lisciano con una mediana su 5 campioni;
  - i buchi sotto i 90 ms si uniscono;
  - le note più corte di 0,12 s si scartano;
  - le note si allineano agli ottavi;
  - due note uguali vicine diventano una sola.

  Il rullo si corregge con Su, Giù e Togli la nota. La melodia salvata sta nella canzone, in IndexedDB, e torna nel backup.
- **Scalette:** per ogni canzone di una scaletta si salvano una **nota da palco** (fino a 80 caratteri) e la **tonalità della serata** (da −6 a +6 rispetto alla canzone originale). Valgono solo in quella scaletta e non toccano la canzone. In palco la nota si legge sopra il testo, e la luce del metronomo lampeggia nella barra in alto.
- **Lezioni:** sono 20; le lezioni dalla 14 alla 20 parlano di seconde voci. Gli esempi aprono l'esercizio giusto in Voce → Armonie.
- **Service worker:** `CACHE` è passato a `plettro-v2`, così chi ha già installato Plettro scarica i file nuovi.

## Plettro: repertorio in libreria e PDF della scaletta (18/12/2026)

- **Repertorio nella libreria:** le canzoni di `src/data/repertorio.json` (la stessa lista di «Fate anche…?» in home e su `/link`) entrano nella libreria di Plettro alla prima apertura, come schede con **solo titolo e artista**. Vale solo se Supabase non è configurato: altrimenti le canzoni sono quelle del canzoniere della band, che parte dalla stessa lista (vedi sotto).
  - In elenco sono segnate «testo da aggiungere» finché non hanno testo o accordi. Nel lettore un avviso porta all'editor.
  - Capotasto, BPM, tempo e conto si possono impostare anche senza testo.
  - Ogni canzone si offre **una volta per dispositivo** (l'elenco è in `localStorage`, `repertorio`): una cancellata non torna. Una aggiunta più avanti a `repertorio.json` arriva alla visita dopo.
  - Se in libreria c'è già una canzone con lo stesso titolo, non si duplica.
  - Senza IndexedDB la libreria è solo in memoria, quindi il repertorio si ricarica a ogni apertura.
- **PDF della scaletta («Scarica il PDF da palco»):** un foglio A4 da stampare e attaccare a terra. Il file si chiama come la scaletta. È scritto direttamente dal browser, senza librerie, con i font standard Helvetica e Helvetica Bold.
  - **In testa:** nome della scaletta, numero di canzoni e data.
  - **Per ogni canzone:**
    - numero e titolo in maiuscolo;
    - a destra il **capotasto** in un riquadro nero («CAPO 2»), oppure «senza capo», così si vede quando toglierlo;
    - sotto, la tonalità che suona (con la tonalità della serata se c'è, e le forme se c'è il capotasto), i BPM (con il tempo se non è 4/4) e la nota da palco.
  - **Al massimo due pagine**, cioè un foglio A4 stampato fronte e retro (18/12, scelta dell'utente). Fino a 10 canzoni sta tutto su una pagina, con titoli da 32 a 48 pt. Da 11 in su le canzoni si dividono a metà sulle due pagine, e le righe si stringono solo quanto serve: con 20 canzoni i titoli sono a circa 35 pt, con tutte le 43 del repertorio a circa 16 pt.
  - Numero e riquadro del capotasto smettono di crescere oltre i 34 pt, per lasciare spazio ai titoli. Le righe di dettaglio restano a 11 pt finché c'è posto, poi si stringono (mai sotto i 7 pt).
  - Tutti i titoli hanno la stessa grandezza: la più grande in cui entrano tutti, mai sotto i 24 pt (o sotto la grandezza della riga, quando le righe sono più piccole). Quelli ancora troppo lunghi si tagliano con «…».
  - Diesis e bemolli si scrivono «#» e «b», perché i font standard del PDF non li hanno.
- Nell'elenco della scaletta ogni riga mostra anche il capotasto.

## Plettro: canzoniere della band (18/12/2026, scelte dell'utente)

- **Cosa si salva:** canzoni e scalette, con tutto quello che hanno dentro: testo e accordi (in ChordPro), capotasto, trasporto, semplifica, BPM, tempo, conto, velocità di scorrimento; per le scalette l'ordine, la nota da palco e la tonalità della serata. Tabelle `plettro_brani` e `plettro_scalette` (migrazione 0019).
- **Chi le vede e chi le cambia:** **solo la band**, e tutti i membri possono creare, modificare ed eliminare. Un visitatore senza account non vede niente: le policy RLS lasciano passare solo chi è in `plettro_membri` (funzione `is_band()`). L'admin aggiunge e toglie i membri.
- **Entrare:** la scheda **Canzoni** chiede subito email e password: senza account non si vede nessuna canzone, neanche i titoli, e anche i link diretti (`#canzoni/…`) portano all'accesso. Il resto di Plettro (Teoria, Voce, Metronomo, Accordatore) resta aperto a tutti, e la pagina d'accesso lo dice. Gli account li crea l'admin in Supabase (vedi `SETUP.md`): non ci si registra da soli. Un account che non è tra i membri viene respinto con un messaggio. Il login resta salvato sul telefono (chiave `plettro-auth`, separata da quella del pannello).
- **Il telefono tiene una copia:** il database è la fonte, ma ogni telefono ne tiene una copia in IndexedDB, così canzoni e scalette funzionano anche senza rete, sul palco.
  - Ogni modifica parte da sola dopo un secondo e mezzo. Senza rete resta **in coda** («1 modifica da inviare: partono appena c'è rete.») e parte quando la rete torna.
  - Il telefono si aggiorna all'apertura, quando torna in primo piano, quando torna la rete e con «Aggiorna». Le canzoni cancellate da un altro membro spariscono anche qui.
  - Se due membri cambiano la stessa canzone, **vince l'ultima modifica** inviata.
  - Nel lettore si legge chi ha fatto l'ultima modifica e quando («ultima modifica di Celi il 18/12 alle 10:52»).
- **Canzoni che avevi già sul telefono:** quelle create prima di entrare restano segnate «solo su questo dispositivo» finché non premi **«Carica nel canzoniere»**. Le schede vuote del repertorio che sono già nel database vengono sostituite da quelle della band; quelle con testo restano tue.
- **Le preferite restano personali:** la stella non va nel database, ognuno ha le sue.
- **Esci:** toglie dal telefono le copie del canzoniere della band (restano solo le canzoni «solo su questo dispositivo», che si rivedono al prossimo accesso) e torna la pagina d'accesso. Se ci sono modifiche non ancora inviate, chiede conferma.
- **Senza chiavi Supabase** l'accesso non compare e Canzoni funziona come prima, tutto nel browser, con il repertorio caricato da `repertorio.json`.
- **Aggiungere canzoni a una scaletta:** nella scelta compaiono solo le canzoni che non sono già nella scaletta, così l'elenco si accorcia man mano. Una canzone tolta dalla scaletta torna nella scelta.
- **Codice:** la logica di sincronizzazione è in `src/components/plettro/canzoni/sincronia.ts` (pura, testata), il collegamento a Supabase in `band.ts`. `supabase-js` si scarica solo quando si entra o se c'è già un login.

## Plettro: modalità ascolto (fase 3, 18/12/2026, scelte dell'utente)

- **Cosa fa:** con «Ascolta» (nel lettore e nella barra della modalità palco) Plettro ascolta dal microfono gli accordi che suoni. Quando arriva l'accordo atteso successivo evidenzia la sua riga e la porta a un terzo dello schermo. È sperimentale: «Scorri» resta sempre disponibile.
- **Solo accordi, niente parole:** il riconoscimento della voce non c'è, per scelta. Tutto avviene sul telefono, funziona offline e l'audio non esce dal dispositivo: non viene registrato né inviato.
- **Come riconosce l'accordo:** lo spettro del microfono diventa un cromagramma (12 classi di altezza), che si confronta con la «sagoma» degli accordi della canzone. Le sagome tengono conto delle armoniche della chitarra e del basso dello slash. Conta il suono reale: il trasporto e la tonalità della serata cambiano gli accordi attesi, il capotasto no (cambia solo le forme).
- **Come avanza:**
  - guarda solo i due accordi successivi;
  - va avanti quando il prossimo somiglia abbastanza (soglia 0,72) e più di quello attuale, per almeno 0,35 secondi;
  - salta di due accordi solo se è molto chiaro, mai di più;
  - non torna mai indietro da solo;
  - se suoni altro (un assolo, un errore) o c'è silenzio, aspetta.
- **Accordi ripetuti:** lo stesso accordo due volte di fila conta come uno, perché a orecchio non si sente dove inizia il secondo. Una riga che ripete l'accordo della riga prima resta saltata finché non cambia accordo.
- **Ritornelli e ripetizioni («x2»):** Plettro segue il testo come è scritto. Se la band ripete un pezzo che non è scritto due volte, si corregge a mano.
- **Correzione a mano:** mentre ascolta, un tocco su una riga dice «siamo qui» e riparte da lì. In modalità palco il tocco su una riga corregge invece di girare pagina; fuori dalle righe si gira pagina come prima.
- **Con le altre funzioni:** «Scorri» ferma l'ascolto e «Ascolta» ferma lo scorrimento. Passando alla canzone dopo della scaletta, l'ascolto continua e riparte dall'inizio. Cambiando trasporto o semplifica tiene il punto. Uscendo dal lettore il microfono si spegne.
- **Canzoni senza accordi:** «Ascolta» dice che segue gli accordi e propone «Scorri».
- **Microfono:** si chiedono audio senza cancellazione dell'eco e senza riduzione del rumore, perché quei filtri pensati per la voce taglierebbero la chitarra. Se il permesso è negato compare il messaggio.

## Plettro: scaletta dal vivo (18/12/2026, scelta dell'utente)

- **Cosa fa:** sul palco i telefoni della band che hanno aperto la stessa scaletta in modalità palco si seguono. Quando uno passa alla canzone dopo (o prima), gli altri ci vanno da soli. Funziona solo per chi è entrato nel canzoniere della band.
- **Chi guida:** nessun ruolo fisso. Vince la scelta più recente fatta a mano, con «Prima», «Dopo» o la pressione lunga. Aprire la modalità palco non sposta nessuno: chi arriva dopo raggiunge la canzone degli altri.
- **Sganciarsi:** nella barra del palco, sotto il titolo, c'è «Dal vivo con Celi e Coraz · segui», con un quadratino verde. Un tocco lo cambia in «Sganciato dalla band · riaggancia»: il telefono va per conto suo, e nessuno segue le sue scelte. Riagganciandosi raggiunge la band.
- **Cosa passa in rete:** solo la presenza su un canale Supabase Realtime (`plettro:scaletta:<id>`). Viaggiano l'id della canzone, il nome del membro e l'ora della scelta: mai testi, e nel database non si scrive niente. Si chiude uscendo dalla modalità palco.
- **Orologi diversi:** una scelta fatta a mano ha sempre un'ora più alta di tutte quelle già viste, quindi vince anche se gli orologi dei telefoni non coincidono.
- **Con le altre funzioni:** seguendo la band lo scorrimento si ferma. L'ascolto (fase 3) continua e riparte dall'inizio della nuova canzone.
- **Barra del palco:** sul telefono il titolo sta sulla prima riga e i bottoni occupano tutta la seconda. Il testo comincia sotto la barra, qualunque sia la sua altezza.
- **Codice:** la regola di chi seguire è in `src/components/plettro/canzoni/insieme.ts` (pura, testata), il canale in `dalvivo.ts`.

## Plettro: karaoke sul maxischermo (18/12/2026, scelte dell'utente)

- **Cosa fa:** ai live, su un monitor o un proiettore, il pubblico legge il testo della canzone che la band sta suonando e lo canta con lei. Si apre dalla pagina della scaletta con «Karaoke sul maxischermo» (`#canzoni/karaoke/<id>`).
- **Dove sta il testo:** solo sullo schermo, mai a un indirizzo pubblico. Lo apre un membro della band sul portatile collegato al maxischermo, dopo l'accesso al canzoniere: i testi sono coperti da diritti e restano dietro l'accesso, come il resto del canzoniere.
- **Chi guida:** il telefono sul palco. Il portatile entra nella scaletta dal vivo come «schermo»: segue e basta, non guida mai e non compare tra i compagni («karaoke collegato» nella barra del palco). Va sulla canzone scelta per ultima; se nessuno ha ancora scelto, va dove sono i telefoni.
- **La riga:** il telefono manda il numero della riga a cui è arrivato, con «Ascolta» (che segue gli accordi) oppure con un tocco sulla riga, che funziona in modalità palco quando c'è uno schermo collegato. Passa solo il numero, mai il testo. Vince la riga mandata per ultima da un telefono sulla stessa canzone. Un telefono sganciato dalla band non la manda.
- **Cosa si vede:** la riga di adesso molto grande, senza accordi, e sotto più piccola la prossima da cantare. Le parole già cantate diventano rosse e un plettro pixel saltella da una parola all'altra. Il ritmo delle parole è stimato dai BPM e dalle «battute per riga» della canzone, in proporzione alle sillabe; senza BPM una riga dura 4,5 secondi. Ogni nuova riga dal telefono rimette tutto a posto. Le righe solo strumentali sono tre note pixel; il ritornello ha l'etichetta «Ritornello».
- **Contorno:** Giova, Celi, Coraz e Chambers in pixel, due per lato, saltellano a tempo coi BPM; in alto le lucine. Sul telefono o in una finestra stretta la band sta sotto il testo.
- **Tra le canzoni:** il cartello «Prossima canzone», il titolo, «Pronti?» e il conto 3-2-1, poi la prima riga in attesa. Se arriva una riga dal palco, il cartello si chiude subito. Prima che la band apra il palco c'è «Karaoke · Mari sugli alberi · Tra poco si canta tutti insieme».
- **Il portatile:** «Schermo intero» (o il tasto F), schermo sempre acceso, puntatore e bottoni che spariscono se il mouse sta fermo. Le frecce, lo spazio e Pagina giù/su spostano la riga a mano; N e P cambiano canzone. Senza Supabase, o senza accesso, il karaoke va solo con la tastiera. Con «riduci movimento» niente salti.
- **Canzoni senza testo:** lo schermo mostra «Questa la suoniamo noi».
- **SIAE:** il karaoke mostra testi di altri autori in pubblico. Va dichiarato nel borderò come il resto della serata; se il locale lo chiede, vale la licenza della serata. Da verificare con chi organizza.
- **Codice:** righe, sillabe e tempi in `src/lib/plettro/karaoke.ts` (pura, testata); la scelta di canzone e riga per lo schermo in `insieme.ts`; la schermata in `src/components/plettro/canzoni/karaoke.ts`; il contorno chiaro degli sprite in `src/lib/giochi/pixel.ts`.

## Plettro: impostazioni personali nel canzoniere (18/12/2026, scelte dell'utente)

- **Cosa è personale:** il capotasto, la semplificazione degli accordi, la velocità dello scorrimento e la dimensione del testo, per ogni canzone. La **tonalità resta della band**, come BPM, testo, accordi e tutto il resto.
- **Il valore della canzone:** finché un membro non cambia niente, vede i valori salvati nella canzone. Il capotasto della canzone fa da consiglio di partenza: chi suona il basso o le tastiere lo toglie per sé, e gli altri non se ne accorgono. Si imposta dall'editor («Capotasto»).
- **Dove si salvano:** sull'account del membro (tabella `plettro_impostazioni`, migrazione 0020), con una copia sul telefono per usarle senza rete. Ognuno vede e scrive solo le sue. Si ritrovano su ogni dispositivo con cui si entra; uscendo dal canzoniere spariscono dal telefono, perché sul telefono può entrare un altro membro.
- **Nel lettore:** sotto i comandi c'è scritto che sono solo tuoi. «Usa quelli della canzone» riporta capotasto, semplificazione e velocità ai valori della canzone; la dimensione del testo resta.
- **Cambiare il capotasto non modifica la canzone:** non parte niente verso la band e «ultima modifica di…» non cambia. Una modifica condivisa (per esempio i BPM) salva la canzone con i suoi valori, non con quelli personali.
- **Libreria e scaletta** mostrano il proprio capotasto. Il **PDF da palco** stampa quello della canzone, uguale per tutti.
- **Dimensione del testo:** è per canzone. L'ultima scelta fa da partenza per le canzoni che non ne hanno una. Vale anche senza canzoniere, sul telefono.
- **Senza canzoniere** (sito senza Supabase, o prima di entrare), capotasto, semplificazione e velocità si salvano nella canzone, come prima.
- **Senza la migrazione 0020** il canzoniere funziona lo stesso; le impostazioni restano in coda sul telefono e partono quando la tabella c'è.
- **Codice:** la regola in `src/components/plettro/canzoni/personali.ts` (pura, testata), l'invio in `band.ts`, il lettore in `vista.ts`.

## Plettro: cercare e incollare testi e accordi (18/12/2026, scelta dell'utente)

- **Niente recupero automatico dal web:** resta fuori dal perimetro (`PLETTRO.md`, sezione 7). I siti di accordi lo vietano nei termini d'uso, i testi sono protetti, non c'è un servizio ufficiale con gli accordi e uno scraper si romperebbe al primo cambio di pagina. La ricerca la fa la persona, nel suo browser.
- **Cerca:** nell'editor «Cerca testo e accordi», e nel lettore di una canzone senza testo «Cerca in rete», aprono in una scheda nuova una ricerca Google di «titolo artista accordi». Nell'editor serve almeno il titolo.
- **Incolla e pulisci:** quando si incolla nel riquadro del testo più di una riga, o si usa «Incolla dagli appunti», il testo viene ripulito prima di entrare:
  - via le righe del sito: pulsanti, crediti, visualizzazioni e indirizzi; le righe di tablatura; i diagrammi degli accordi («Am x02210»); il markup di Ultimate Guitar; titolo e artista, ma solo in cima, perché il ritornello spesso ripete il titolo;
  - capotasto («Capo 2», «Capotasto al 3° tasto», «No capo») e tonalità («Tonalità: Am», «Key: G») riempiono i campi se sono vuoti;
  - il ritornello («Rit.», «Ritornello», «Chorus») diventa una sezione `{soc}`/`{eoc}`, fino alla prima riga vuota. «Rit. x2» senza niente sotto resta un'etichetta;
  - più righe vuote di fila diventano una.
  Il ChordPro si incolla com'è. Un messaggio dice cosa è stato tolto e trovato; «Rimetti com'era» rimette il testo copiato senza pulizia.
- **Da completare:** nella libreria, «Solo da completare (N)» mostra le canzoni ancora senza testo. Nell'editor di una di queste, «Salva e passa alla prossima da completare» salva e apre la successiva in ordine alfabetico; finita la lista, ricomincia dall'inizio.
- **Più file insieme:** «Importa file» nella libreria accettava già più file ChordPro o di testo insieme.
- **Codice:** la pulizia in `src/lib/plettro/songs/pulisci.ts` (pura, testata), l'editor in `vista.ts`.

## Plettro: parti per strumento (18/12/2026, scelte dell'utente)

- **Strumenti:** chitarra, basso, voce e cori, percussioni, ukulele, tastiera.
- **Dove si scrivono:** nel lettore, «Parti per strumento»: si sceglie lo strumento e c'è un riquadro per «Tutta la canzone» e uno per ogni tipo di sezione del testo (intro, strofa, pre-ritornello, ritornello, bridge, strumentale, finale). La parte del ritornello vale per tutti i ritornelli. Se il testo non ha etichette di sezione c'è solo il riquadro per tutta la canzone. Una parte di una sezione che non c'è più nel testo resta, segnata «non c'è più nel testo», finché non la si svuota.
- **Dove si leggono:** dentro il testo. In «Il tuo strumento» ciascuno sceglie il suo; la parte compare sotto l'etichetta della sezione, e quella di tutta la canzone in cima. Lo strumento scelto resta sul dispositivo, come la notazione.
- **Voce:** chi sceglie «Voce e cori» legge il testo senza accordi (anche le righe di soli accordi spariscono); «Accordi: Mostra» li rimette.
- **Della band:** le parti stanno nella canzone, si sincronizzano con il canzoniere e ogni membro le vede e le può modificare. Vince l'ultima modifica. Non serve una migrazione (vivono nella colonna `dati`).
- **Cosa non cambia:** le parti non contano come righe, quindi «Ascolta», la scaletta dal vivo e il karaoke seguono il testo come prima. Il karaoke e il PDF non mostrano le parti.
- **Codice:** `src/lib/plettro/songs/parti.ts` (puro, testato), il disegno in `rendi.ts`, il pannello in `vista.ts`.

## Plettro: riscaldamento guidato (18/12/2026, scelte dell'utente)

- **Dove:** Voce → Intonazione, in cima. Sostituisce il riscaldamento di prima: i programmi da 5 e 10 minuti diventano guidati, quelli creati dall'utente restano (un esercizio sconosciuto viene tolto).
- **Gradini in pixel:** ogni nota è un gradino, più alto se la nota è più acuta. Giova (sprite dei giochi) sale e scende con la voce, piegata all'ottava della nota da prendere (uomini e donne fanno gli stessi esercizi). Il gradino da prendere lampeggia, si riempie mentre lo tieni e si accende con le scintille quando è preso; quelli mancati diventano grigi. Con «riduci movimento» niente scintille.
- **Due giri per esercizio:**
  - **ti aspetto:** l'app suona la nota (mentre suona non ascolta), poi aspetta. Una nota è presa se resta entro ±25 cent per 0,6 secondi, a qualsiasi ottava. Dopo 7 secondi la risuona; dopo 16 passa oltre e la segna mancata;
  - **a tempo:** l'app suona lo schema, due clic, poi i gradini scorrono verso Giova sul tempo dei BPM dell'intonazione. Un gradino è preso se almeno metà della sua durata (tolto l'attacco) è entro ±50 cent.
- **Esercizi:**
  - **note tenute e respiro:** l'app suona una nota al centro della zona comoda (poi un po' sotto e un po' sopra) e la tieni più che puoi. Conta da quando arrivi entro ±50 cent a quando ne esci per più di 0,35 secondi (massimo 45). Misura anche l'oscillazione (deviazione standard in cent): fino a 8 «ferma come una roccia», 15 «bella ferma», 25 «un po' mossa», oltre «ballerina». Il record resta sul dispositivo e una bandierina lo segna. Niente giro a tempo;
  - **sirena:** un'ottava (o meno, se l'estensione è stretta) su e giù, a gradini di un semitono. Nel giro «ti aspetto» ogni passo vale entro ±60 cent per 0,15 secondi, quindi la curva avanza solo se la segui; a tempo ±100 cent. Le sirene non contano tra le note prese;
  - **scale e arpeggi:** pentatonica, triade e scala maggiore, come prima: a ogni giro salgono di un semitono dentro l'estensione comoda;
  - **intervalli e salti:** terza maggiore, terza minore, quinta e ottava (solo quelli che stanno nell'estensione), alternando su e giù. L'app suona solo la prima nota: la seconda la trovi tu (dopo 7 secondi te la suggerisce);
  - **ripeti la nota** resta disponibile nei programmi creati dall'utente, solo con il giro «ti aspetto».
- **Durata:** in un programma ogni esercizio continua per i suoi minuti, finendo il giro in corso. «Un esercizio solo» fa un giro di ciascun tipo. «Salta l'esercizio» passa al successivo.
- **Programmi:** breve (5 min: tenute, sirena, triade, scala, intervalli, 1 minuto ciascuno) e completo (10 min: tenute 2, sirena 2, pentatonica 2, triade 1, scala 1, intervalli 2).
- **Esito:** note prese su quelle chieste e la nota tenuta più lunga; si salvano gli ultimi 20 riscaldamenti e il record in `localStorage`, e si mostrano gli ultimi 5.
- **Cosa non fa:** non riconosce le vocali e non misura il fiato: sente solo l'altezza e se c'è voce.
- **Codice:** `src/lib/plettro/voce/guidato.ts` (puro, testato), il disegno in `src/components/plettro/voce/gradini.ts`, i giri in `voce/vista.ts`.

## Plettro: note della band e versioni delle canzoni (18/12/2026, scelte dell'utente)

- **Solo canzoni della band**, con l'accesso al canzoniere e la rete: note e versioni stanno solo sul database, non sul telefono. Senza rete lo dicono; senza la migrazione 0021 non compaiono.
- **Note della band:** sotto il testo, solo nel lettore (in modalità palco no). Ogni membro le legge e ne scrive (fino a 500 caratteri), con nome e data messi dal database. Ognuno modifica ed elimina le sue; l'admin della band elimina anche quelle degli altri. Una nota di un membro tolto dalla band resta, firmata «Un ex membro».
- **Versioni:** il database tiene le **ultime 5** versioni precedenti di ogni canzone (titolo, artista e tutto `dati`: testo, accordi, capotasto, BPM, parti…). Una versione nasce quando qualcuno cambia la canzone; le modifiche della stessa persona entro 10 minuti dall'ultimo salvataggio valgono come una sola (l'editor salva mentre scrivi). Un salvataggio che non cambia niente non crea versioni. Le impostazioni personali non sono nella canzone e non creano versioni.
- **Nel lettore:** «Versioni precedenti» elenca le versioni con data, autore e cosa è cambiato da quella versione ad adesso (titolo, righe di testo tolte e aggiunte, capotasto, trasporto, BPM, tempo, parti, melodia), e il testo da guardare.
- **Ripristino:** solo l'**admin della band** (`plettro_membri.admin`, oppure l'admin del pannello del sito). Rimettere una versione la scrive nella canzone e la versione di adesso finisce nello storico, quindi non si perde niente. Se sul telefono dell'admin ci sono modifiche della canzone non ancora inviate, il ripristino aspetta (altrimenti le sovrascriverebbero).
- **Codice:** `supabase/migrations/0021_plettro_commenti_versioni.sql` (tabelle, trigger delle versioni, funzione `plettro_ripristina`), verifica in `supabase/verifiche/plettro_commenti_versioni_rls.sql`; le differenze in `src/lib/plettro/songs/versioni.ts` (puro, testato), i pannelli in `src/components/plettro/canzoni/noteband.ts`.
