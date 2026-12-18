// Instruments and tunings for the tuner (MIDI, low to high), with the pitch detector window.

export type IdStrumento = 'guitar' | 'bass4' | 'bass5';

export interface Strumento {
  nome: string;
  minHz: number;
  maxHz: number;
  /** Analysis window in samples. */
  finestra: number;
  /** Milliseconds between two analyses. */
  ogniMs: number;
  accordature: readonly (readonly [nome: string, note: readonly number[]])[];
}

const giu = (note: readonly number[], n: number) => note.map((m) => m - n);
const CHITARRA = [40, 45, 50, 55, 59, 64];
const BASSO4 = [28, 33, 38, 43];
const BASSO5 = [23, 28, 33, 38, 43];

export const STRUMENTI: Record<IdStrumento, Strumento> = {
  guitar: {
    nome: 'Chitarra', minHz: 60, maxHz: 1000, finestra: 4096, ogniMs: 60,
    accordature: [
      ['Standard', CHITARRA],
      ['Mezzo tono sotto', giu(CHITARRA, 1)],
      ['Un tono sotto', giu(CHITARRA, 2)],
      ['Drop D', [38, 45, 50, 55, 59, 64]],
      ['Drop C', [36, 43, 48, 53, 57, 62]],
      ['Open G', [38, 43, 50, 55, 59, 62]],
      ['Open D', [38, 45, 50, 54, 57, 62]],
      ['Open E', [40, 47, 52, 56, 59, 64]],
      ['DADGAD', [38, 45, 50, 55, 57, 62]],
    ],
  },
  bass4: {
    nome: 'Basso 4 corde', minHz: 27, maxHz: 450, finestra: 8192, ogniMs: 110,
    accordature: [['Standard', BASSO4], ['Mezzo tono sotto', giu(BASSO4, 1)], ['Drop D', [26, 33, 38, 43]]],
  },
  bass5: {
    nome: 'Basso 5 corde', minHz: 27, maxHz: 450, finestra: 8192, ogniMs: 110,
    accordature: [['Standard', BASSO5], ['Mezzo tono sotto', giu(BASSO5, 1)]],
  },
};
