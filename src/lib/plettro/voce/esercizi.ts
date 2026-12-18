// Singing exercises: patterns, series inside the saved range, held-note check, scoring.
// Pure module, no DOM.

import type { Estensione } from './estensione';
import type { IdGuidato } from './guidato';

/** A note to sing or play: MIDI pitch, start and length in beats. */
export interface NotaTempo {
  midi: number;
  inizio: number;
  durata: number;
}

export type IdSchema = 'scala' | 'triade' | 'pentatonica' | 'sirena';

export interface Schema {
  id: IdSchema;
  nome: string;
  descrizione: string;
  /** Semitones from the root, one per beat. */
  passi: readonly number[];
  /** Glide between notes instead of steps. */
  scivolato?: boolean;
}

export const SCHEMI: readonly Schema[] = [
  { id: 'scala', nome: 'Scala maggiore', descrizione: 'Su e giù per cinque note, poi l\'ottava: Do Re Mi Fa Sol… e ritorno.', passi: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0] },
  { id: 'triade', nome: 'Triade', descrizione: 'Le note dell\'accordo maggiore: 1, 3, 5, ottava e ritorno.', passi: [0, 4, 7, 12, 7, 4, 0] },
  { id: 'pentatonica', nome: 'Pentatonica', descrizione: 'Cinque note senza semitoni: la scala più facile da intonare.', passi: [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0] },
  { id: 'sirena', nome: 'Sirena', descrizione: 'Un\'ottava scivolando, come una sirena: scalda la voce senza sforzo.', passi: [0, 12, 0], scivolato: true },
];

export const schema = (id: string) => SCHEMI.find((s) => s.id === id) ?? SCHEMI[0];

export const estensioneSchema = (s: Schema) => Math.max(...s.passi) - Math.min(...s.passi);

/**
 * Roots for the repetitions: starting at the bottom of the comfortable range and going up
 * a semitone each time while the whole pattern stays inside it.
 */
export function radiciSerie(s: Schema, v: Pick<Estensione, 'comodoBasso' | 'comodoAlto'>, massimo = 12): number[] {
  const larghezza = estensioneSchema(s);
  const out: number[] = [];
  for (let r = v.comodoBasso; r + larghezza <= v.comodoAlto && out.length < massimo; r++) out.push(r);
  // Range narrower than the pattern: one repetition centred on the range.
  if (!out.length) out.push(Math.round((v.comodoBasso + v.comodoAlto - larghezza) / 2));
  return out;
}

/** The notes of one repetition, one beat each (the last one held two beats). */
export function noteSchema(s: Schema, radice: number): NotaTempo[] {
  const passi = s.passi;
  const durata = s.scivolato ? 2 : 1;
  return passi.map((p, i) => ({ midi: radice + p, inizio: i * durata, durata: i === passi.length - 1 ? durata * 2 : durata }));
}

/** Random notes inside the comfortable range for "repeat the note", never the same twice in a row. */
export function noteDaRipetere(v: Pick<Estensione, 'comodoBasso' | 'comodoAlto'>, quante: number, caso = Math.random): number[] {
  const out: number[] = [];
  const span = v.comodoAlto - v.comodoBasso;
  while (out.length < quante) {
    const n = v.comodoBasso + Math.floor(caso() * (span + 1));
    if (n !== out[out.length - 1] || span === 0) out.push(n);
  }
  return out;
}

/** Cents between a sung pitch and a target; with `ottava`, the nearest octave counts (men and women singing the same exercise). */
export function scartoCent(cantata: number, attesa: number, ottava = false): number {
  let d = (cantata - attesa) * 100;
  if (ottava) d = ((((d + 600) % 1200) + 1200) % 1200) - 600;
  return d;
}

/**
 * "Repeat the note": success when the voice stays within ±tolleranza cents for `durata` ms.
 * Feed one estimate at a time; keeps the closest average for the score.
 */
export class NotaTenuta {
  private dentroDa: number | null = null;
  private scarti: number[] = [];
  riuscita = false;
  constructor(public attesa: number, private durata = 1000, private tolleranza = 15, private ottava = true) {}

  aggiungi(ora: number, midi: number | null): { cent: number | null; progresso: number } {
    if (midi === null) {
      this.dentroDa = null;
      return { cent: null, progresso: 0 };
    }
    const cent = scartoCent(midi, this.attesa, this.ottava);
    this.scarti.push(Math.abs(cent));
    if (Math.abs(cent) <= this.tolleranza) this.dentroDa ??= ora;
    else this.dentroDa = null;
    const progresso = this.dentroDa === null ? 0 : Math.min(1, (ora - this.dentroDa) / this.durata);
    if (progresso >= 1) this.riuscita = true;
    return { cent, progresso };
  }

  /** Average absolute deviation of the last second, in cents. */
  get media(): number | null {
    const ultimi = this.scarti.slice(-30);
    return ultimi.length ? ultimi.reduce((a, b) => a + b, 0) / ultimi.length : null;
  }
}

/** A pitch estimate on the time line of an exercise: seconds and fractional MIDI (null = silence). */
export interface Campione {
  t: number;
  midi: number | null;
}

/**
 * Score per note: the share of the note's time (skipping the first 150 ms of attack)
 * in which the voice is within `tolleranza` cents. Notes are in seconds here.
 */
export function punteggioNote(attese: readonly { midi: number; da: number; a: number }[], traccia: readonly Campione[], tolleranza = 50, ottava = true): number[] {
  return attese.map((n) => {
    const dentro = traccia.filter((c) => c.t >= n.da + 0.15 && c.t < n.a);
    if (!dentro.length) return 0;
    const buoni = dentro.filter((c) => c.midi !== null && Math.abs(scartoCent(c.midi, n.midi, ottava)) <= tolleranza).length;
    return buoni / dentro.length;
  });
}

/** 0–100 from per-note scores. */
export const percentuale = (p: readonly number[]) => (p.length ? Math.round((p.reduce((a, b) => a + b, 0) / p.length) * 100) : 0);

/** Warm-up programme: guided exercises with minutes each. */
export interface PassoRiscaldamento {
  esercizio: IdGuidato;
  minuti: number;
}
export interface Programma {
  id: string;
  nome: string;
  passi: PassoRiscaldamento[];
}

export const PROGRAMMI_BASE: readonly Programma[] = [
  { id: 'base-5', nome: 'Riscaldamento breve, 5 minuti', passi: [{ esercizio: 'tenuta', minuti: 1 }, { esercizio: 'sirena', minuti: 1 }, { esercizio: 'triade', minuti: 1 }, { esercizio: 'scala', minuti: 1 }, { esercizio: 'intervalli', minuti: 1 }] },
  { id: 'base-10', nome: 'Riscaldamento completo, 10 minuti', passi: [{ esercizio: 'tenuta', minuti: 2 }, { esercizio: 'sirena', minuti: 2 }, { esercizio: 'pentatonica', minuti: 2 }, { esercizio: 'triade', minuti: 1 }, { esercizio: 'scala', minuti: 1 }, { esercizio: 'intervalli', minuti: 2 }] },
];

export const durataProgramma = (p: Programma) => p.passi.reduce((k, x) => k + x.minuti, 0);
