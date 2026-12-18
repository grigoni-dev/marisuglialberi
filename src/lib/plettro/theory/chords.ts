// The 15 chord types of the explorer, with their character and "why it's built this way".
import { haTerzaMinore, nomeNota, noteDaRadice, pc, radice, etichettaGrado, type Intervallo, type Nota, type Notazione } from './notes';

export type IdAccordo =
  | 'maj' | 'min' | 'dim' | 'aug' | 'sus2' | 'sus4'
  | '7' | 'maj7' | 'm7' | 'm7b5' | 'dim7'
  | '6' | 'm6' | 'add9' | '9';

export interface TipoAccordo {
  id: IdAccordo;
  gruppo: 'Triadi' | 'Settime' | 'Colori';
  suffisso: string;
  nome: string;
  intervalli: readonly Intervallo[];
  carattere: string;
  perche: string;
}

export const ACCORDI: readonly TipoAccordo[] = [
  { id: 'maj', gruppo: 'Triadi', suffisso: '', nome: 'Maggiore', intervalli: [[1, 0], [3, 4], [5, 7]], carattere: 'Pieno, luminoso, stabile.', perche: 'È la triade di base: prendi la 1ª, la 3ª e la 5ª nota della scala maggiore. Dalla fondamentale salgono 4 semitoni (terza maggiore) e poi altri 3 (fino alla quinta giusta, 7 semitoni). È la terza maggiore a dare il carattere «solare».' },
  { id: 'min', gruppo: 'Triadi', suffisso: 'm', nome: 'Minore', intervalli: [[1, 0], [3, 3], [5, 7]], carattere: 'Malinconico, intimo.', perche: 'Come il maggiore, ma la terza scende di un semitono: 3 semitoni invece di 4. Cambia una sola nota e cambia tutto il colore. La quinta resta uguale.' },
  { id: 'dim', gruppo: 'Triadi', suffisso: 'dim', nome: 'Diminuito', intervalli: [[1, 0], [3, 3], [5, 6]], carattere: 'Instabile, sospeso, di passaggio.', perche: 'Due terze minori una sopra l\'altra (3 + 3 semitoni), quindi la quinta è diminuita (6). È instabile e si usa soprattutto per collegare due accordi, per esempio Do – Do♯dim – Rem.' },
  { id: 'aug', gruppo: 'Triadi', suffisso: 'aug', nome: 'Aumentato', intervalli: [[1, 0], [3, 4], [5, 8]], carattere: 'Sospeso, misterioso, da film.', perche: 'Due terze maggiori (4 + 4): la quinta sale di un semitono (8). Le tre note sono equidistanti, per questo la stessa forma ripetuta ogni 4 tasti dà sempre le stesse note.' },
  { id: 'sus2', gruppo: 'Triadi', suffisso: 'sus2', nome: 'Sospeso di seconda', intervalli: [[1, 0], [2, 2], [5, 7]], carattere: 'Aperto, arioso, né allegro né triste.', perche: 'Al posto della terza c\'è la seconda (2 semitoni). Senza terza l\'accordo non è né maggiore né minore: suona «aperto».' },
  { id: 'sus4', gruppo: 'Triadi', suffisso: 'sus4', nome: 'Sospeso di quarta', intervalli: [[1, 0], [4, 5], [5, 7]], carattere: 'In attesa, vuole tornare al maggiore.', perche: 'Al posto della terza c\'è la quarta (5 semitoni), che «tira» per scendere sulla terza. Il passaggio sus4 → maggiore (es. Resus4 → Re) è un classico della chitarra.' },
  { id: '7', gruppo: 'Settime', suffisso: '7', nome: 'Settima di dominante', intervalli: [[1, 0], [3, 4], [5, 7], [7, 10]], carattere: 'Teso, vuole risolvere. È il suono del blues.', perche: 'Triade maggiore più la settima minore (10 semitoni). Tra la terza e la settima ci sono 6 semitoni, il tritono: un intervallo instabile che spinge verso l\'accordo che sta una quarta sopra (Sol7 → Do).' },
  { id: 'maj7', gruppo: 'Settime', suffisso: 'maj7', nome: 'Settima maggiore', intervalli: [[1, 0], [3, 4], [5, 7], [7, 11]], carattere: 'Morbido, sognante: bossa nova, jazz, pop raffinato.', perche: 'Triade maggiore più la settima maggiore (11 semitoni, uno sotto l\'ottava). È ricco ma stabile: può chiudere un brano.' },
  { id: 'm7', gruppo: 'Settime', suffisso: 'm7', nome: 'Minore settima', intervalli: [[1, 0], [3, 3], [5, 7], [7, 10]], carattere: 'Morbido, soul, rilassato.', perche: 'Triade minore più la settima minore. È meno cupo del minore semplice ed è l\'accordo tipico del II grado (ii–V–I).' },
  { id: 'm7b5', gruppo: 'Settime', suffisso: 'm7♭5', nome: 'Semidiminuito', intervalli: [[1, 0], [3, 3], [5, 6], [7, 10]], carattere: 'Malinconico e teso.', perche: 'Triade diminuita più la settima minore. Nasce sul VII grado della scala maggiore e sul II della minore: nel jazz in minore apre il ii–V–i.' },
  { id: 'dim7', gruppo: 'Settime', suffisso: 'dim7', nome: 'Diminuito settima', intervalli: [[1, 0], [3, 3], [5, 6], [7, 9]], carattere: 'Drammatico, cinematografico.', perche: 'Tre terze minori sovrapposte: le note sono a 3 semitoni l\'una dall\'altra. Spostando la forma di 3 tasti ritrovi le stesse note, quindi in pratica esistono solo tre accordi dim7 diversi.' },
  { id: '6', gruppo: 'Colori', suffisso: '6', nome: 'Sesta', intervalli: [[1, 0], [3, 4], [5, 7], [6, 9]], carattere: 'Retrò, swing, dolce.', perche: 'Triade maggiore più la sesta maggiore (9 semitoni). È un modo morbido di arricchire il maggiore, tipico dello swing e del rock\'n\'roll.' },
  { id: 'm6', gruppo: 'Colori', suffisso: 'm6', nome: 'Minore sesta', intervalli: [[1, 0], [3, 3], [5, 7], [6, 9]], carattere: 'Noir, gitano, jazz manouche.', perche: 'Triade minore più la sesta maggiore. Ha un colore scuro ma elegante.' },
  { id: 'add9', gruppo: 'Colori', suffisso: 'add9', nome: 'Add9', intervalli: [[1, 0], [3, 4], [5, 7], [9, 14]], carattere: 'Brillante, moderno, pop.', perche: 'Triade maggiore più la nona, cioè la seconda un\'ottava sopra (14 semitoni), senza settima. Rende il maggiore più luminoso.' },
  { id: '9', gruppo: 'Colori', suffisso: '9', nome: 'Nona di dominante', intervalli: [[1, 0], [3, 4], [5, 7], [7, 10], [9, 14]], carattere: 'Funk, soul, blues raffinato.', perche: 'Settima di dominante più la nona. Ha 5 note e sulla chitarra di solito si omette la quinta, che è la nota meno importante.' },
];

export const GRUPPI_ACCORDI = ['Triadi', 'Settime', 'Colori'] as const;

export function tipoAccordo(id: IdAccordo): TipoAccordo {
  const t = ACCORDI.find((a) => a.id === id);
  if (!t) throw new Error(`Accordo sconosciuto: ${id}`);
  return t;
}

/** One tone of a chord or scale, ready for display. */
export interface Tono {
  grado: number;
  semitoni: number;
  nota: Nota;
  pc: number;
  etichetta: string;
}

/** Spelled tones from a root pitch class and a list of intervals. */
export function toni(pcRadice: number, intervalli: readonly Intervallo[]): Tono[] {
  return toniDaNota(radice(pcRadice, haTerzaMinore(intervalli)), intervalli);
}

/** Spelled tones from an already spelled root (e.g. a degree of a key). */
export function toniDaNota(r: Nota, intervalli: readonly Intervallo[]): Tono[] {
  const note = noteDaRadice(r, intervalli);
  return intervalli.map((iv, i) => ({
    grado: iv[0], semitoni: iv[1], nota: note[i], pc: pc(note[i]), etichetta: etichettaGrado(iv),
  }));
}

/** Chord symbol: "Do", "Lam", "Sol7", "F♯m7♭5"… */
export function nomeAccordo(r: Nota, id: IdAccordo, notazione: Notazione = 'it'): string {
  return nomeNota(r, notazione) + tipoAccordo(id).suffisso;
}

/** Chord symbol from a root pitch class, with the root spelled for that chord type. */
export function nomeAccordoPc(pcRadice: number, id: IdAccordo, notazione: Notazione = 'it'): string {
  return nomeAccordo(radice(pcRadice, haTerzaMinore(tipoAccordo(id).intervalli)), id, notazione);
}
