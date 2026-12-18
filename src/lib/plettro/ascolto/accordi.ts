// Listening mode (phase 3): follow a song by the chords being played.
// Spectrum → 12 pitch classes (chromagram) → compared with the shapes of the song's chords →
// a state machine that moves forward one chord at a time, never jumping ahead more than two.
import type { Canzone } from '../songs/canzone';
import { tipoPerDiagramma, type Simbolo } from '../songs/simboli';
import { tipoAccordo } from '../theory/chords';
import { mod, pc } from '../theory/notes';

export type Croma = number[];

export interface OpzioniCroma {
  /** Range of frequencies that counts: guitar and bass fundamentals and the first harmonics. */
  minHz?: number;
  maxHz?: number;
  /** Below this level (dBFS) of the loudest peak, it's silence. */
  sogliaDb?: number;
}

/**
 * Chromagram from an analyser's spectrum in dB (`getFloatFrequencyData`): the energy of the
 * peaks, each assigned to its nearest pitch class, normalised to length 1. Null when it's silence.
 */
export function cromagramma(db: Float32Array, sampleRate: number, fftSize: number, o: OpzioniCroma = {}): Croma | null {
  const { minHz = 70, maxHz = 2000, sogliaDb = -65 } = o;
  const hz = sampleRate / fftSize;
  const da = Math.max(2, Math.floor(minHz / hz));
  const a = Math.min(db.length - 2, Math.ceil(maxHz / hz));
  if (a <= da) return null;
  // Noise floor: the median level in the range. Peaks must stand 12 dB above it.
  const livelli = Array.from(db.subarray(da, a + 1)).filter(Number.isFinite).sort((x, y) => x - y);
  const fondo = livelli.length ? livelli[Math.floor(livelli.length / 2)] : -Infinity;
  let massimo = -Infinity;
  const v = new Array<number>(12).fill(0);
  for (let i = da; i <= a; i++) {
    const y = db[i];
    if (!(y > fondo + 12) || y < db[i - 1] || y < db[i + 1]) continue;
    massimo = Math.max(massimo, y);
    // Parabolic interpolation for the peak's true frequency.
    const p = 0.5 * (db[i - 1] - db[i + 1]) / (db[i - 1] - 2 * y + db[i + 1] || 1);
    const f = (i + Math.max(-0.5, Math.min(0.5, p))) * hz;
    const midi = 69 + 12 * Math.log2(f / 440);
    const vicino = Math.round(midi);
    // A peak a quarter tone off counts for nothing: it's noise or a badly tuned string.
    const peso = Math.max(0, 1 - 2 * Math.abs(midi - vicino) * 2);
    v[mod(vicino, 12)] += 10 ** (y / 20) * peso;
  }
  if (massimo < sogliaDb) return null;
  return normalizza(v);
}

function normalizza(v: number[]): number[] | null {
  const n = Math.hypot(...v);
  return n > 0 ? v.map((x) => x / n) : null;
}

/** Cosine similarity of two chromagrams (both of length 1): 1 = same notes, 0 = nothing in common. */
export function somiglianza(a: Croma, b: Croma): number {
  let s = 0;
  for (let i = 0; i < 12; i++) s += a[i] * b[i];
  return s;
}

/**
 * The chromagram a chord should produce, for a chord that sounds `trasporto` semitones away
 * from how it's written. Root and third weigh most; a guitar's harmonics add some fifth and third
 * above each note. The slash bass, if any, counts too.
 */
export function sagoma(s: Simbolo, trasporto = 0): Croma {
  const { id } = tipoPerDiagramma(s);
  const radice = mod(pc(s.radice) + trasporto, 12);
  const v = new Array<number>(12).fill(0);
  const aggiungi = (p: number, w: number) => {
    v[mod(p, 12)] += w;
    v[mod(p + 7, 12)] += w * 0.3;
    v[mod(p + 4, 12)] += w * 0.15;
  };
  for (const [grado, semitoni] of tipoAccordo(id).intervalli) {
    aggiungi(radice + semitoni, grado === 1 || grado === 3 ? 1 : grado === 5 ? 0.8 : 0.6);
  }
  if (s.basso) aggiungi(pc(s.basso) + trasporto, 0.5);
  return normalizza(v)!;
}

export interface Evento {
  /** Index of the lyric line (counting only lines with text or chords, as they're drawn). */
  riga: number;
  /** Key that tells chords apart: same key = same sound. */
  chiave: string;
  sagoma: Croma;
}

/**
 * The song as a sequence of chords to follow. A chord repeated right after itself is one event:
 * by ear you can't hear where the second one starts.
 */
export function eventi(c: Canzone, trasporto = 0): Evento[] {
  const out: Evento[] = [];
  let riga = -1;
  for (const r of c.righe) {
    if (r.tipo !== 'testo') continue;
    riga++;
    for (const p of r.pezzi) {
      if (!p.accordo) continue;
      const { id } = tipoPerDiagramma(p.accordo);
      const chiave = `${mod(pc(p.accordo.radice) + trasporto, 12)}${id}${p.accordo.basso ? `/${mod(pc(p.accordo.basso) + trasporto, 12)}` : ''}`;
      if (out.at(-1)?.chiave === chiave) continue;
      out.push({ riga, chiave, sagoma: sagoma(p.accordo, trasporto) });
    }
  }
  return out;
}

export interface OpzioniInseguitore {
  /** How similar the next chord must be to count (0–1). */
  soglia?: number;
  /** How much more similar than the current chord it must be. */
  margine?: number;
  /** How long it must last, in ms, before moving on (a strum is longer than a passing note). */
  durata?: number;
}

/**
 * Follows the song chord by chord. It only looks at the next two chords: if you play something
 * else (a solo, a mistake) it waits; it never jumps backwards on its own. `imposta` is the
 * manual correction, a tap on a line.
 */
export class Inseguitore {
  /** Index of the current event; −1 before the first chord. */
  pos = -1;
  private punteggi = new Map<number, number>();
  private candidato = -1;
  private dal = 0;
  private soglia: number;
  private margine: number;
  private durata: number;

  constructor(private ev: Evento[], o: OpzioniInseguitore = {}) {
    this.soglia = o.soglia ?? 0.72;
    this.margine = o.margine ?? 0.04;
    this.durata = o.durata ?? 350;
  }

  /** Line to show: the current chord's, or the first one before starting. */
  get riga(): number {
    return this.ev[Math.max(0, this.pos)]?.riga ?? 0;
  }

  get fine() {
    return this.pos >= this.ev.length - 1;
  }

  /** Manual correction: from now on we're at the first chord of line `riga` (or the line's closest before it). */
  imposta(riga: number) {
    let i = this.ev.findIndex((e) => e.riga >= riga);
    if (i < 0) i = this.ev.length - 1;
    else if (this.ev[i].riga > riga) i = Math.max(-1, i - 1);
    this.pos = i;
    this.punteggi.clear();
    this.candidato = -1;
  }

  /**
   * One frame of listening at time `ora` (ms). Returns the line of the new chord when the
   * position moves (it may be the same line), otherwise null. `croma` null means silence: nothing moves.
   */
  passo(croma: Croma | null, ora: number): number | null {
    if (!croma) { this.candidato = -1; return null; }
    const guarda = [this.pos, this.pos + 1, this.pos + 2].filter((i) => i >= 0 && i < this.ev.length);
    for (const i of guarda) {
      const s = somiglianza(croma, this.ev[i].sagoma);
      const prima = this.punteggi.get(i);
      // Light smoothing: one noisy frame doesn't decide anything.
      this.punteggi.set(i, prima === undefined ? s : prima * 0.6 + s * 0.4);
    }
    for (const k of [...this.punteggi.keys()]) if (!guarda.includes(k)) this.punteggi.delete(k);
    const qui = this.pos >= 0 ? this.punteggi.get(this.pos) ?? 0 : 0;
    const uno = this.punteggi.get(this.pos + 1) ?? 0;
    const due = this.punteggi.get(this.pos + 2) ?? 0;
    let scelta = -1;
    if (uno >= this.soglia && uno >= qui + this.margine && uno >= due - this.margine) scelta = this.pos + 1;
    // Two ahead only when it's clearly that one (a chord missed, or played too briefly).
    else if (due >= this.soglia + 0.05 && due >= qui + 2 * this.margine && due >= uno + 2 * this.margine) scelta = this.pos + 2;
    if (scelta < 0) { this.candidato = -1; return null; }
    if (scelta !== this.candidato) { this.candidato = scelta; this.dal = ora; return null; }
    const serve = scelta === this.pos + 2 ? this.durata * 1.5 : this.durata;
    if (ora - this.dal < serve) return null;
    this.pos = scelta;
    this.candidato = -1;
    for (const k of [...this.punteggi.keys()]) if (k < this.pos) this.punteggi.delete(k);
    return this.riga;
  }
}
