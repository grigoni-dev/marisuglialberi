// Chord symbols as written in songs: "Am7", "F#m7b5", "Sol/Si", "Lam", "Do#dim".
// Parsing (English and Italian names), display, transposition with key-aware spelling, simplification.
import type { IdAccordo } from '../theory/chords';
import { mod, nomeNota, pc, type Nota, type Notazione } from '../theory/notes';

export interface Simbolo {
  radice: Nota;
  /** Everything after the root and before the slash, as written ("m7", "maj7", "sus4"…). */
  suffisso: string;
  basso: Nota | null;
}

const LETTERE_EN = 'CDEFGAB';
const NOMI_IT = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const ALTERAZIONE: Record<string, number> = { '#': 1, '♯': 1, b: -1, '♭': -1 };

// Root: Italian names first (so "Do" is not read as D + "o"), then English letters.
const RADICE = '(Do|Re|Mi|Fa|Sol|La|Si|DO|RE|MI|FA|SOL|LA|SI|[A-G])([#♯b♭]?)';
// Suffix: chord qualities, extensions, alterations and parentheses.
const SUFFISSO = '((?:maj|min|dim|aug|sus|add|omit|no|m|M|Δ|°|ø|o|\\+|-|[#♯b♭](?=\\d)|\\d|\\(|\\)|,)*)';
const RE_SIMBOLO = new RegExp(`^${RADICE}${SUFFISSO}(?:/${RADICE})?$`);

function leggiRadice(nome: string, alt: string): Nota {
  const n = nome.length === 1 ? LETTERE_EN.indexOf(nome) : NOMI_IT.findIndex((x) => x.toLowerCase() === nome.toLowerCase());
  return { lettera: n, alterazione: ALTERAZIONE[alt] ?? 0 };
}

/** Parse one chord symbol, or null when the token is not a chord. */
export function leggiSimbolo(token: string): Simbolo | null {
  const m = RE_SIMBOLO.exec(token.trim());
  if (!m) return null;
  const [, r, ra, suffisso, b, ba] = m;
  if (!parentesiBilanciate(suffisso)) return null;
  return { radice: leggiRadice(r, ra), suffisso, basso: b ? leggiRadice(b, ba ?? '') : null };
}

function parentesiBilanciate(s: string) {
  let n = 0;
  for (const c of s) {
    if (c === '(') n++;
    else if (c === ')' && --n < 0) return false;
  }
  return n === 0;
}

/** Display a chord in the chosen notation; alterations in the suffix use ♭ and ♯. */
export function scriviSimbolo(s: Simbolo, notazione: Notazione = 'it'): string {
  const suffisso = s.suffisso.replace(/b(?=\d)/g, '♭').replace(/#(?=\d)/g, '♯');
  return nomeNota(s.radice, notazione) + suffisso + (s.basso ? `/${nomeNota(s.basso, notazione)}` : '');
}

/** ChordPro form, in English with ASCII alterations (portable to other apps). */
export function simboloChordPro(s: Simbolo): string {
  const n = (x: Nota) => LETTERE_EN[x.lettera] + (x.alterazione > 0 ? '#'.repeat(x.alterazione) : 'b'.repeat(-x.alterazione));
  return n(s.radice) + s.suffisso.replace(/♭/g, 'b').replace(/♯/g, '#') + (s.basso ? `/${n(s.basso)}` : '');
}

/* ---------- Keys and spelling ---------- */

export interface Tonalita {
  pc: number;
  minore: boolean;
}

const DIESIS: Nota[] = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]].map(([lettera, alterazione]) => ({ lettera, alterazione }));
const BEMOLLI: Nota[] = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]].map(([lettera, alterazione]) => ({ lettera, alterazione }));
// C major / A minor: the usual borrowed chords (Eb, Ab, Bb) and secondary dominants (C#, F#).
const MISTA: Nota[] = [[0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]].map(([lettera, alterazione]) => ({ lettera, alterazione }));

/** Spelling table for a key: sharp keys (G D A E B F#), flat keys (F Bb Eb Ab Db), C/Am mixed. */
function tabella(t: Tonalita): Nota[] {
  const maggiore = mod(t.pc + (t.minore ? 3 : 0), 12);
  if (maggiore === 0) return MISTA;
  return [7, 2, 9, 4, 11, 6].includes(maggiore) ? DIESIS : BEMOLLI;
}

export function scriviNotaInTonalita(p: number, t: Tonalita): Nota {
  return { ...tabella(t)[mod(p, 12)] };
}

/** Key from a key name ("Am", "Sol", "F#m") or null. */
export function leggiTonalita(testo: string | null | undefined): Tonalita | null {
  if (!testo) return null;
  const s = leggiSimbolo(testo.trim());
  if (!s) return null;
  return { pc: pc(s.radice), minore: famiglia(s.suffisso) === 'minore' };
}

/** Name of a key, spelled as its own signature wants (Bbm, not A#m). */
export function nomeTonalita(t: Tonalita, notazione: Notazione = 'it'): string {
  return nomeNota(scriviNotaInTonalita(t.pc, t), notazione) + (t.minore ? 'm' : '');
}

export function trasponiTonalita(t: Tonalita, semitoni: number): Tonalita {
  return { pc: mod(t.pc + semitoni, 12), minore: t.minore };
}

/** Transpose a chord; the new root and bass are spelled for the target key. */
export function trasponiSimbolo(s: Simbolo, semitoni: number, arrivo: Tonalita): Simbolo {
  if (mod(semitoni, 12) === 0) return s;
  return {
    radice: scriviNotaInTonalita(pc(s.radice) + semitoni, arrivo),
    suffisso: s.suffisso,
    basso: s.basso ? scriviNotaInTonalita(pc(s.basso) + semitoni, arrivo) : null,
  };
}

/* ---------- Families, diagrams, simplification ---------- */

type Famiglia = 'maggiore' | 'minore' | 'dominante' | 'diminuito' | 'semidiminuito' | 'aumentato' | 'sospeso';

const norma = (s: string) => s.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/[(),]/g, '');

function famiglia(suffisso: string): Famiglia {
  const s = norma(suffisso);
  if (/^(ø|m7b5|min7b5|-7b5)/.test(s)) return 'semidiminuito';
  if (/^(dim|°|o(?!m))/.test(s)) return 'diminuito';
  if (/^(aug|\+)/.test(s) || /^#5$/.test(s)) return 'aumentato';
  if (/^(m(?!aj)|min|-)/.test(s)) return 'minore';
  if (/sus/.test(s)) return 'sospeso';
  if (/^(maj|M|Δ)/.test(s) || /^7M/.test(s)) return 'maggiore';
  if (/^(7|9|11|13)/.test(s)) return 'dominante';
  return 'maggiore';
}

const MAPPA: Record<string, IdAccordo> = {
  '': 'maj', M: 'maj', maj: 'maj',
  m: 'min', min: 'min', '-': 'min',
  dim: 'dim', '°': 'dim', o: 'dim',
  aug: 'aug', '+': 'aug', '#5': 'aug', '+5': 'aug',
  sus2: 'sus2', sus4: 'sus4', sus: 'sus4',
  '7': '7',
  maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '7M': 'maj7', ma7: 'maj7',
  m7: 'm7', min7: 'm7', '-7': 'm7',
  m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', '-7b5': 'm7b5', min7b5: 'm7b5',
  dim7: 'dim7', '°7': 'dim7', o7: 'dim7',
  '6': '6', add6: '6', m6: 'm6', min6: 'm6', '-6': 'm6',
  add9: 'add9', add2: 'add9', '2': 'add9',
  '9': '9',
};

/** The explorer's chord type for a suffix, or null when it has no exact match. */
export function tipoDaSuffisso(suffisso: string): IdAccordo | null {
  return MAPPA[norma(suffisso)] ?? null;
}

export type LivelloSemplifica = 0 | 1 | 2;

/**
 * Simplify a chord. Level 1: maj7, 6, add9 → major; m7, m6 → minor; 7, 9, 11, 13 → 7; sus → major.
 * Level 2: also 7 → major, half-diminished and dim7 → dim. Both drop the slash bass.
 */
export function semplifica(s: Simbolo, livello: LivelloSemplifica): Simbolo {
  if (livello === 0) return s;
  const f = famiglia(s.suffisso);
  let suffisso: string;
  switch (f) {
    case 'minore': suffisso = 'm'; break;
    case 'dominante': suffisso = livello === 1 ? '7' : ''; break;
    case 'diminuito': suffisso = livello === 1 ? (norma(s.suffisso).includes('7') ? 'dim7' : 'dim') : 'dim'; break;
    case 'semidiminuito': suffisso = livello === 1 ? 'm7b5' : 'dim'; break;
    case 'aumentato': suffisso = 'aug'; break;
    default: suffisso = '';
  }
  return { radice: s.radice, suffisso, basso: null };
}

/** Chord type to draw a diagram for: exact when possible, otherwise the level-1 simplification. */
export function tipoPerDiagramma(s: Simbolo): { id: IdAccordo; esatto: boolean } {
  const esatto = tipoDaSuffisso(s.suffisso);
  if (esatto) return { id: esatto, esatto: true };
  return { id: tipoDaSuffisso(semplifica(s, 1).suffisso) ?? 'maj', esatto: false };
}
