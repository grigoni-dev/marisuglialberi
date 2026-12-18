// YIN pitch detection and the small helpers the tuner needs. Pure, no DOM.

export interface OpzioniYin {
  minHz: number;
  maxHz: number;
  soglia?: number;
  sogliaRms?: number;
}

/** Fundamental frequency in Hz, or 0 when the signal is too quiet or has no clear pitch. */
export function yin(x: Float32Array, sampleRate: number, { minHz, maxHz, soglia = 0.15, sogliaRms = 0.008 }: OpzioniYin): number {
  const n = x.length;
  let energia = 0;
  for (let i = 0; i < n; i++) energia += x[i] * x[i];
  if (Math.sqrt(energia / n) < sogliaRms) return 0;

  const tMax = Math.min(Math.ceil(sampleRate / minHz), n >> 1);
  const tMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const W = n - tMax - 1;

  // Difference function.
  const d = new Float32Array(tMax + 2);
  for (let t = 1; t <= tMax + 1; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const v = x[i] - x[i + t];
      s += v * v;
    }
    d[t] = s;
  }
  // Cumulative mean normalized difference.
  const cm = new Float32Array(tMax + 2);
  cm[0] = 1;
  let somma = 0;
  for (let t = 1; t <= tMax + 1; t++) {
    somma += d[t];
    cm[t] = somma ? (d[t] * t) / somma : 1;
  }
  // First dip under the threshold, then down to its local minimum.
  let T = -1;
  for (let t = tMin; t <= tMax; t++) {
    if (cm[t] < soglia) {
      while (t + 1 <= tMax && cm[t + 1] < cm[t]) t++;
      T = t;
      break;
    }
  }
  // Fallback: the global minimum, if it is clear enough.
  if (T < 0) {
    let b = tMin;
    for (let t = tMin; t <= tMax; t++) if (cm[t] < cm[b]) b = t;
    if (cm[b] > 0.3) return 0;
    T = b;
  }
  // Parabolic interpolation around the minimum.
  const a = cm[T - 1], b = cm[T], c = cm[T + 1];
  const den = a - 2 * b + c;
  const sposta = den ? (a - c) / (2 * den) : 0;
  return sampleRate / (T + sposta);
}

/** Median of the last estimates, to steady the needle. */
export class Mediana {
  private valori: number[] = [];
  constructor(private quanti = 5) {}
  aggiungi(v: number): number {
    this.valori.push(v);
    if (this.valori.length > this.quanti) this.valori.shift();
    const s = [...this.valori].sort((a, b) => a - b);
    return s[s.length >> 1];
  }
  azzera() {
    this.valori = [];
  }
  get vuota() {
    return this.valori.length === 0;
  }
}

/** Index of the string whose note is closest to a (fractional) MIDI pitch. */
export function cordaPiuVicina(midi: number, corde: readonly number[]): number {
  let migliore = 0;
  corde.forEach((m, i) => {
    if (Math.abs(m - midi) < Math.abs(corde[migliore] - midi)) migliore = i;
  });
  return migliore;
}

export type Consiglio = 'lontano' | 'ok' | 'bassa' | 'alta';

/** Advice for a deviation in cents: in tune within ±4, "check the string" beyond 300. */
export function consiglio(cent: number): Consiglio {
  if (Math.abs(cent) > 300) return 'lontano';
  if (Math.abs(cent) <= 4) return 'ok';
  return cent < 0 ? 'bassa' : 'alta';
}
