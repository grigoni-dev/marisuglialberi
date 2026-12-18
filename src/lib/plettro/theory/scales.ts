// The 12 scales and modes of the explorer.
import type { Intervallo } from './notes';

export type IdScala = 'major' | 'minor' | 'harm' | 'mel' | 'pmaj' | 'pmin' | 'blues' | 'dor' | 'phr' | 'lyd' | 'mix' | 'loc';

export interface Scala {
  id: IdScala;
  nome: string;
  intervalli: readonly Intervallo[];
  uso: string;
}

export const SCALE: readonly Scala[] = [
  { id: 'major', nome: 'Maggiore', intervalli: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 11]], uso: 'La base di tutto: da questa scala nascono gli accordi della tonalità maggiore.' },
  { id: 'minor', nome: 'Minore naturale', intervalli: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]], uso: 'Il suono minore «classico». Ha le stesse note della maggiore che sta 3 semitoni sopra (La minore = Do maggiore).' },
  { id: 'harm', nome: 'Minore armonica', intervalli: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 11]], uso: 'La minore con la settima alzata: crea l\'accordo V maggiore (Mi in La minore) e un suono orientale e neoclassico.' },
  { id: 'mel', nome: 'Minore melodica', intervalli: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 11]], uso: 'Minore con sesta e settima alzate. Molto usata nel jazz.' },
  { id: 'pmaj', nome: 'Pentatonica maggiore', intervalli: [[1, 0], [2, 2], [3, 4], [5, 7], [6, 9]], uso: 'Cinque note senza semitoni: «non sbaglia mai» sopra accordi maggiori. Country, pop, rock solare.' },
  { id: 'pmin', nome: 'Pentatonica minore', intervalli: [[1, 0], [3, 3], [4, 5], [5, 7], [7, 10]], uso: 'La scala n°1 per improvvisare rock e blues. La prima posizione è il famoso «box».' },
  { id: 'blues', nome: 'Blues', intervalli: [[1, 0], [3, 3], [4, 5], [5, 6], [5, 7], [7, 10]], uso: 'Pentatonica minore più la «blue note» (quinta diminuita), da usare come nota di passaggio.' },
  { id: 'dor', nome: 'Dorica', intervalli: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 10]], uso: 'Minore con la sesta maggiore: meno triste, funk e rock (Santana, Pink Floyd).' },
  { id: 'phr', nome: 'Frigia', intervalli: [[1, 0], [2, 1], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]], uso: 'Minore con la seconda abbassata: suono spagnolo e metal.' },
  { id: 'lyd', nome: 'Lidia', intervalli: [[1, 0], [2, 2], [3, 4], [4, 6], [5, 7], [6, 9], [7, 11]], uso: 'Maggiore con la quarta alzata: sognante, da colonna sonora.' },
  { id: 'mix', nome: 'Misolidia', intervalli: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 10]], uso: 'Maggiore con la settima minore: il suono del rock classico e del blues maggiore.' },
  { id: 'loc', nome: 'Locria', intervalli: [[1, 0], [2, 1], [3, 3], [4, 5], [5, 6], [6, 8], [7, 10]], uso: 'Il modo più instabile, con la quinta diminuita. Raro, usato nel metal.' },
];

export function scala(id: IdScala): Scala {
  const s = SCALE.find((x) => x.id === id);
  if (!s) throw new Error(`Scala sconosciuta: ${id}`);
  return s;
}

/** Steps between consecutive notes, closing on the octave: T (tone), S (semitone), T½ (tone and a half). */
export function passi(intervalli: readonly Intervallo[]): string[] {
  return intervalli.map(([, s], i) => {
    const d = (i < intervalli.length - 1 ? intervalli[i + 1][1] : 12) - s;
    return d === 1 ? 'S' : d === 2 ? 'T' : d === 3 ? 'T½' : String(d);
  });
}
