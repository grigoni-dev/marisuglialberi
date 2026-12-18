// Vocal range: steady-note detection, saved range, and the suggested key for a song.
// Pure module, no DOM.

/** Voice window for YIN (Hz). */
export const VOCE_MIN_HZ = 70;
export const VOCE_MAX_HZ = 1100;

/**
 * A note counts when it stays within ±tolleranza cents of where it started for `durata` ms.
 * Feed it one estimate at a time (fractional MIDI, or null for silence).
 */
export class NotaStabile {
  private inizio = 0;
  private riferimento: number | null = null;
  private somma = 0;
  private n = 0;
  constructor(private durata = 1000, private tolleranza = 30) {}

  azzera() {
    this.riferimento = null;
    this.somma = 0;
    this.n = 0;
  }

  /** Returns progress 0–1 and, once complete, the average MIDI pitch. */
  aggiungi(ora: number, midi: number | null): { progresso: number; midi: number | null } {
    if (midi === null) {
      this.azzera();
      return { progresso: 0, midi: null };
    }
    if (this.riferimento === null || Math.abs(midi - this.riferimento) * 100 > this.tolleranza) {
      this.riferimento = midi;
      this.inizio = ora;
      this.somma = 0;
      this.n = 0;
    }
    this.somma += midi;
    this.n++;
    const progresso = Math.min(1, (ora - this.inizio) / this.durata);
    return { progresso, midi: progresso >= 1 ? this.somma / this.n : null };
  }
}

export interface Estensione {
  /** MIDI notes, rounded. Extremes are optional. */
  comodoBasso: number;
  comodoAlto: number;
  estremoBasso: number | null;
  estremoAlto: number | null;
  data: number;
}

export function estensioneValida(e: Partial<Estensione> | null | undefined): e is Estensione {
  return !!e && Number.isFinite(e.comodoBasso) && Number.isFinite(e.comodoAlto) && e.comodoAlto! > e.comodoBasso!;
}

/** Melody range of a song in its original key. */
export interface Melodia {
  basso: number;
  alto: number;
}

export type Esito = 'comodo' | 'limite-alto' | 'limite-basso' | 'fuori';

export interface Chitarra {
  capo: number;
  forme: string;
  barre: number;
  costo: number;
}

export interface TonalitaConsigliata {
  trasporto: number;
  esito: Esito;
  /** How far the melody's middle is from the middle of the comfortable range, semitones. */
  scarto: number;
  chitarra: Chitarra;
}

const PESO: Record<Esito, number> = { comodo: 0, 'limite-alto': 100, 'limite-basso': 100, fuori: 1000 };

/** Where a melody lands in the voice once transposed. */
export function esito(m: Melodia, v: Estensione, t: number): Esito {
  const b = m.basso + t;
  const a = m.alto + t;
  if (b >= v.comodoBasso && a <= v.comodoAlto) return 'comodo';
  // Without measured extremes, allow two semitones past the comfortable range.
  const eb = v.estremoBasso ?? v.comodoBasso - 2;
  const ea = v.estremoAlto ?? v.comodoAlto + 2;
  if (b < eb || a > ea) return 'fuori';
  const sopra = a - v.comodoAlto;
  const sotto = v.comodoBasso - b;
  return sopra >= sotto ? 'limite-alto' : 'limite-basso';
}

/**
 * Suggested keys: transpositions −6..+6 that fit the voice (centred as much as possible),
 * then the easiest on guitar (`chitarra(t)` gives capo and barre count for transposition t).
 * Returns up to `quante` alternatives, best first.
 */
export function tonalitaConsigliate(m: Melodia, v: Estensione, chitarra: (t: number) => Chitarra, quante = 3): TonalitaConsigliata[] {
  const centroVoce = (v.comodoBasso + v.comodoAlto) / 2;
  const tutte: (TonalitaConsigliata & { punti: number })[] = [];
  for (let t = -6; t <= 6; t++) {
    const e = esito(m, v, t);
    const scarto = (m.basso + m.alto) / 2 + t - centroVoce;
    const g = chitarra(t);
    // Voice first (fit, then centring), then guitar ease.
    tutte.push({ trasporto: t, esito: e, scarto, chitarra: g, punti: PESO[e] + Math.abs(scarto) * 1.5 + g.costo });
  }
  tutte.sort((a, b) => a.punti - b.punti || Math.abs(a.trasporto) - Math.abs(b.trasporto));
  const migliori = tutte.filter((x) => x.esito !== 'fuori');
  return (migliori.length ? migliori : tutte).slice(0, quante).map(({ punti: _, ...x }) => x);
}

export const TESTO_ESITO: Record<Esito, string> = {
  comodo: 'comodo',
  'limite-alto': 'tocca il tuo limite alto',
  'limite-basso': 'tocca il tuo limite basso',
  fuori: 'fuori dalla tua estensione',
};
