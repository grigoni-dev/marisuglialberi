// Metronome timing, pure: meters, accents, subdivisions, count-in.
// The audio side (lookahead scheduler on AudioContext.currentTime) lives in the UI and asks
// this planner for every click due in the next ~100 ms.

export type IdTempo = '2/4' | '3/4' | '4/4' | '5/4' | '6/8' | '7/8' | '12/8';

export interface Tempo {
  id: IdTempo;
  /** Pulses per bar: quarters in x/4, eighths in x/8 (the BPM counts these). */
  pulsazioni: number;
  /** Accent groups in pulses: 6/8 = 3+3, 7/8 = 2+2+3. */
  gruppi: readonly number[];
}

export const TEMPI: readonly Tempo[] = [
  { id: '2/4', pulsazioni: 2, gruppi: [1, 1] },
  { id: '3/4', pulsazioni: 3, gruppi: [1, 1, 1] },
  { id: '4/4', pulsazioni: 4, gruppi: [1, 1, 1, 1] },
  { id: '5/4', pulsazioni: 5, gruppi: [1, 1, 1, 1, 1] },
  { id: '6/8', pulsazioni: 6, gruppi: [3, 3] },
  { id: '7/8', pulsazioni: 7, gruppi: [2, 2, 3] },
  { id: '12/8', pulsazioni: 12, gruppi: [3, 3, 3, 3] },
];

export const tempo = (id: string | null | undefined): Tempo => TEMPI.find((t) => t.id === id) ?? TEMPI[2];

/** In x/8 the pulse is the eighth: only "none" or "16ths" make sense as subdivisions. */
export const inOttavi = (t: Tempo) => t.id.endsWith('/8');

/** Subdivision: clicks per pulse (1 none, 2 eighths, 3 triplets, 4 sixteenths). */
export type Suddivisione = 1 | 2 | 3 | 4;

export type Livello = 'forte' | 'medio' | 'debole' | 'sotto' | 'conto';

export interface Colpo {
  /** Seconds, on the same clock as `inizio`. */
  quando: number;
  livello: Livello;
  /** Bar from the start (count-in bars are negative), pulse in the bar, sub-click in the pulse. */
  battuta: number;
  pulsazione: number;
  sotto: number;
  /** Spoken number for the count-in ("uno", "due"…), 1-based; 0 otherwise. */
  numero: number;
}

export interface Impostazioni {
  bpm: number;
  tempo: IdTempo;
  accento: boolean;
  suddivisione: Suddivisione;
  /** Count-in bars before the first bar (0, 1 or 2). */
  conto: 0 | 1 | 2;
}

export const limitaBpm = (b: number) => Math.max(30, Math.min(250, Math.round(b) || 120));

/** Accent level of a pulse in a bar. */
export function livelloPulsazione(t: Tempo, p: number, accento: boolean): Livello {
  if (!accento) return 'debole';
  if (p === 0) return 'forte';
  // Simple meters (x/4): only the downbeat is accented.
  if (t.gruppi.every((g) => g === 1)) return 'debole';
  let k = 0;
  for (const g of t.gruppi) {
    if (p === k) return 'medio';
    k += g;
  }
  return 'debole';
}

/**
 * Click planner. `fino(t)` returns every click due before t and advances.
 * Changing `impostazioni` (BPM, accent, subdivision) takes effect from the next click;
 * changing the meter takes effect from the next bar.
 */
export class Pianificatore {
  private prossimo: number;
  private battuta: number;
  private pulsazione = 0;
  private sotto = 0;
  private tempoBattuta: Tempo;

  constructor(public impostazioni: Impostazioni, inizio: number) {
    this.prossimo = inizio;
    this.battuta = -impostazioni.conto;
    this.tempoBattuta = tempo(impostazioni.tempo);
  }

  /** Time of the downbeat of bar 0 (after the count-in), useful to start scrolling with it. */
  static inizioMusica(imp: Impostazioni, inizio: number): number {
    return inizio + imp.conto * tempo(imp.tempo).pulsazioni * (60 / limitaBpm(imp.bpm));
  }

  fino(t: number): Colpo[] {
    const out: Colpo[] = [];
    while (this.prossimo < t) {
      const imp = this.impostazioni;
      const T = this.tempoBattuta;
      const conto = this.battuta < 0;
      const sudd = conto ? 1 : inOttavi(T) ? (imp.suddivisione >= 2 ? 2 : 1) : imp.suddivisione;
      const livello: Livello = conto ? 'conto' : this.sotto > 0 ? 'sotto' : livelloPulsazione(T, this.pulsazione, imp.accento);
      // Count-in numbers: every pulse in x/4, every group start in x/8.
      let numero = 0;
      if (conto) {
        if (inOttavi(T)) {
          let k = 0;
          T.gruppi.forEach((g, i) => { if (k === this.pulsazione) numero = i + 1; k += g; });
        } else numero = this.pulsazione + 1;
      }
      out.push({ quando: this.prossimo, livello, battuta: this.battuta, pulsazione: this.pulsazione, sotto: this.sotto, numero });
      this.prossimo += 60 / limitaBpm(imp.bpm) / sudd;
      if (++this.sotto >= sudd) {
        this.sotto = 0;
        if (++this.pulsazione >= T.pulsazioni) {
          this.pulsazione = 0;
          this.battuta++;
          this.tempoBattuta = tempo(imp.tempo);
        }
      }
    }
    return out;
  }
}

const NUMERI = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];
export const numeroParlato = (n: number) => NUMERI[n] ?? String(n);
