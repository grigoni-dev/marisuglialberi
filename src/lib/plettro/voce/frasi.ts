// Short original melodic phrases on common chord loops, for the second-voice exercise.
// Written for Plettro, not taken from existing songs. Pure module.

import type { AccordoTempo, NotaMelodia } from '../theory/harmony';
import { mod } from '../theory/notes';

export interface Frase {
  id: string;
  nome: string;
  giro: string;
  tonica: number;
  minore: boolean;
  battiti: number;
  /** Notes "E4:2 D4 C4 | …" (English names, octave 4 = middle C, length in beats, default 1). */
  melodia: string;
  /** One chord per bar. */
  accordi: string;
}

export const FRASI: readonly Frase[] = [
  { id: 'pop', nome: 'Giro pop', giro: 'I–V–vi–IV', tonica: 0, minore: false, battiti: 4, melodia: 'E4:2 D4 C4 | D4:2 B3:2 | C4 E4 A4:2 | F4:2 E4:2', accordi: 'C G Am F' },
  { id: 'ballata', nome: 'Ballata', giro: 'I–vi–IV–V', tonica: 0, minore: false, battiti: 4, melodia: 'G4:2 E4:2 | A4:2 E4:2 | F4 A4 C5:2 | B4:2 D5:2', accordi: 'C Am F G' },
  { id: 'valzer', nome: 'Valzer', giro: 'I–IV–V–I in 3/4', tonica: 0, minore: false, battiti: 3, melodia: 'C4 E4 G4 | A4:2 F4 | D4 G4 B3 | C4:3', accordi: 'C F G C' },
  { id: 'blues', nome: 'Quasi blues', giro: 'I–IV–I–V', tonica: 0, minore: false, battiti: 4, melodia: 'G4:2 E4 G4 | A4:2 F4:2 | G4 E4 C4:2 | D4:2 B3:2', accordi: 'C F C G' },
  { id: 'minore', nome: 'Minore malinconico', giro: 'i–iv–V–i', tonica: 9, minore: true, battiti: 4, melodia: 'A4:2 C5 B4 | A4:2 F4:2 | E4:2 G#4:2 | A4:4', accordi: 'Am Dm E Am' },
  { id: 'ii-v-i', nome: 'Due, cinque, uno', giro: 'ii–V–I', tonica: 0, minore: false, battiti: 4, melodia: 'F4:2 A4:2 | B4 A4 G4 F4 | E4:2 G4:2 | C4:4', accordi: 'Dm G C C' },
  { id: 'sale', nome: 'Ritornello che sale', giro: 'IV–V–I–vi', tonica: 0, minore: false, battiti: 4, melodia: 'A4 G4 F4 A4 | B4 A4 G4 B4 | C5:2 G4:2 | A4:2 E4:2', accordi: 'F G C Am' },
  { id: 'eco', nome: 'Eco', giro: 'I–I–V–V', tonica: 0, minore: false, battiti: 4, melodia: 'E4 G4 E4:2 | E4 G4 E4:2 | D4 G4 D4:2 | D4 B3 G3:2', accordi: 'C C G G' },
  { id: 'pedale', nome: 'Nota pedale', giro: 'I–IV–I–V', tonica: 0, minore: false, battiti: 4, melodia: 'G4:4 | A4:2 G4:2 | G4:2 E4:2 | D4:4', accordi: 'C F C G' },
  { id: 'domanda', nome: 'Domanda e risposta', giro: 'I–vi–ii–V', tonica: 0, minore: false, battiti: 4, melodia: 'C5 B4 A4 G4 | A4:2 E4:2 | F4 E4 D4 F4 | G4:4', accordi: 'C Am Dm G' },
  { id: 'ninna', nome: 'Ninna nanna', giro: 'I–V–I–V in 3/4', tonica: 0, minore: false, battiti: 3, melodia: 'E4:2 F4 | D4:3 | E4 C4 E4 | G4:3', accordi: 'C G C G' },
  { id: 'osteria', nome: 'Coro da osteria', giro: 'I–V–vi–IV in Sol', tonica: 7, minore: false, battiti: 4, melodia: 'B4:2 A4 G4 | A4:2 F#4:2 | G4 B4 E5:2 | E5 D5 C5:2', accordi: 'G D Em C' },
];

const LETTERE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const alt = (a: string | undefined) => (a === '#' ? 1 : a === 'b' ? -1 : 0);

export function leggiMelodia(testo: string): NotaMelodia[] {
  const out: NotaMelodia[] = [];
  let t = 0;
  for (const tok of testo.split(/[\s|]+/).filter(Boolean)) {
    const m = /^([A-G])([#b])?(-?\d)(?::(\d+(?:\.\d+)?))?$/.exec(tok);
    if (!m) throw new Error(`Nota non valida: ${tok}`);
    const durata = m[4] ? Number(m[4]) : 1;
    out.push({ midi: 12 * (Number(m[3]) + 1) + LETTERE[m[1]] + alt(m[2]), inizio: t, durata });
    t += durata;
  }
  return out;
}

/** Pitch classes of a simple chord symbol (C, Am, G7, Bm7), root first. */
export function pcsAccordo(simbolo: string): number[] {
  const m = /^([A-G])([#b])?(m)?(7)?$/.exec(simbolo);
  if (!m) throw new Error(`Accordo non valido: ${simbolo}`);
  const r = mod(LETTERE[m[1]] + alt(m[2]), 12);
  const out = [r, mod(r + (m[3] ? 3 : 4), 12), mod(r + 7, 12)];
  if (m[4]) out.push(mod(r + 10, 12));
  return out;
}

export function accordiFrase(f: Frase): AccordoTempo[] {
  return f.accordi.split(/\s+/).filter(Boolean).map((a, i) => ({ inizio: i * f.battiti, pcs: pcsAccordo(a) }));
}

export const frase = (id: string) => FRASI.find((f) => f.id === id) ?? FRASI[0];
