// 8-bit music and sound effects for the games, made live with the Web Audio API: no audio files.
// Three voices like an old console: a pulse lead, a triangle bass and a noise drum kit.
// The tunes are original. The player's on/off choice is remembered on this device.

type Tema = 'tequila' | 'ritardo' | 'caddy';
export type Effetto =
  | 'presa' | 'tequila' | 'colpo' | 'livello' | 'vita' | 'fine'
  | 'salto' | 'plettro' | 'braulio' | 'caffe' | 'festa' | 'puzzetta';

const CHIAVE = 'msa-audio';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rumore: AudioBuffer | null = null;
const onde: Record<string, PeriodicWave> = {};
let acceso = leggiPreferenza();
const ascoltatori = new Set<(acceso: boolean) => void>();

function leggiPreferenza() {
  try { return localStorage.getItem(CHIAVE) !== 'no'; } catch { return true; }
}

/** Created on the first tap that starts a game (browsers only allow sound after a gesture). */
function contesto() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = acceso ? 0.16 : 0;
  master.connect(ctx.destination);
  rumore = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = rumore.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** A pulse wave with the given duty cycle: 12.5% and 25% are the classic thin console sounds. */
function impulso(c: AudioContext, duty: number) {
  const k = String(duty);
  if (onde[k]) return onde[k];
  const n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let i = 1; i < n; i++) re[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
  return (onde[k] = c.createPeriodicWave(re, im));
}

function hz(nota: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(nota);
  if (!m) return 0;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]!;
  const midi = 12 * (Number(m[3]) + 1) + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

// ---------------------------------------------------------------- voices
function tono(t: number, f: number, durata: number, o: { onda?: OscillatorType | number; vol?: number; finoA?: number; dest?: AudioNode } = {}) {
  const c = ctx!, osc = c.createOscillator(), g = c.createGain();
  if (typeof o.onda === 'number') osc.setPeriodicWave(impulso(c, o.onda));
  else osc.type = o.onda ?? 'square';
  osc.frequency.setValueAtTime(f, t);
  if (o.finoA) osc.frequency.exponentialRampToValueAtTime(o.finoA, t + durata);
  const v = o.vol ?? 0.3;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.004);
  g.gain.setValueAtTime(v * 0.75, t + Math.max(0.01, durata * 0.6));
  g.gain.linearRampToValueAtTime(0, t + durata);
  osc.connect(g).connect(o.dest ?? master!);
  osc.start(t); osc.stop(t + durata + 0.02);
}

function colpoRumore(t: number, durata: number, o: { filtro: BiquadFilterType; freq: number; vol: number }) {
  const c = ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = rumore;
  f.type = o.filtro; f.frequency.value = o.freq;
  g.gain.setValueAtTime(o.vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + durata);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 0.5); src.stop(t + durata + 0.02);
}

function cassa(t: number) { tono(t, 150, 0.12, { onda: 'sine', finoA: 40, vol: 0.7 }); }
function rullante(t: number) { colpoRumore(t, 0.12, { filtro: 'bandpass', freq: 1800, vol: 0.35 }); }
function charleston(t: number) { colpoRumore(t, 0.03, { filtro: 'highpass', freq: 7000, vol: 0.18 }); }

// ---------------------------------------------------------------- tunes
// One token per eighth note: a note (C5, F#4), "-" holds the previous one, "." is silence.
// Bars are separated by "|" just for reading. Drums: k kick, s snare, h hat, x kick + hat.
type Brano = { bpm: number; duty: number; lead: string; basso: string; batteria: string };

const BRANI: Record<Tema, Brano> = {
  // A party on stage: bright C major, bouncy bass.
  tequila: {
    bpm: 150, duty: 0.25,
    lead: 'G4 C5 E5 G5 - E5 C5 E5 | F5 - A5 F5 C5 - A4 C5 | D5 G5 B5 G5 F5 - D5 B4 | C5 E5 G5 C6 - - . . |'
      + ' A4 C5 E5 A5 - G5 E5 C5 | F5 E5 F5 A5 - F5 C5 A4 | G4 B4 D5 G5 F5 D5 B4 D5 | C5 - G4 - C5 . . . |',
    basso: 'C3 . G2 . C3 . G2 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . | C3 . G2 . C3 C3 G2 . |'
      + ' A2 . E3 . A2 . E3 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . B2 . | C3 . G2 . C3 . . . |',
    batteria: 'xhshxhsh',
  },
  // Late again: a running A minor arpeggio, faster and more urgent.
  ritardo: {
    bpm: 168, duty: 0.125,
    lead: 'A4 A4 C5 A4 E5 A4 C5 E5 | F4 F4 A4 F4 C5 F4 A4 C5 | G4 G4 B4 G4 D5 G4 B4 D5 | E5 - G#4 - B4 - E5 D5 |'
      + ' A5 - E5 - C5 - A4 C5 | C5 D5 E5 F5 E5 D5 C5 A4 | B4 C5 D5 G5 - D5 B4 G4 | E5 D5 C5 B4 G#4 B4 E5 . |',
    basso: 'A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | E2 E3 E2 E3 E2 E3 E2 E3 |'
      + ' A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | E2 E3 E2 E3 E2 . E2 . |',
    batteria: 'khshkhsh',
  },
  // On the road in the green Caddy: an easy D major cruise.
  caddy: {
    bpm: 132, duty: 0.25,
    lead: 'D5 - F#5 A5 - F#5 D5 - | B4 - D5 G5 - D5 B4 - | C#5 - E5 A5 - G5 F#5 E5 | F#5 - D5 - A4 - . . |'
      + ' B4 D5 F#5 B5 - A5 F#5 D5 | G5 F#5 E5 D5 B4 - D5 - | E5 - A5 - G5 F#5 E5 C#5 | D5 - - - A4 . D5 . |',
    basso: 'D3 . A2 . D3 . A2 . | G2 . D3 . G2 . D3 . | A2 . E3 . A2 . E3 . | D3 . A2 . D3 . A2 . |'
      + ' B2 . F#3 . B2 . F#3 . | G2 . D3 . G2 . D3 . | A2 . E3 . A2 . C#3 . | D3 . A2 . D3 . . . |',
    batteria: 'xhhsxhhs',
  },
};

type Passo = { f: number; passi: number } | null;
function leggi(riga: string): Passo[] {
  const t = riga.split(/\s+/).filter((x) => x && x !== '|');
  return t.map((tok, i) => {
    if (tok === '-' || tok === '.') return null;
    let n = 1;
    while (t[i + n] === '-') n++;
    return { f: hz(tok), passi: n };
  });
}

let brano: { b: Brano; lead: Passo[]; basso: Passo[] } | null = null;
let passo = 0, prossimo = 0, ritmo = 1, timer = 0;

function programma() {
  if (!ctx || !brano) return;
  while (prossimo < ctx.currentTime + 0.15) {
    const d = 60 / (brano.b.bpm * ritmo) / 2;
    const l = brano.lead[passo % brano.lead.length], b = brano.basso[passo % brano.basso.length];
    if (l) tono(prossimo, l.f, l.passi * d * 0.92, { onda: brano.b.duty, vol: 0.22 });
    if (b) tono(prossimo, b.f, b.passi * d * 0.85, { onda: 'triangle', vol: 0.5 });
    const colpo = brano.b.batteria[passo % brano.b.batteria.length];
    if (colpo === 'k' || colpo === 'x') cassa(prossimo);
    if (colpo === 's') rullante(prossimo);
    if (colpo === 'h' || colpo === 'x') charleston(prossimo);
    prossimo += d;
    passo++;
  }
}

// ---------------------------------------------------------------- public API
/** Starts a game's tune. Call it from the tap or click that starts the game. */
export function suonaTema(tema: Tema) {
  const c = contesto();
  if (!c) return;
  c.resume().catch(() => {});
  const b = BRANI[tema];
  brano = { b, lead: leggi(b.lead), basso: leggi(b.basso) };
  passo = 0; ritmo = 1; prossimo = c.currentTime + 0.08;
  clearInterval(timer);
  timer = window.setInterval(programma, 30);
  programma();
}

/** Speeds the tune up with the game (1 = normal). */
export function ritmoTema(r: number) {
  ritmo = Math.min(Math.max(r, 1), 1.5);
}

export function fermaTema() {
  clearInterval(timer);
  brano = null;
}

/** Pause: everything freezes, notes included, and picks up where it was. */
export function sospendiAudio() { ctx?.suspend().catch(() => {}); }
export function riprendiAudio() { ctx?.resume().catch(() => {}); }

export function audioAcceso() { return acceso; }
export function impostaAudio(si: boolean) {
  acceso = si;
  try { localStorage.setItem(CHIAVE, si ? 'si' : 'no'); } catch { /* private mode */ }
  if (master && ctx) master.gain.setTargetAtTime(si ? 0.16 : 0, ctx.currentTime, 0.02);
  ascoltatori.forEach((f) => f(si));
}
export function quandoCambiaAudio(f: (acceso: boolean) => void) { ascoltatori.add(f); }

export function effetto(nome: Effetto) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  const seq = (note: string[], d: number, o: { onda?: OscillatorType | number; vol?: number } = {}) =>
    note.forEach((n, i) => tono(t + i * d, hz(n), d * 0.95, { onda: 0.5, vol: 0.25, ...o }));
  switch (nome) {
    case 'presa': seq(['E6', 'B6'], 0.045); break;
    case 'tequila': seq(['C6', 'E6', 'G6', 'C7'], 0.04); break;
    case 'colpo':
      colpoRumore(t, 0.22, { filtro: 'lowpass', freq: 1600, vol: 0.5 });
      tono(t, 320, 0.22, { onda: 'square', finoA: 70, vol: 0.25 });
      break;
    case 'livello': seq(['C6', 'G5', 'C6', 'E6', 'G6'], 0.06, { onda: 0.25 }); break;
    case 'vita': seq(['G5', 'C6', 'E6', 'G6', 'E6', 'C7'], 0.06, { onda: 0.25 }); break;
    case 'fine': seq(['G5', 'E5', 'C5', 'G4', 'C4'], 0.16, { onda: 0.25, vol: 0.3 }); break;
    case 'salto': tono(t, 280, 0.14, { onda: 0.5, finoA: 760, vol: 0.2 }); break;
    case 'plettro': tono(t, hz('B5'), 0.06, { onda: 0.5, vol: 0.22 }); tono(t + 0.06, hz('E6'), 0.18, { onda: 0.5, vol: 0.22 }); break;
    case 'braulio': seq(['G3', 'D3', 'G3'], 0.07, { onda: 'triangle', vol: 0.6 }); break;
    case 'caffe': seq(['A6'], 0.05); break;
    case 'puzzetta': // a low, wobbly raspberry
      tono(t, 110, 0.55, { onda: 0.125, finoA: 55, vol: 0.4 });
      tono(t, 116, 0.5, { onda: 0.5, finoA: 50, vol: 0.25 });
      colpoRumore(t, 0.5, { filtro: 'lowpass', freq: 400, vol: 0.3 });
      break;
    case 'festa': seq(['C6', 'C6', 'C6', 'G6', 'G6', 'E6', 'G6', 'C7'], 0.09, { onda: 0.25, vol: 0.3 }); break;
  }
}
