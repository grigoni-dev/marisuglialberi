// Second-voice generator: diatonic third above, third or sixth below, or a "smart" second voice
// that lands on chord tones on strong beats. Pure module, no DOM.

import { mod } from './notes';

export interface NotaMelodia {
  midi: number;
  /** Start and length in beats. */
  inizio: number;
  durata: number;
}

/** A chord from a beat onwards: its pitch classes, root first. */
export interface AccordoTempo {
  inizio: number;
  pcs: readonly number[];
}

export type TipoVoce = 'terza-sopra' | 'terza-sotto' | 'sesta-sotto' | 'intelligente';

export interface OpzioniArmonia {
  tonica: number;
  minore: boolean;
  tipo: TipoVoce;
  accordi?: readonly AccordoTempo[];
  battiti?: number;
  /** Keep the voice inside this range (MIDI), moving it by octaves. */
  estensione?: { basso: number; alto: number };
}

const MAGGIORE = [0, 2, 4, 5, 7, 9, 11];
const MINORE = [0, 2, 3, 5, 7, 8, 10];

/** Pitch classes of the key's scale. */
export function scalaTonalita(tonica: number, minore: boolean): number[] {
  return (minore ? MINORE : MAGGIORE).map((s) => mod(tonica + s, 12));
}

/**
 * The note `passi` scale degrees away from `midi` (diatonic: +2 is a third, −5 a sixth below).
 * A note outside the scale moves from the scale note just below it, keeping its alteration.
 */
export function gradoDiatonico(midi: number, passi: number, tonica: number, minore: boolean): number {
  const sc = scalaTonalita(tonica, minore);
  let base = midi;
  let alterazione = 0;
  while (!sc.includes(mod(base, 12))) { base--; alterazione++; }
  // All the scale notes from MIDI 0 to 127, then step along them.
  const note: number[] = [];
  for (let m = 0; m <= 127; m++) if (sc.includes(mod(m, 12))) note.push(m);
  const j = note.indexOf(base) + passi;
  const arrivo = note[Math.max(0, Math.min(note.length - 1, j))];
  return arrivo + alterazione;
}

/** Strong beats: the downbeat, plus beat 3 in 4/4. */
export function tempoForte(inizio: number, battiti = 4): boolean {
  if (!Number.isInteger(inizio)) return false;
  const p = mod(inizio, battiti);
  return p === 0 || (battiti === 4 && p === 2);
}

function accordoA(accordi: readonly AccordoTempo[] | undefined, t: number): AccordoTempo | null {
  if (!accordi?.length) return null;
  let a: AccordoTempo | null = null;
  for (const x of accordi) if (x.inizio <= t + 1e-9) a = x;
  return a;
}

/** The chord tone nearest to `vicino`, strictly on one side of the melody note. */
function notaAccordo(pcs: readonly number[], melodia: number, sopra: boolean, vicino: number): number | null {
  let best: number | null = null;
  for (let m = melodia - 12; m <= melodia + 12; m++) {
    if (!pcs.includes(mod(m, 12))) continue;
    if (sopra ? m <= melodia : m >= melodia) continue;
    if (Math.abs(m - melodia) > 9) continue; // stay close: at most a sixth
    if (best === null || Math.abs(m - vicino) < Math.abs(best - vicino) || (Math.abs(m - vicino) === Math.abs(best - vicino) && Math.abs(m - melodia) < Math.abs(best - melodia))) best = m;
  }
  return best;
}

/** The harmony line for a melody. Same rhythm as the melody. */
export function armonizza(melodia: readonly NotaMelodia[], o: OpzioniArmonia): NotaMelodia[] {
  const sopra = o.tipo === 'terza-sopra' || o.tipo === 'intelligente';
  const passi = o.tipo === 'sesta-sotto' ? -5 : o.tipo === 'terza-sotto' ? -2 : 2;
  const out: NotaMelodia[] = [];
  let prima: number | null = null;
  for (const n of melodia) {
    let h = gradoDiatonico(n.midi, passi, o.tonica, o.minore);
    // Smart voice: on strong beats move to the nearest chord tone.
    const acc = accordoA(o.accordi, n.inizio);
    if (o.tipo === 'intelligente' && acc && tempoForte(n.inizio, o.battiti ?? 4) && !acc.pcs.includes(mod(h, 12))) {
      h = notaAccordo(acc.pcs, n.midi, sopra, h) ?? h;
    }
    // No leaps beyond a fifth from the previous harmony note, when another choice keeps the side.
    if (prima !== null && Math.abs(h - prima) > 7) {
      const alternativa = h + (h > prima ? -12 : 12);
      if ((sopra ? alternativa > n.midi : alternativa < n.midi) && Math.abs(alternativa - prima) < Math.abs(h - prima)) h = alternativa;
    }
    // Never unison, never crossing the melody.
    if (sopra && h <= n.midi) h += 12;
    if (!sopra && h >= n.midi) h -= 12;
    if (o.estensione) {
      while (h > o.estensione.alto && h - 12 >= o.estensione.basso) h -= 12;
      while (h < o.estensione.basso && h + 12 <= o.estensione.alto) h += 12;
    }
    out.push({ midi: h, inizio: n.inizio, durata: n.durata });
    prima = h;
  }
  return out;
}

/** Shift a whole line by octaves so it sits inside a range as well as possible. */
export function inEstensione(linea: readonly NotaMelodia[], basso: number, alto: number): NotaMelodia[] {
  if (!linea.length) return [];
  const min = Math.min(...linea.map((n) => n.midi));
  const max = Math.max(...linea.map((n) => n.midi));
  let migliore = 0;
  let costo = Infinity;
  // Smallest shift first, so ties keep the line closer to where it was.
  for (const k of [0, -1, 1, -2, 2, -3, 3]) {
    const fuori = Math.max(0, basso - (min + 12 * k)) + Math.max(0, max + 12 * k - alto);
    const c = fuori * 10 + Math.abs((min + max) / 2 + 12 * k - (basso + alto) / 2);
    if (c < costo) { costo = c; migliore = k; }
  }
  return linea.map((n) => ({ ...n, midi: n.midi + 12 * migliore }));
}
