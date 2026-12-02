// "In Caddy fino in Toscana": the band drives the green Caddy to the Pachamama Festival.
// Top-down road at a low resolution, scaled up crisp. Steer left and right (drag, buttons, arrows).
// Braulio = big points but it raises the alcohol level; the police only stops you when it's high.
// 4 tyres, no spare. Lost tyres come back at the Autogrill (once on the way there, once on the
// way back) and from a girl on the verge who sometimes shows up: she pumps one up if you drive
// past her in the outer lane on her side. From Bologna on, Coraz farts: a green cloud wraps the
// Caddy and hides the road right around it for a few seconds.
import { staScrivendo } from './tasti';
import * as P from './pixel';
import { effetto } from './audio';

export const LARGO = 128;
export const ALTO = 208;
const STRADA_X = 18, STRADA_W = 92;   // the road, between two grass verges
const PX_KM = 50;                      // pixels of road per "km"
const ARRIVO_KM = 355;                 // Oderzo → Pachamama Festival, Capannoli (A13, A1, FI-PI-LI)
const SOGLIA = 50;                     // alcohol level above which the police stops you
const Y_AUTO = ALTO - 62;              // the Caddy's top edge on screen
export const GOMME = 4;                // no spare tyre
const PUZZA_DURATA = 3.5;              // seconds of green cloud
const CASA_KM = ARRIVO_KM * 2;         // the way back is as long as the way there: then home, game over
const AUTOGRILL_KM = [240, ARRIVO_KM * 2 - 240]; // the Autogrill bridge, in the Apennines both ways
const P_RAGAZZA_ANDATA = 0.4, P_RAGAZZA_RITORNO = 0.7; // chance she shows up in each stage

type Tipo = 'buca' | 'camion' | 'polizia' | 'cono' | 'pecora' | 'braulio' | 'caffe';
type Cosa = { tipo: Tipo; x: number; y: number; s: P.Sprite; avanti: number; vx: number; controllata?: boolean; presa?: boolean };
type Marachella = 'occhi' | 'solletico' | 'quanto';

type Tappa = { da: number; nome: string; avviso: string; ritorno: string; tipi: readonly string[]; nebbia?: boolean; cipressi?: boolean };

/** The real route, Oderzo → Capannoli (355 km): A27/A4 to Padova, A13 to Bologna, A1 over the
 *  Apennines, then the FI-PI-LI past Empoli. `ritorno` is the announcement on the way back. */
const TAPPE: readonly Tappa[] = [
  { da: 0, nome: 'Si parte da Oderzo!', ritorno: "Quasi a casa: l'ultimo tratto, tieni duro!", avviso: 'Evita buche e camion. Il Braulio vale tanto, ma alza il tasso.', tipi: ['buca', 'buca', 'camion', 'braulio', 'braulio', 'caffe'] },
  { da: 75, nome: 'Padova', ritorno: 'Padova: ancora più veloce!', avviso: 'Cantieri e polizia: ferma solo chi ha il tasso alto!', tipi: ['buca', 'camion', 'polizia', 'cono', 'cono', 'braulio', 'braulio', 'caffe'] },
  { da: 150, nome: 'Ferrara', ritorno: 'Ferrara, nebbia e sonno: ancora più veloce!', avviso: 'Nebbia in pianura! E dietro Celi e Giova si annoiano…', tipi: ['buca', 'buca', 'camion', 'polizia', 'braulio', 'braulio', 'caffe'], nebbia: true },
  { da: 195, nome: 'Bologna', ritorno: 'Bologna: ancora più veloce! Occhio alla polizia.', avviso: 'Più traffico, più polizia.', tipi: ['buca', 'camion', 'camion', 'polizia', 'polizia', 'braulio', 'braulio', 'caffe', 'cono'] },
  { da: 205, nome: "L'Appennino", ritorno: "L'Appennino: ancora più veloce!", avviso: 'Si sale: camion lenti in ogni corsia!', tipi: ['buca', 'camion', 'camion', 'camion', 'polizia', 'braulio', 'braulio', 'caffe', 'cono'] },
  { da: 285, nome: 'Firenze', ritorno: 'Firenze: ancora più veloce!', avviso: 'Si prende la FI-PI-LI: buche ovunque!', tipi: ['buca', 'buca', 'buca', 'camion', 'polizia', 'braulio', 'braulio', 'caffe'] },
  { da: 315, nome: 'La Toscana', ritorno: 'Di notte, più veloce. E le pecore sono ancora in giro!', avviso: 'Empoli, cipressi e pecore in strada!', tipi: ['buca', 'pecora', 'pecora', 'camion', 'polizia', 'braulio', 'braulio', 'caffe'], cipressi: true },
];
/** The way back: the same stages in reverse (km from the festival), at night and faster each time. */
const RITORNO = TAPPE.map((tp, i) => ({ da: ARRIVO_KM - (TAPPE[i + 1]?.da ?? ARRIVO_KM), nome: i === 0 ? 'Quasi a casa' : tp.nome, avviso: tp.ritorno, come: i })).reverse();
const DA_FERRARA = 2, DA_BOLOGNA = 3;  // the kids' pranks start in the fog; Coraz's farts at Bologna

export type Annuncio = { n: number; titolo: string; testo: string };
export type Stato = {
  punti: number; km: number; gomme: number; tasso: number; braulii: number;
  ritorno: boolean; finita: boolean; motivo?: 'gomme' | 'polizia' | 'casa'; tappa: string; annuncio: Annuncio;
};

export function creaCaddy(tela: HTMLCanvasElement, avvisa: (s: Stato) => void) {
  const ctx = tela.getContext('2d')!;
  tela.width = LARGO; tela.height = ALTO;
  ctx.imageSmoothingEnabled = false;

  const spr: Record<Tipo, P.Sprite> = {
    buca: P.sprite(P.BUCA), camion: P.sprite(P.CAMION), polizia: P.sprite(P.POLIZIA), cono: P.sprite(P.CONO),
    pecora: P.sprite(P.PECORA), braulio: P.sprite(P.BRAULIO), caffe: P.sprite(P.CAFFE),
  };
  const pecoraSx = P.specchio(spr.pecora);
  const auto = P.sprite(P.CADDY), cipresso = P.sprite(P.CIPRESSO), yoga = P.sprite(P.YOGA);
  const band = [P.sprite(P.CELI), P.sprite(P.GIOVA), P.sprite(P.CORAZ)];
  const ragazzaDx = P.sprite(P.RAGAZZA), ragazzaSx = P.specchio(ragazzaDx);

  const stato: Stato = { punti: 0, km: 0, gomme: GOMME, tasso: 0, braulii: 0, ritorno: false, finita: false, tappa: TAPPE[0].nome, annuncio: { n: 0, titolo: '', testo: '' } };
  let x = LARGO / 2, obiettivo = x, tasti = 0;
  let distanza = 0, tempo = 0, velocita = 70, scorri = 0;
  let cose: Cosa[] = [];
  let prossimo = 60;
  let tappa = -1, rt = 0;               // stage index on the way there; stage index on the way back
  let ponte: number | null = null, prossimoPonte = 0; // the Autogrill bridge: its y on screen; which one is next
  let arrivo = 0;                       // seconds left of the stop at the festival (no driving)
  let fase: 'yoga' | 'concerto' | 'sonno' | null = null;
  let marachella: Marachella | null = null, durata = 0, prossimaMarachella = 14;
  let puzza = 0, prossimaPuzza = 8;      // Coraz's farts: seconds left, seconds to the next one
  let lampo = 0, sirena = 0, fumetto = '', fumettoT = 0;
  let ultimo = 0, rif = 0, fermo = false;
  // The girl with the pump: once per stage (half the time on the way back), at a random km.
  let ragazza: { y: number; lato: -1 | 1; vista: boolean } | null = null;
  let kmRagazza = 0;
  // Dev only (stripped from the build): ?immortale to test the whole trip.
  const immortale = import.meta.env.DEV && new URLSearchParams(location.search).has('immortale');
  // Dev only: ?da=420 starts at that km (past 355 = already on the way back), to test later stages.
  const da = import.meta.env.DEV ? Math.min(Number(new URLSearchParams(location.search).get('da')) || 0, CASA_KM - 1) : 0;
  if (da > 0) {
    distanza = da * PX_KM;
    if (da >= ARRIVO_KM) { stato.ritorno = true; rt = -1; tappa = TAPPE.length - 1; }
    prossimoPonte = AUTOGRILL_KM.filter((k) => k < da).length;
  }

  const annuncia = (titolo: string, testo: string) => { stato.annuncio = { n: stato.annuncio.n + 1, titolo, testo }; };
  const dici = (t: string, s = 1.2) => { fumetto = t; fumettoT = s; };
  /** One tyre back, up to 5. True if there was one to give back. */
  const gomma = () => {
    if (stato.gomme >= GOMME) return false;
    stato.gomme++;
    effetto('vita');
    return true;
  };
  /** Somewhere in the next stretch of road (from..to km from here). */
  const prossimaRagazza = (da: number, a: number) => { kmRagazza = stato.km + da + Math.random() * (a - da); };

  // ---- controls: drag on the road, on-screen buttons or arrows / A-D
  const versoX = (clientX: number) => { const r = tela.getBoundingClientRect(); obiettivo = ((clientX - r.left) / r.width) * LARGO; };
  const giu = (e: PointerEvent) => { tela.setPointerCapture(e.pointerId); versoX(e.clientX); };
  const muovi = (e: PointerEvent) => { if (e.buttons || e.pointerType !== 'mouse') versoX(e.clientX); };
  const tastoGiu = (e: KeyboardEvent) => {
    if (staScrivendo(e)) return;
    if (['ArrowLeft', 'a', 'A'].includes(e.key)) { tasti = -1; e.preventDefault(); }
    if (['ArrowRight', 'd', 'D'].includes(e.key)) { tasti = 1; e.preventDefault(); }
  };
  const tastoSu = (e: KeyboardEvent) => {
    if (staScrivendo(e)) return;
    if (['ArrowLeft', 'a', 'A', 'ArrowRight', 'd', 'D'].includes(e.key)) tasti = 0;
  };
  tela.addEventListener('pointerdown', giu);
  tela.addEventListener('pointermove', muovi);
  window.addEventListener('keydown', tastoGiu);
  window.addEventListener('keyup', tastoSu);

  // the way back: same things as the matching stage on the way there, plus more traffic and police
  const tipiOra = (): readonly string[] => (stato.ritorno ? [...TAPPE[RITORNO[Math.max(0, rt)].come].tipi, 'camion', 'polizia'] : TAPPE[Math.max(0, tappa)].tipi);
  const comeTappa = () => (stato.ritorno ? RITORNO[Math.max(0, rt)].come : tappa);
  const nebbia = () => comeTappa() >= 0 && !!TAPPE[comeTappa()].nebbia;

  function nasce() {
    const tipi = tipiOra();
    const tipo = tipi[Math.floor(Math.random() * tipi.length)] as Tipo;
    const s = spr[tipo];
    const corsia = Math.floor(Math.random() * 3);
    const cx = STRADA_X + STRADA_W / 6 + corsia * (STRADA_W / 3);
    const c: Cosa = { tipo, s, x: cx - s.w / 2, y: -s.h, avanti: 0, vx: 0 };
    if (tipo === 'camion') c.avanti = 0.45;            // drives forward, slower than us
    if (tipo === 'polizia') { c.avanti = 0.3; sirena = 2; }
    if (tipo === 'pecora') { const dx = Math.random() < 0.5 ? 1 : -1; c.vx = dx * 22; c.x = dx > 0 ? STRADA_X - 6 : STRADA_X + STRADA_W - s.w + 6; }
    if (tipo === 'cono') {                               // roadworks: three cones down one lane
      for (let k = 1; k < 3; k++) cose.push({ ...c, y: -s.h - k * 14 });
    }
    cose.push(c);
    // keep things apart: more room for the big ones
    prossimo = 34 + Math.random() * 46 + (tipo === 'camion' || tipo === 'polizia' ? 30 : 0) - Math.min(stato.km / 30, 14);
  }

  // The stop at the festival: yoga with Matti and Iaia (tyres and energy back), the gig, a sleep.
  const YOGA_S = 3.5, CONCERTO_S = 4.5, SONNO_S = 3;
  function arriva() {
    arrivo = YOGA_S + CONCERTO_S + SONNO_S;
    fase = 'yoga';
    cose = [];
    ragazza = null; kmRagazza = 0; ponte = null;
    fumettoT = 0; marachella = null; puzza = 0;
    x = obiettivo = LARGO / 2;
    stato.gomme = GOMME; stato.tasso = 0;
    effetto('vita');
    stato.tappa = 'Pachamama Festival';
    annuncia('Yoga con Matti e Iaia', 'Si recuperano le energie: gomme nuove e tasso a zero!');
  }

  function passo(dt: number) {
    tempo += dt;
    if (arrivo > 0) {
      arrivo -= dt;
      if (fase === 'yoga' && arrivo <= CONCERTO_S + SONNO_S) {
        fase = 'concerto';
        stato.punti += 200;
        effetto('festa');
        annuncia('Si suona!', 'Mari sugli alberi sul palco del Pachamama: +200 punti!');
      }
      if (fase === 'concerto' && arrivo <= SONNO_S) {
        fase = 'sonno';
        annuncia('Si dorme', 'Qualche ora di sonno nel Caddy… zzz');
      }
      if (arrivo <= 0) {
        fase = null;
        stato.ritorno = true; rt = 0; stato.tappa = RITORNO[0].nome; prossimaMarachella = 10;
        annuncia(RITORNO[0].nome, RITORNO[0].avviso);
        if (Math.random() < P_RAGAZZA_RITORNO) prossimaRagazza(8, RITORNO[1].da - 14);
      }
      return;
    }

    // speed: grows on the way there, more on the way back
    velocita = stato.ritorno ? Math.min(120 + rt * 16 + (stato.km - ARRIVO_KM) * 0.05, 210) : 70 + stato.km * 0.17;
    const dy = velocita * dt;
    distanza += dy;
    scorri = (scorri + dy) % 24;
    stato.km = Math.floor(distanza / PX_KM);

    // stages and announcements
    if (!stato.ritorno) {
      const t = TAPPE.findLastIndex((tp) => stato.km >= tp.da);
      if (t !== tappa) {
        tappa = t; stato.tappa = TAPPE[t].nome; annuncia(TAPPE[t].nome, TAPPE[t].avviso);
        const fine = TAPPE[t + 1]?.da ?? ARRIVO_KM;
        if (Math.random() < P_RAGAZZA_ANDATA) prossimaRagazza(8, fine - TAPPE[t].da - 14);
      }
      if (stato.km >= ARRIVO_KM) { arriva(); return; }
    } else {
      const r = RITORNO.findLastIndex((tp) => stato.km - ARRIVO_KM >= tp.da);
      if (r !== rt) {
        rt = r; stato.tappa = RITORNO[r].nome; annuncia(RITORNO[r].nome, RITORNO[r].avviso);
        const fine = RITORNO[r + 1]?.da ?? ARRIVO_KM;
        if (Math.random() < P_RAGAZZA_RITORNO) prossimaRagazza(8, fine - RITORNO[r].da - 14);
      }
      // home: the trip is over
      if (stato.km >= CASA_KM) {
        stato.punti += 200; stato.finita = true; stato.motivo = 'casa';
        return;
      }
    }

    // the Autogrill bridge across the motorway: drive under it for a new tyre
    if (ponte === null && prossimoPonte < AUTOGRILL_KM.length && stato.km >= AUTOGRILL_KM[prossimoPonte]) {
      ponte = -30; prossimoPonte++;
      annuncia('Autogrill!', 'Sosta sotto il ponte: gomma nuova!');
    }
    if (ponte !== null) {
      const prima = ponte;
      ponte += dy;
      if (prima < Y_AUTO && ponte >= Y_AUTO) {
        if (gomma()) dici('GOMMA NUOVA!', 1.6);
        else { stato.punti += 10; dici('PANINO!'); effetto('presa'); }
      }
      if (ponte > ALTO) ponte = null;
    }

    // alcohol: goes down slowly by itself
    stato.tasso = Math.max(0, stato.tasso - 3 * dt);

    // the kids in the back (from Ferrara on)
    if (stato.ritorno || tappa >= DA_FERRARA) {
      if (marachella) { durata -= dt; if (durata <= 0) marachella = null; }
      else if ((prossimaMarachella -= dt) <= 0) {
        const tutte: Marachella[] = ['occhi', 'solletico', 'quanto'];
        marachella = tutte[Math.floor(Math.random() * 3)];
        durata = marachella === 'solletico' ? 2.5 : 2;
        prossimaMarachella = Math.max(14 - (stato.ritorno ? 4 + rt : tappa * 1.5), 6) + Math.random() * 6;
        if (marachella === 'occhi') annuncia('Marachella!', 'Giova copre gli occhi a Chambers!');
        if (marachella === 'solletico') annuncia('Marachella!', 'Celi fa il solletico a Coraz: sbandata!');
        if (marachella === 'quanto') annuncia('«Quanto manca?!»', 'Chambers si gira a sgridarli: comandi al contrario!');
      }
    }

    // Coraz's farts (from Bologna on), never together with the covered eyes
    if (stato.ritorno || tappa >= DA_BOLOGNA) {
      if (puzza > 0) puzza = Math.max(0, puzza - dt);
      else if ((prossimaPuzza -= dt) <= 0) {
        if (marachella === 'occhi') prossimaPuzza = 2;
        else {
          puzza = PUZZA_DURATA;
          prossimaPuzza = (stato.ritorno ? 12 : 18) + Math.random() * 10;
          annuncia('Puzzetta!', 'Coraz ha mangiato pesante: nuvola verde nel Caddy!');
          effetto('puzzetta');
        }
      }
    }

    // steering (inverted while Chambers turns round; drunk wobble above the limit; tickle drift)
    const inverti = marachella === 'quanto' ? -1 : 1;
    const sterzo = 115;
    let dx = tasti !== 0 ? tasti * sterzo * dt : Math.sign(obiettivo - x) * Math.min(Math.abs(obiettivo - x), sterzo * dt);
    dx *= inverti;
    if (stato.tasso > 30) dx += Math.sin(tempo * 5) * (stato.tasso - 30) * 0.9 * dt;
    if (marachella === 'solletico') dx += Math.sin(tempo * 7) * 70 * dt;
    const minX = STRADA_X + auto.w / 2 - 2, maxX = STRADA_X + STRADA_W - auto.w / 2 + 2;
    x = Math.max(minX, Math.min(maxX, x + dx));
    if (tasti !== 0) obiettivo = x;

    // traffic and things on the road
    prossimo -= dy;
    if (prossimo <= 0) nasce();

    // the girl on the verge: drive past her in the outer lane on her side and she pumps a tyre up
    if (kmRagazza > 0 && stato.km >= kmRagazza) { kmRagazza = 0; ragazza = { y: -ragazzaDx.h, lato: Math.random() < 0.5 ? -1 : 1, vista: false }; }
    if (ragazza) {
      ragazza.y += dy;
      if (!ragazza.vista && ragazza.y + ragazzaDx.h / 2 >= Y_AUTO + auto.h / 2) {
        ragazza.vista = true;
        const vicino = ragazza.lato < 0 ? x < STRADA_X + STRADA_W / 3 : x > STRADA_X + (2 * STRADA_W) / 3;
        if (vicino) {
          if (gomma()) dici('+1 GOMMA!', 1.6);
          else { stato.punti += 10; dici('CIAO!'); effetto('presa'); }
        }
      }
      if (ragazza.y > ALTO) ragazza = null;
    }
    const a = { x1: x - auto.w / 2 + 3, x2: x + auto.w / 2 - 3, y1: Y_AUTO + 2, y2: Y_AUTO + auto.h - 2 };
    for (const c of cose) {
      c.y += dy * (1 - c.avanti);
      c.x += c.vx * dt;
      if (c.presa) continue;
      const tocca = a.x2 > c.x + 1 && a.x1 < c.x + c.s.w - 1 && a.y2 > c.y + 1 && a.y1 < c.y + c.s.h - 1;
      // the police checks you as it goes past, close or not
      if (c.tipo === 'polizia' && !c.controllata && c.y + c.s.h / 2 >= Y_AUTO + auto.h / 2) {
        c.controllata = true;
        if (stato.tasso >= SOGLIA && !immortale) { stato.finita = true; stato.motivo = 'polizia'; return; }
        dici('BUONA SERA!');
      }
      if (!tocca) continue;
      c.presa = true;
      if (c.tipo === 'braulio') { stato.punti += 15; stato.braulii++; stato.tasso = Math.min(100, stato.tasso + 28); dici('GLU GLU'); effetto('braulio'); }
      else if (c.tipo === 'caffe') { stato.punti += 2; stato.tasso = Math.max(0, stato.tasso - 45); dici('CAFFÈ!'); effetto('caffe'); }
      else { if (!immortale) stato.gomme--; lampo = 0.35; dici(c.tipo === 'buca' ? 'BUCA!' : c.tipo === 'pecora' ? 'BEEE!' : 'BANG!'); effetto('colpo'); }
    }
    cose = cose.filter((c) => c.y < ALTO + 10 && c.x > -30 && c.x < LARGO + 30 && !(c.presa && (c.tipo === 'braulio' || c.tipo === 'caffe')));
    sirena = Math.max(0, sirena - dt); lampo = Math.max(0, lampo - dt); fumettoT = Math.max(0, fumettoT - dt);

    if (stato.gomme <= 0) { stato.gomme = 0; stato.finita = true; stato.motivo = 'gomme'; }
  }

  // ---------------------------------------------------------------- drawing
  function disegna() {
    const T = P.TAVOLOZZA;
    const notte = stato.ritorno;
    const toscana = comeTappa() >= 0 && !!TAPPE[comeTappa()].cipressi;
    // verges and road
    ctx.fillStyle = notte ? '#2c3a22' : T.f; ctx.fillRect(0, 0, LARGO, ALTO);
    ctx.fillStyle = notte ? '#222d1a' : T.F;
    for (let i = -1; i < 10; i++) {
      const y = Math.round(i * 24 + scorri);
      ctx.fillRect(4, y, 3, 2); ctx.fillRect(LARGO - 9, y + 12, 3, 2);
    }
    if (toscana || arrivo > 0) for (let i = -1; i < 5; i++) {
      const y = Math.round(i * 48 + scorri * 2) % (ALTO + 48) - 12;
      ctx.drawImage(cipresso.tela, 5, y); ctx.drawImage(cipresso.tela, LARGO - 11, y + 24);
    }
    ctx.fillStyle = notte ? '#2a2826' : T.A; ctx.fillRect(STRADA_X, 0, STRADA_W, ALTO);
    ctx.fillStyle = notte ? '#bdb6aa' : T.c;
    ctx.fillRect(STRADA_X + 1, 0, 1, ALTO); ctx.fillRect(STRADA_X + STRADA_W - 2, 0, 1, ALTO);
    for (let l = 1; l < 3; l++) for (let i = -1; i < 10; i++) ctx.fillRect(Math.round(STRADA_X + (l * STRADA_W) / 3), Math.round(i * 24 + scorri), 1, 12);

    if (arrivo > 0) disegnaFesta();

    if (ragazza) {
      // on the verge, facing the road, with a blinking tyre over her head
      const s = ragazza.lato < 0 ? ragazzaDx : ragazzaSx;
      const rx = ragazza.lato < 0 ? 2 : LARGO - s.w - 2, ry = Math.round(ragazza.y);
      ctx.drawImage(s.tela, rx, ry);
      if (Math.floor(tempo * 4) % 2) {
        const gx = rx + Math.round(s.w / 2) - 3, gy = ry - 8;
        ctx.fillStyle = T.k; ctx.fillRect(gx + 1, gy, 4, 6); ctx.fillRect(gx, gy + 1, 6, 4);
        ctx.fillStyle = T.e; ctx.fillRect(gx + 2, gy + 2, 2, 2);
      }
    }

    for (const c of cose) {
      if (c.presa && c.tipo !== 'buca') continue;
      const s = c.tipo === 'pecora' && c.vx < 0 ? pecoraSx : c.s;
      ctx.drawImage(s.tela, Math.round(c.x), Math.round(c.y));
      if (c.tipo === 'polizia') {                         // flashing lights
        ctx.fillStyle = Math.floor(tempo * 8) % 2 ? T.u : T.r;
        ctx.fillRect(Math.round(c.x + 4), Math.round(c.y + 9), 10, 2);
      }
    }

    if (puzza > 0) nube();

    // the Caddy (with headlights at night)
    const ax = Math.round(x - auto.w / 2);
    ctx.drawImage(auto.tela, ax, Y_AUTO);

    // the Autogrill bridge over the road (drawn over the car: you drive under it)
    if (ponte !== null) {
      const py = Math.round(ponte);
      ctx.fillStyle = T.e; ctx.fillRect(5, py, 6, 26); ctx.fillRect(LARGO - 11, py, 6, 26);
      ctx.fillStyle = T.k; ctx.fillRect(0, py + 3, LARGO, 20);
      ctx.fillStyle = T.C; ctx.fillRect(0, py + 4, LARGO, 18);
      ctx.fillStyle = T.g;
      for (let wx = 4; wx < LARGO; wx += 8) if (wx < LARGO / 2 - 34 || wx > LARGO / 2 + 28) ctx.fillRect(wx, py + 8, 5, 6);
      ctx.fillStyle = T.r; ctx.fillRect(LARGO / 2 - 32, py + 6, 64, 14);
      ctx.fillStyle = T.w; ctx.font = 'bold 8px "Schibsted Grotesk Variable", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('AUTOGRILL', LARGO / 2, py + 16); ctx.textAlign = 'start';
    }

    // fog in the Apennines: the top of the road fades out
    if (nebbia()) for (let y = 0; y < 110; y += 2) { ctx.fillStyle = `rgba(232,224,209,${0.9 - y / 125})`; ctx.fillRect(0, y, LARGO, 2); }
    if (notte) {
      ctx.fillStyle = 'rgba(10,14,30,0.28)'; ctx.fillRect(0, 0, LARGO, ALTO);
      // headlights: a warm cone fading forward, drawn over the night
      for (let r = 0; r < 44; r++) {
        ctx.fillStyle = `rgba(255,236,170,${0.32 - r * 0.0068})`;
        ctx.fillRect(ax + 3 - Math.round(r * 0.3), Y_AUTO - 1 - r, auto.w - 6 + Math.round(r * 0.6), 1);
      }
    }
    // Giova covers Chambers' eyes: only a slit of road stays visible
    if (marachella === 'occhi') { ctx.fillStyle = 'rgba(17,17,17,0.93)'; ctx.fillRect(0, 0, LARGO, Y_AUTO - 18); }

    if (sirena > 0 && Math.floor(tempo * 6) % 2) { ctx.fillStyle = 'rgba(59,111,181,0.18)'; ctx.fillRect(0, 0, LARGO, ALTO); }
    if (lampo > 0) { ctx.fillStyle = `rgba(200,32,42,${lampo})`; ctx.fillRect(0, 0, LARGO, ALTO); }
    if (fase === 'sonno') {
      // lights out, a moon and Zs rising from the Caddy
      ctx.fillStyle = 'rgba(10,14,30,0.72)'; ctx.fillRect(0, 0, LARGO, ALTO);
      // a crescent: the moon disc minus a smaller one, clipped out
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, LARGO, ALTO); ctx.arc(96, 23, 7, 0, Math.PI * 2); ctx.clip('evenodd');
      ctx.fillStyle = T.c; ctx.beginPath(); ctx.arc(100, 26, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = T.c; ctx.font = 'bold 8px "Schibsted Grotesk Variable", sans-serif';
      for (let k = 0; k < 3; k++) {
        const t = (tempo * 0.8 + k / 3) % 1;
        ctx.globalAlpha = 1 - t;
        ctx.fillText('Z', Math.round(x + 4 + t * 10 + k * 3), Math.round(Y_AUTO - 4 - t * 30));
      }
      ctx.globalAlpha = 1;
    }

    if (marachella === 'solletico') nuvoletta('AHAHAH!', x, Y_AUTO - 2);
    else if (marachella === 'quanto') nuvoletta('QUANTO MANCA?', x, Y_AUTO - 2);
    else if (marachella === 'occhi') nuvoletta('CUCÙ!', x, Y_AUTO - 2);
    else if (puzza > PUZZA_DURATA - 1.2) nuvoletta('PROOOT!', x, Y_AUTO - 2);
    else if (fumettoT > 0) nuvoletta(fumetto, x, Y_AUTO - 2);
  }

  // Coraz's green cloud: puffs around the Caddy that swell, wobble and fade. It hides
  // whatever is on the road right around the car; the car itself is drawn on top.
  function nube() {
    const cx = x, cy = Y_AUTO + auto.h / 2;
    const f = Math.min(1, (PUZZA_DURATA - puzza) / 0.4, puzza / 0.7);
    const sbuffi = (r0: number, raggio: number, n: number, giro: number) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + tempo * giro;
        const r = raggio * f * (0.85 + 0.15 * Math.sin(tempo * 3 + i * 1.7));
        const px = cx + Math.cos(a) * r0 * f, py = cy + Math.sin(a) * r0 * 1.25 * f;
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, Math.PI * 2);
      }
    };
    ctx.globalAlpha = 0.9 * f;
    ctx.fillStyle = '#6f8f2a'; sbuffi(20, 14, 9, 0.6); ctx.arc(cx, cy, 22 * f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9dbb45'; sbuffi(16, 7, 7, -0.9); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // The festival: a banner across the road and people doing yoga on their mats.
  function disegnaFesta() {
    const T = P.TAVOLOZZA;
    if (fase === 'concerto') {
      // the stage across the road, the trio jumping, notes in the air
      const py = 58;
      ctx.fillStyle = T.k; ctx.fillRect(STRADA_X + 4, py, STRADA_W - 8, 44);
      ctx.fillStyle = T.R; ctx.fillRect(STRADA_X + 4, py + 40, STRADA_W - 8, 4);
      ctx.fillStyle = T.l; ctx.fillRect(STRADA_X + 10, py + 2, 4, 3); ctx.fillRect(STRADA_X + STRADA_W - 14, py + 2, 4, 3);
      band.forEach((b, i) => {
        const bx = Math.round(STRADA_X + 12 + i * 26), salto = Math.floor(tempo * 6 + i) % 2;
        ctx.drawImage(b.tela, bx, py + 38 - b.h - salto);
      });
      ctx.fillStyle = T.c;
      for (let n = 0; n < 4; n++) {
        const nx = STRADA_X + 14 + n * 20, ny = py - 4 - ((tempo * 14 + n * 9) % 22);
        ctx.fillRect(nx, ny, 3, 2); ctx.fillRect(nx + 2, ny - 6, 1, 6); ctx.fillRect(nx + 3, ny - 6, 2, 1);
      }
    }
    ctx.fillStyle = T.k; ctx.fillRect(STRADA_X, 30, 2, 40); ctx.fillRect(STRADA_X + STRADA_W - 2, 30, 2, 40);
    ctx.fillStyle = T.t; ctx.fillRect(STRADA_X, 30, STRADA_W, 14);
    ctx.fillStyle = T.c; ctx.font = 'bold 8px "Schibsted Grotesk Variable", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PACHAMAMA', LARGO / 2, 40); ctx.textAlign = 'start';
    const su = Math.floor(tempo * 2) % 2;
    // below the announcement, around the parked Caddy
    const posti = [[STRADA_X + 4, 118], [STRADA_X + STRADA_W - 18, 118], [STRADA_X + 4, 136], [STRADA_X + STRADA_W - 18, 136]];
    if (fase === 'yoga') posti.forEach(([px, py], i) => ctx.drawImage(yoga.tela, px, py - (i % 2 === su ? 1 : 0)));
  }

  function nuvoletta(testo: string, cx: number, y: number) {
    ctx.font = 'bold 8px "Schibsted Grotesk Variable", sans-serif';
    const w = Math.ceil(ctx.measureText(testo).width) + 6;
    const bx = Math.round(Math.max(1, Math.min(LARGO - w - 1, cx - w / 2)));
    ctx.fillStyle = P.TAVOLOZZA.k; ctx.fillRect(bx, y - 11, w, 11);
    ctx.fillStyle = P.TAVOLOZZA.c; ctx.fillText(testo, bx + 3, y - 3);
  }

  function ciclo(t: number) {
    const dt = Math.min((t - (ultimo || t)) / 1000, 0.05);
    ultimo = t;
    passo(dt);
    disegna();
    avvisa({ ...stato, punti: stato.punti + stato.km });
    if (!stato.finita && !fermo) rif = requestAnimationFrame(ciclo);
  }

  return {
    avvia() { ultimo = 0; rif = requestAnimationFrame(ciclo); },
    pausa() { fermo = true; cancelAnimationFrame(rif); tasti = 0; },
    riprendi() { if (!fermo || stato.finita) return; fermo = false; ultimo = 0; rif = requestAnimationFrame(ciclo); },
    ferma() {
      cancelAnimationFrame(rif);
      tela.removeEventListener('pointerdown', giu);
      tela.removeEventListener('pointermove', muovi);
      window.removeEventListener('keydown', tastoGiu);
      window.removeEventListener('keyup', tastoSu);
    },
    disegnaFermo: disegna,
  };
}

export const KM_ARRIVO = ARRIVO_KM;
export const KM_CASA = CASA_KM;
export const TASSO_SOGLIA = SOGLIA;
