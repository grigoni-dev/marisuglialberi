// App state, saved in localStorage under "plettro". Reads and writes never throw.
import type { IdAccordo } from '../../lib/plettro/theory/chords';
import type { Modo } from '../../lib/plettro/theory/diatonic';
import type { Notazione } from '../../lib/plettro/theory/notes';
import type { IdScala } from '../../lib/plettro/theory/scales';
import type { IdStrumento } from '../../lib/plettro/tuner/tunings';
import type { IdTempo, Suddivisione } from '../../lib/plettro/audio/metronomo';
import { estensioneValida, type Estensione } from '../../lib/plettro/voce/estensione';
import type { Programma } from '../../lib/plettro/voce/esercizi';
import { GUIDATI, pulisciStorico, type EsitoRiscaldamento } from '../../lib/plettro/voce/guidato';

import { pulisci, type Personali } from './canzoni/personali';
import { STRUMENTI, type Strumento } from '../../lib/plettro/songs/parti';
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
  /** Metronome settings. */
  metro: { bpm: number; tempo: IdTempo; accento: boolean; sudd: Suddivisione; conto: 0 | 1 | 2; voce: boolean; volume: number };
  /** Voice: current range, its history, saved warm-up programmes, exercise settings. */
  estensione: Estensione | null;
  storico: Estensione[];
  programmi: Programma[];
  /** Guided warm-up: past results and the longest held note (seconds). */
  vrisc: EsitoRiscaldamento[];
  vrecord: number;
  vbpm: number;
  vschema: string;
  vfrase: string;
  vtipo: string;
  vvol: { melodia: number; accompagnamento: number };
  /** Reader: keep the metronome clicking while scrolling. */
  cclic: boolean;
  /** Reader: the instrument this person plays (their part shows in the lyrics), and chords for the voice. */
  strumento: Strumento | '';
  accordiVoce: boolean;
  /** Setlist songs already added to the library on this device (see caricaRepertorio). */
  repertorio: string[];
  /** The band's songbook on this device: who is signed in, member names, changes not sent yet, last sync. */
  band: { userId: string; nome: string } | null;
  bandNomi: Record<string, string>;
  /** This member is the band's admin (restores versions, deletes anyone's notes). */
  bandAdmin: boolean;
  coda: string[];
  /** Personal settings by song id (capo, simplification, speed, text size), and the ids not sent yet. */
  mie: Record<string, Personali>;
  mieCoda: string[];
  bandOra: number;
}

const CHIAVE = 'plettro';

export const S: Stato = {
  nota: 'it', root: 0, type: 'maj', sroot: 9, scale: 'pmin', kroot: 0, kmode: 'major', sev: false,
  lab: 'deg', slab: 'deg', inst: 'guitar', tun: 0, a4: 440, chrom: false, lock: false, done: [], shape: -1,
  dim: 20, cschede: 'brani', csolopref: false,
  metro: { bpm: 100, tempo: '4/4', accento: true, sudd: 1, conto: 1, voce: false, volume: 0.8 },
  estensione: null, storico: [], programmi: [], vrisc: [], vrecord: 0, vbpm: 80, vschema: 'triade', vfrase: 'pop', vtipo: 'intelligente',
  vvol: { melodia: 0.8, accompagnamento: 0.5 }, cclic: false, repertorio: [], strumento: '', accordiVoce: false,
  band: null, bandNomi: {}, bandAdmin: false, coda: [], bandOra: 0, mie: {}, mieCoda: [],
};
const PREDEFINITO_METRO = { ...S.metro };

try {
  const salvato = JSON.parse(localStorage.getItem(CHIAVE) ?? '{}');
  if (salvato && typeof salvato === 'object') Object.assign(S, salvato);
  S.sev = Boolean(S.sev);
  S.a4 = Math.min(450, Math.max(430, Number(S.a4) || 440));
  S.dim = Math.min(40, Math.max(14, Number(S.dim) || 20));
  S.metro = { ...PREDEFINITO_METRO, ...(S.metro ?? {}) };
  if (!estensioneValida(S.estensione)) S.estensione = null;
  if (!Array.isArray(S.storico)) S.storico = [];
  if (!Array.isArray(S.programmi)) S.programmi = [];
  // Programmes keep only known exercises (old ones had the same ids).
  S.programmi = S.programmi
    .map((p) => ({ ...p, passi: Array.isArray(p?.passi) ? p.passi.filter((x) => GUIDATI.some((g) => g.id === x?.esercizio) && Number(x.minuti) > 0) : [] }))
    .filter((p) => typeof p.id === 'string' && typeof p.nome === 'string' && p.passi.length);
  S.vrisc = pulisciStorico(S.vrisc);
  S.vrecord = Math.max(0, Number(S.vrecord) || 0);
  if (!Array.isArray(S.repertorio)) S.repertorio = [];
  if (!Array.isArray(S.coda)) S.coda = [];
  if (!S.band || typeof S.band.userId !== 'string') S.band = null;
  if (!S.bandNomi || typeof S.bandNomi !== 'object') S.bandNomi = {};
  S.bandAdmin = Boolean(S.bandAdmin);
  S.mie = Object.fromEntries(Object.entries(S.mie && typeof S.mie === 'object' ? S.mie : {}).map(([k, v]) => [k, pulisci(v)]));
  if (!Array.isArray(S.mieCoda)) S.mieCoda = [];
  if (!STRUMENTI.some((x) => x.id === S.strumento)) S.strumento = '';
  S.accordiVoce = Boolean(S.accordiVoce);
  S.vvol = Object.assign({ melodia: 0.8, accompagnamento: 0.5 }, S.vvol);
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
