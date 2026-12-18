// Chords of a key: roman degrees, functions, common progressions.
import { toni, type IdAccordo, type Tono } from './chords';
import { mod } from './notes';
import { scala } from './scales';

export type Modo = 'major' | 'minor';
export type Funzione = 'T' | 'S' | 'D';

export const FUNZIONI: Record<Modo, readonly Funzione[]> = {
  major: ['T', 'S', 'T', 'S', 'D', 'T', 'D'],
  minor: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
};

export const NOMI_FUNZIONE: Record<Funzione, string> = { T: 'Tonica', S: 'Sottodominante', D: 'Dominante' };

const TRIADI: Record<string, IdAccordo> = { '4,7': 'maj', '3,7': 'min', '3,6': 'dim', '4,8': 'aug' };
const SETTIME: Record<string, IdAccordo> = { '4,7,11': 'maj7', '4,7,10': '7', '3,7,10': 'm7', '3,6,10': 'm7b5', '3,6,9': 'dim7' };
const ROMANI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const MINORI = new Set<IdAccordo>(['min', 'm7', 'dim', 'm7b5', 'dim7']);

export interface AccordoDiatonico {
  /** Spelled root, taken from the key's scale. */
  radice: Tono;
  id: IdAccordo;
  romano: string;
  funzione: Funzione;
  note: Tono[];
}

/** Roman numeral: lowercase for minor, ° for diminished, ø7 for half-diminished. */
export function numeroRomano(grado: number, id: IdAccordo, settime: boolean): string {
  let r = ROMANI[grado];
  if (MINORI.has(id)) r = r.toLowerCase();
  if (id === 'dim') r += '°';
  else if (id === 'dim7') r += '°7';
  else if (id === 'm7b5') r += 'ø7';
  else if (settime) r += id === 'maj7' ? 'maj7' : '7';
  return r;
}

/** The 7 diatonic chords of a major or natural minor key. */
export function accordiDellaTonalita(tonica: number, modo: Modo, settime = false): AccordoDiatonico[] {
  const T = toni(tonica, scala(modo).intervalli);
  return T.map((t, i) => {
    const idx = settime ? [0, 2, 4, 6] : [0, 2, 4];
    const note = idx.map((j) => T[(i + j) % 7]);
    const chiave = note.slice(1).map((n) => mod(n.pc - t.pc, 12)).join();
    const id = (settime ? SETTIME : TRIADI)[chiave];
    return { radice: t, id, romano: numeroRomano(i, id, settime), funzione: FUNZIONI[modo][i], note };
  });
}

export interface Progressione {
  gradi: readonly number[];
  nome: string;
  nota: string;
}

export const PROGRESSIONI: Record<Modo, readonly Progressione[]> = {
  major: [
    { gradi: [0, 4, 5, 3], nome: 'Il giro pop', nota: 'Il più usato degli ultimi decenni: centinaia di canzoni pop e rock.' },
    { gradi: [0, 5, 3, 4], nome: 'Il giro anni \'50', nota: 'Il «giro di Do» della canzone italiana e del doo-wop.' },
    { gradi: [0, 3, 4, 0], nome: 'I – IV – V', nota: 'La base del rock\'n\'roll, del folk e del blues.' },
    { gradi: [1, 4, 0], nome: 'ii – V – I', nota: 'La cadenza del jazz: tensione (V) che si scioglie sulla tonica.' },
    { gradi: [5, 3, 0, 4], nome: 'Il giro malinconico', nota: 'Lo stesso giro pop, ma partendo dal vi: suona più triste.' },
    { gradi: [0, 2, 3, 4], nome: 'Salita I – iii – IV – V', nota: 'Un modo più ricco di arrivare alla dominante.' },
  ],
  minor: [
    { gradi: [0, 5, 2, 6], nome: 'i – VI – III – VII', nota: 'Epico ed emotivo: rock e pop moderno.' },
    { gradi: [0, 3, 4, 0], nome: 'i – iv – v', nota: 'La versione minore del I – IV – V.' },
    { gradi: [0, 6, 5, 4], nome: 'La cadenza andalusa', nota: 'Discendente, flamenco e rock. Spesso l\'ultimo accordo si suona maggiore (V).' },
    { gradi: [0, 3, 6, 2], nome: 'i – iv – VII – III', nota: 'Un giro morbido che gira tra il minore e la relativa maggiore.' },
    { gradi: [1, 4, 0], nome: 'ii° – v – i', nota: 'Il ii–V–i in minore; nel jazz il v diventa V7 (scala armonica).' },
  ],
};

export interface Tonalita {
  tonica: number;
  modo: Modo;
  settime: boolean;
  accordo: AccordoDiatonico;
}

/** Major and natural minor keys in which a chord is diatonic (empty for colour chords). */
export function tonalitaDellAccordo(pcRadice: number, id: IdAccordo): Tonalita[] {
  const out: Tonalita[] = [];
  for (const modo of ['major', 'minor'] as const) {
    for (let tonica = 0; tonica < 12; tonica++) {
      for (const settime of [false, true]) {
        for (const accordo of accordiDellaTonalita(tonica, modo, settime)) {
          if (accordo.radice.pc === pcRadice && accordo.id === id) out.push({ tonica, modo, settime, accordo });
        }
      }
    }
  }
  return out;
}
