// Spelled notes: letter + accidental, so that F minor is F Ab C and not F G# C.
// Pure module, no DOM.

export type Notazione = 'it' | 'en';

/** A spelled note: letter 0–6 (C..B) and accidental −2..+2. */
export interface Nota {
  lettera: number;
  alterazione: number;
}

/** An interval from the root: scale degree (1–9) and semitones. */
export type Intervallo = readonly [grado: number, semitoni: number];

const LETTERA_PC = [0, 2, 4, 5, 7, 9, 11];
const NOMI_IT = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const NOMI_EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEGNI: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '♯♯' };

/** Semitones of each degree in the major scale (the reference for labels and qualities). */
const RIF_MAGGIORE: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12, 9: 14 };

export const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Pitch class 0–11 of a spelled note. */
export function pc(n: Nota): number {
  return mod(LETTERA_PC[n.lettera] + n.alterazione, 12);
}

export function nomeNota(n: Nota, notazione: Notazione = 'it'): string {
  return (notazione === 'it' ? NOMI_IT : NOMI_EN)[n.lettera] + SEGNI[n.alterazione];
}

export function stessaNota(a: Nota, b: Nota): boolean {
  return a.lettera === b.lettera && a.alterazione === b.alterazione;
}

// Spelling of a chosen root on the 12 pitch classes.
const RADICE_MAGGIORE: Nota[] = [
  [0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0],
].map(([lettera, alterazione]) => ({ lettera, alterazione }));
const RADICE_MINORE: Nota[] = [
  [0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [6, -1], [6, 0],
].map(([lettera, alterazione]) => ({ lettera, alterazione }));

/** Spelling of a root pitch class; `minore` = the chord or scale has a minor third. */
export function radice(pcRadice: number, minore = false): Nota {
  return { ...(minore ? RADICE_MINORE : RADICE_MAGGIORE)[mod(pcRadice, 12)] };
}

/** True when the intervals contain a minor third (decides the root spelling). */
export function haTerzaMinore(intervalli: readonly Intervallo[]): boolean {
  return intervalli.some(([g, s]) => g === 3 && s === 3);
}

/** The note `semitoni` above the root, spelled on the given degree. */
export function notaDaRadice(r: Nota, grado: number, semitoni: number): Nota {
  const lettera = mod(r.lettera + grado - 1, 7);
  const voluto = mod(pc(r) + semitoni, 12);
  let alterazione = mod(voluto - LETTERA_PC[lettera], 12);
  if (alterazione > 6) alterazione -= 12;
  return { lettera, alterazione: Math.max(-2, Math.min(2, alterazione)) };
}

export function noteDaRadice(r: Nota, intervalli: readonly Intervallo[]): Nota[] {
  return intervalli.map(([g, s]) => notaDaRadice(r, g, s));
}

/** Degree label: R, ♭3, 3, 4, ♭5, 5, ♯5, 6, ♭♭7, ♭7, 7, 9… */
export function etichettaGrado([grado, semitoni]: Intervallo): string {
  if (grado === 1 && semitoni === 0) return 'R';
  const diff = semitoni - RIF_MAGGIORE[grado];
  return (SEGNI[diff] ?? '') + grado;
}

export type Famiglia = 'radice' | 'terza' | 'quinta' | 'settima' | 'estensione';

/** Colour family of a degree: root, thirds, fifths, sevenths, extensions (2, 4, 6, 9). */
export function famiglia(grado: number): Famiglia {
  if (grado === 1) return 'radice';
  if (grado === 3) return 'terza';
  if (grado === 5) return 'quinta';
  if (grado === 7) return 'settima';
  return 'estensione';
}

/** CSS colour of a degree family; the variables live in the Plettro stylesheet. */
export function coloreGrado(grado: number): string {
  return `var(--g-${famiglia(grado)})`;
}

const ORDINALI: Record<number, string> = {
  2: 'seconda', 3: 'terza', 4: 'quarta', 5: 'quinta', 6: 'sesta', 7: 'settima', 8: 'ottava', 9: 'nona',
};
const GIUSTI = new Set([1, 4, 5, 8]);

/** Italian interval name: "terza maggiore", "quinta giusta", "settima diminuita"… */
export function nomeIntervallo([grado, semitoni]: Intervallo): string {
  if (grado === 1) return semitoni === 0 ? 'fondamentale' : semitoni > 0 ? 'unisono aumentato' : 'unisono diminuito';
  const diff = semitoni - RIF_MAGGIORE[grado];
  let qualita: string;
  if (GIUSTI.has(grado)) {
    qualita = diff === 0 ? 'giusta' : diff < 0 ? 'diminuita' : 'aumentata';
  } else {
    qualita = diff === 0 ? 'maggiore' : diff === -1 ? 'minore' : diff < -1 ? 'diminuita' : 'aumentata';
  }
  return `${ORDINALI[grado]} ${qualita}`;
}

/** Octave of a MIDI note (scientific: 60 = C4). */
export function ottava(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** Name of a MIDI note with the flat-leaning spelling used for tunings (Eb, Ab, Db, Gb, Bb). */
export function nomeMidi(midi: number, notazione: Notazione = 'it'): string {
  return nomeNota(radice(mod(midi, 12)), notazione);
}

/** Frequency of a MIDI note for a given A4 reference. */
export function frequenzaMidi(midi: number, la = 440): number {
  return la * Math.pow(2, (midi - 69) / 12);
}

/** Fractional MIDI number for a frequency. */
export function midiDaFrequenza(f: number, la = 440): number {
  return 69 + 12 * Math.log2(f / la);
}
