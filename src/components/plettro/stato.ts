// App state, saved in localStorage under "plettro". Reads and writes never throw.
import type { IdAccordo } from '../../lib/plettro/theory/chords';
import type { Modo } from '../../lib/plettro/theory/diatonic';
import type { Notazione } from '../../lib/plettro/theory/notes';
import type { IdScala } from '../../lib/plettro/theory/scales';
import type { IdStrumento } from '../../lib/plettro/tuner/tunings';

export interface Stato {
  nota: Notazione;
  root: number;
  type: IdAccordo;
  sroot: number;
  scale: IdScala;
  kroot: number;
  kmode: Modo;
  sev: boolean;
  lab: 'deg' | 'note';
  slab: 'deg' | 'note';
  inst: IdStrumento;
  tun: number;
  a4: number;
  chrom: boolean;
  lock: boolean;
  done: number[];
  shape: number;
  /** Songs: text size in px, library tab, favourites filter. */
  dim: number;
  cschede: 'brani' | 'scalette';
  csolopref: boolean;
}

const CHIAVE = 'plettro';

export const S: Stato = {
  nota: 'it', root: 0, type: 'maj', sroot: 9, scale: 'pmin', kroot: 0, kmode: 'major', sev: false,
  lab: 'deg', slab: 'deg', inst: 'guitar', tun: 0, a4: 440, chrom: false, lock: false, done: [], shape: -1,
  dim: 20, cschede: 'brani', csolopref: false,
};

try {
  const salvato = JSON.parse(localStorage.getItem(CHIAVE) ?? '{}');
  if (salvato && typeof salvato === 'object') Object.assign(S, salvato);
  S.sev = Boolean(S.sev);
  S.a4 = Math.min(450, Math.max(430, Number(S.a4) || 440));
  S.dim = Math.min(40, Math.max(14, Number(S.dim) || 20));
} catch {
  // Unreadable or blocked storage: keep the defaults.
}

export function salva() {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(S));
  } catch {
    // Private mode or full storage: the app keeps working without memory.
  }
}
