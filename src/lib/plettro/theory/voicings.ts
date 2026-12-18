// Search for playable chord shapes on the neck (standard tuning by default).
import { toni, tipoAccordo, type IdAccordo } from './chords';
import { mod } from './notes';

export const ACCORDATURA_STANDARD = [40, 45, 50, 55, 59, 64] as const;

/** Fret per string from low to high; −1 = muted. */
export type Tasti = number[];

export interface Posizione {
  tasti: Tasti;
  punteggio: number;
  /** Lowest fret among played strings (0 when an open string is played). */
  posizione: number;
  /** Index of the bass (first played) string. */
  basso: number;
  barre: boolean;
}

/** "x32010" style code, for tests and debugging. */
export function codice(t: Tasti): string {
  return t.map((f) => (f < 0 ? 'x' : f > 9 ? `(${f})` : String(f))).join('');
}

export function etichettaPosizione(p: Posizione): string {
  return p.tasti.includes(0) ? 'posizione aperta' : `dal tasto ${p.posizione}`;
}

/** MIDI notes of a shape, low to high, muted strings left out. */
export function midiPosizione(t: Tasti, accordatura: readonly number[] = ACCORDATURA_STANDARD): number[] {
  return t.flatMap((f, i) => (f < 0 ? [] : [accordatura[i] + f]));
}

const cache = new Map<string, Posizione[]>();

/** Up to 6 shapes with the root in the bass, sorted by position. */
export function posizioni(pcRadice: number, id: IdAccordo, accordatura: readonly number[] = ACCORDATURA_STANDARD): Posizione[] {
  const chiave = `${pcRadice}|${id}|${accordatura.join()}`;
  const salvata = cache.get(chiave);
  if (salvata) return salvata;

  const T = toni(pcRadice, tipoAccordo(id).intervalli);
  const pcs = new Set(T.map((t) => t.pc));
  // In 4+ note chords the perfect fifth may be left out.
  const richieste = T.filter((t) => !(T.length >= 4 && t.grado === 5 && t.semitoni === 7)).map((t) => t.pc);
  const n = accordatura.length;
  const trovate = new Map<string, Posizione>();

  const valuta = (v: Tasti) => {
    const primo = v.findIndex((f) => f >= 0);
    if (primo < 0 || n - primo < 4) return;
    if (mod(accordatura[primo] + v[primo], 12) !== mod(pcRadice, 12)) return;
    const presenti = new Set(v.flatMap((f, i) => (f < 0 ? [] : [mod(accordatura[i] + f, 12)])));
    if (!richieste.every((p) => presenti.has(p))) return;
    const premuti = v.filter((f) => f > 0);
    const min = premuti.length ? Math.min(...premuti) : 0;
    const max = premuti.length ? Math.max(...premuti) : 0;
    if (max - min > 3) return;
    let dita = premuti.length;
    let barre = false;
    if (dita > 4) {
      const alMinimo = premuti.filter((f) => f === min).length;
      if (alMinimo < 2) return;
      dita = premuti.length - alMinimo + 1;
      if (dita > 4) return;
      barre = true;
      const inizio = v.indexOf(min);
      if (v.some((f, i) => i > inizio && f === 0)) return;
    }
    const aVuoto = v.filter((f) => f === 0).length;
    const punteggio = (max - min) + 0.12 * min + 0.9 * primo + (barre ? 1.2 : 0) + (dita === 4 ? 0.4 : 0) - 0.15 * aVuoto;
    const k = v.join();
    const prima = trovate.get(k);
    if (!prima || prima.punteggio > punteggio) {
      const suonati = v.filter((f) => f >= 0);
      trovate.set(k, { tasti: v, punteggio, posizione: Math.min(...suonati), basso: primo, barre });
    }
  };

  for (let b = 0; b <= 12; b++) {
    const candidati = accordatura.map((o) => {
      const c = [-1];
      for (let f = b; f <= b + 3; f++) if (pcs.has(mod(o + f, 12))) c.push(f);
      return c;
    });
    const cur: Tasti = [];
    const ricorri = (s: number) => {
      if (s === n) return valuta(cur.slice());
      for (const f of candidati[s]) {
        // Muted strings only on the low side, before the first played string.
        if (f === -1 && cur.slice(0, s).some((x) => x >= 0)) continue;
        cur[s] = f;
        ricorri(s + 1);
      }
    };
    ricorri(0);
  }

  const scelte: Posizione[] = [];
  for (const p of [...trovate.values()].sort((a, b) => a.punteggio - b.punteggio)) {
    if (scelte.some((q) => q.basso === p.basso && Math.abs(q.posizione - p.posizione) <= 1)) continue;
    scelte.push(p);
    if (scelte.length >= 6) break;
  }
  scelte.sort((a, b) => a.posizione - b.posizione || a.punteggio - b.punteggio);
  cache.set(chiave, scelte);
  return scelte;
}

/** The shape with the best (lowest) score, used by "Suona". */
export function migliore(p: readonly Posizione[]): Posizione | undefined {
  return p.reduce<Posizione | undefined>((a, b) => (!a || b.punteggio < a.punteggio ? b : a), undefined);
}
