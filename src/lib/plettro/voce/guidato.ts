// Guided warm-up: exercises as a row of blocks to reach with the voice.
// Every exercise is done twice: first the app waits for each note, then the same blocks in time.
// Pure module, no DOM.

import type { Estensione } from './estensione';
import { noteSchema, radiciSerie, scartoCent, schema, type Campione } from './esercizi';

export type IdGuidato = 'tenuta' | 'sirena' | 'scala' | 'triade' | 'pentatonica' | 'intervalli' | 'ripeti';

export interface EsercizioGuidato {
  id: IdGuidato;
  nome: string;
  /** What to do, said once before the exercise starts. */
  consiglio: string;
}

export const GUIDATI: readonly EsercizioGuidato[] = [
  { id: 'tenuta', nome: 'Note tenute e respiro', consiglio: 'Prendi fiato con la pancia, poi tieni la nota più a lungo e più ferma che puoi.' },
  { id: 'sirena', nome: 'Sirena', consiglio: 'Scivola dal grave all\'acuto e ritorno, senza scalini. Va bene anche con il trillo di labbra o a bocca chiusa.' },
  { id: 'pentatonica', nome: 'Pentatonica', consiglio: 'Cinque note senza semitoni, su e giù: la scala più facile da intonare.' },
  { id: 'triade', nome: 'Triade', consiglio: 'Le note dell\'accordo: 1, 3, 5, ottava e ritorno.' },
  { id: 'scala', nome: 'Scala maggiore', consiglio: 'Do Re Mi Fa Sol La Si Do e ritorno, un gradino alla volta.' },
  { id: 'intervalli', nome: 'Intervalli e salti', consiglio: 'L\'app suona la prima nota: cantala, poi trova la seconda da solo.' },
  { id: 'ripeti', nome: 'Ripeti la nota', consiglio: 'L\'app suona una nota, tu la canti.' },
];

export const guidato = (id: string) => GUIDATI.find((g) => g.id === id) ?? GUIDATI[0];

/** One block to reach. `suona`: the app plays it before you sing; otherwise it is only a hint after a while. */
export interface Blocco {
  midi: number;
  /** Length in beats, for the timed round. */
  battiti: number;
  suona: boolean;
  /** A small step of a siren: shorter hold, wider tolerance, no label. */
  passo?: boolean;
}

/** A round: the blocks and how the app plays them (notes or one glide). */
export interface Giro {
  blocchi: Blocco[];
  /** Siren: the app plays a glide from the first to the last block through `vertici`. */
  scivola?: number[];
  /** Label for the status line: "Triade da Do3". */
  titolo: string;
}

type Ambito = Pick<Estensione, 'comodoBasso' | 'comodoAlto'>;

/** Wait round: hold within ±25 cent for 0.6 s (siren steps: ±60 cent for 0.15 s). */
export const TENUTA_ATTESA = { tolleranza: 25, ms: 600 };
export const TENUTA_PASSO = { tolleranza: 60, ms: 150 };
/** After this many seconds without the note the app plays it again; after `salta` it moves on. */
export const AIUTO_S = 7;
export const SALTA_S = 16;

/** The middle of the comfortable range, for held notes. */
export const centro = (v: Ambito) => Math.round((v.comodoBasso + v.comodoAlto) / 2);

export const INTERVALLI: readonly { semitoni: number; nome: string }[] = [
  { semitoni: 4, nome: 'terza maggiore' },
  { semitoni: 3, nome: 'terza minore' },
  { semitoni: 7, nome: 'quinta' },
  { semitoni: 12, nome: 'ottava' },
];

/** Siren: one semitone step at a time from the root up an octave (or the range, if narrower) and back. */
export function sirena(radice: number, ampiezza: number): Blocco[] {
  const su = Array.from({ length: ampiezza + 1 }, (_, i) => radice + i);
  return [...su, ...su.slice(0, -1).reverse()].map((midi) => ({ midi, battiti: 0.25, suona: false, passo: true }));
}

/** Interval pairs inside the range: the first note played, the second to find; up and down alternate. */
export function coppie(v: Ambito, quante: number, caso = Math.random): Blocco[][] {
  const out: Blocco[][] = [];
  const largo = v.comodoAlto - v.comodoBasso;
  for (let k = 0; k < quante; k++) {
    const possibili = INTERVALLI.filter((x) => x.semitoni <= largo);
    const iv = (possibili.length ? possibili : [INTERVALLI[1]])[k % (possibili.length || 1)];
    const su = k % 2 === 0;
    const spazio = Math.max(0, largo - iv.semitoni);
    const basso = v.comodoBasso + Math.floor(caso() * (spazio + 1));
    const [a, b] = su ? [basso, basso + iv.semitoni] : [basso + iv.semitoni, basso];
    out.push([{ midi: a, battiti: 1, suona: true }, { midi: b, battiti: 2, suona: false }]);
  }
  return out;
}

/** Name of the interval between two blocks, for the status line. */
export const nomeIntervallo = (a: number, b: number) => `${INTERVALLI.find((x) => x.semitoni === Math.abs(b - a))?.nome ?? `${Math.abs(b - a)} semitoni`} ${b > a ? 'in su' : 'in giù'}`;

/**
 * The rounds of an exercise, in order; the runner loops over them while the step's minutes last.
 * `nomeNota` turns a MIDI number into "Do3" for titles.
 */
export function giri(id: IdGuidato, v: Ambito, nomeNota: (m: number) => string, caso = Math.random): Giro[] {
  if (id === 'tenuta') {
    // Middle, a bit lower, a bit higher: never at the edges.
    const c = centro(v);
    const giu = Math.max(v.comodoBasso + 1, c - 3);
    const su = Math.min(v.comodoAlto - 1, c + 2);
    return [c, giu, su].map((m) => ({ blocchi: [{ midi: m, battiti: 8, suona: true }], titolo: `Nota tenuta su ${nomeNota(m)}` }));
  }
  if (id === 'sirena') {
    const ampiezza = Math.min(12, Math.max(5, v.comodoAlto - v.comodoBasso - 2));
    const radici = [v.comodoBasso + 1, v.comodoBasso];
    return radici.map((r) => {
      const blocchi = sirena(r, ampiezza);
      return { blocchi, scivola: [r, r + ampiezza, r], titolo: `Sirena da ${nomeNota(r)} a ${nomeNota(r + ampiezza)}` };
    });
  }
  if (id === 'intervalli') {
    return coppie(v, 8, caso).map((c) => ({ blocchi: c, titolo: `Intervallo: ${nomeIntervallo(c[0].midi, c[1].midi)}` }));
  }
  if (id === 'ripeti') {
    const span = v.comodoAlto - v.comodoBasso;
    return Array.from({ length: 6 }, () => {
      const m = v.comodoBasso + Math.floor(caso() * (span + 1));
      return { blocchi: [{ midi: m, battiti: 2, suona: true }], titolo: `Ripeti ${nomeNota(m)}` };
    });
  }
  const s = schema(id);
  return radiciSerie(s, v).map((r) => ({
    blocchi: noteSchema(s, r).map((n) => ({ midi: n.midi, battiti: n.durata, suona: true })),
    titolo: `${s.nome} da ${nomeNota(r)}`,
  }));
}

/** Only held notes and repeated notes skip the timed round (a held note has no beat to keep). */
export const conGiroATempo = (id: IdGuidato) => id !== 'tenuta' && id !== 'ripeti';

/** Seconds of each block on the time line of the timed round, from `t0`. */
export function tempi(blocchi: readonly Blocco[], t0: number, battito: number): { midi: number; da: number; a: number }[] {
  let t = t0;
  return blocchi.map((b) => {
    const da = t;
    t += b.battiti * battito;
    return { midi: b.midi, da, a: t };
  });
}

/** Timed round: a block is taken when at least half of it (after the attack) is within 50 cent. */
export function preseATempo(attese: readonly { midi: number; da: number; a: number }[], traccia: readonly Campione[], passo = false): boolean[] {
  return attese.map((n) => {
    const attacco = passo ? 0 : 0.12;
    const dentro = traccia.filter((c) => c.t >= n.da + attacco && c.t < n.a);
    if (!dentro.length) return false;
    const tolleranza = passo ? 100 : 50;
    const buoni = dentro.filter((c) => c.midi !== null && Math.abs(scartoCent(c.midi, n.midi, true)) <= tolleranza).length;
    return buoni / dentro.length >= 0.5;
  });
}

/**
 * A long held note: starts when the voice comes within 50 cent of the target (any octave),
 * ends after 0.35 s away from it or silent. Reports seconds held and the wobble
 * (standard deviation in cent) while held.
 */
export class Tenuta {
  private inizio: number | null = null;
  private ultimoDentro = 0;
  private scarti: number[] = [];
  finita = false;
  secondi = 0;

  constructor(public attesa: number, private tolleranza = 50, private pausa = 0.35) {}

  /** `ora` in seconds. Returns the cent deviation (null in silence). */
  aggiungi(ora: number, midi: number | null): number | null {
    if (this.finita) return null;
    const cent = midi === null ? null : scartoCent(midi, this.attesa, true);
    const dentro = cent !== null && Math.abs(cent) <= this.tolleranza;
    if (dentro) {
      this.inizio ??= ora;
      this.ultimoDentro = ora;
      this.scarti.push(cent);
      this.secondi = ora - this.inizio;
    } else if (this.inizio !== null && ora - this.ultimoDentro > this.pausa) {
      this.finita = true;
    }
    return cent;
  }

  get iniziata() {
    return this.inizio !== null;
  }

  /** Standard deviation of the deviation, in cent: lower is steadier. */
  get oscillazione(): number | null {
    const n = this.scarti.length;
    if (n < 3) return null;
    const m = this.scarti.reduce((a, b) => a + b, 0) / n;
    return Math.sqrt(this.scarti.reduce((a, b) => a + (b - m) ** 2, 0) / n);
  }
}

/** A word on the wobble: what a singer would say. */
export function giudizioOscillazione(c: number | null): string {
  if (c === null) return '';
  if (c <= 8) return 'ferma come una roccia';
  if (c <= 15) return 'bella ferma';
  if (c <= 25) return 'un po\' mossa';
  return 'ballerina: appoggia di più il fiato';
}

export interface EsitoRiscaldamento {
  data: number;
  nome: string;
  prese: number;
  totali: number;
  /** Longest held note in seconds, if the programme had held notes. */
  tenuta: number | null;
}

/** Keep the last 20 results and only well-formed ones. */
export function pulisciStorico(x: unknown): EsitoRiscaldamento[] {
  if (!Array.isArray(x)) return [];
  return x
    .filter((e): e is EsitoRiscaldamento => !!e && typeof e === 'object' && typeof e.data === 'number' && typeof e.nome === 'string' && typeof e.prese === 'number' && typeof e.totali === 'number')
    .map((e) => ({ data: e.data, nome: e.nome.slice(0, 60), prese: e.prese, totali: e.totali, tenuta: typeof e.tenuta === 'number' ? e.tenuta : null }))
    .slice(-20);
}
