// Personal song library in IndexedDB. Lyrics stay on this device only: nothing goes to a server.
import { leggiCanzone, scriviChordPro, type Canzone } from '../../../lib/plettro/songs/canzone';
import type { LivelloSemplifica } from '../../../lib/plettro/songs/simboli';
import type { IdTempo } from '../../../lib/plettro/audio/metronomo';
import type { NotaMelodia } from '../../../lib/plettro/theory/harmony';
import repertorio from '../../../data/repertorio.json';

export interface Brano {
  id: string;
  titolo: string;
  artista: string;
  /** The whole song in ChordPro, metadata included. */
  chordpro: string;
  preferita: boolean;
  trasporto: number;
  capo: number;
  semplifica: LivelloSemplifica;
  bpm: number | null;
  battute: number;
  battiti: number;
  /** Auto-scroll speed, px per second. */
  velocita: number;
  /** Phase 4, optional on older songs: meter and count-in bars before scrolling. */
  tempo?: IdTempo;
  conto?: 0 | 1 | 2;
  /** Melody range in the original key (MIDI), for the suggested key. */
  melodiaBasso?: number | null;
  melodiaAlto?: number | null;
  /** Melody transcribed from the voice (beats), for the range and the second voice. */
  melodia?: NotaMelodia[] | null;
  /** Came from the band's setlist (src/data/repertorio.json): title and artist only, lyrics added by hand. */
  repertorio?: boolean;
  creata: number;
  aggiornata: number;
}

/** Per-song settings inside a setlist: a stage note and the key of the night. */
export interface VoceScaletta {
  nota?: string;
  /** Transposition for this setlist only; null/absent = the song's own. */
  trasporto?: number | null;
}

export interface Scaletta {
  id: string;
  nome: string;
  brani: string[];
  /** By song id (phase 4, optional). */
  voci?: Record<string, VoceScaletta>;
  aggiornata: number;
}

const DB = 'plettro';
const BRANI = 'brani';
const SCALETTE = 'scalette';

export const nuovoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

let aperto: Promise<IDBDatabase | null> | null = null;
// Fallback when IndexedDB isn't available (very old browsers, some private modes): memory only.
const memoria = { [BRANI]: new Map<string, Brano>(), [SCALETTE]: new Map<string, Scaletta>() };
export let soloMemoria = false;

function apri(): Promise<IDBDatabase | null> {
  aperto ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore(BRANI, { keyPath: 'id' });
        r.result.createObjectStore(SCALETTE, { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => { soloMemoria = true; ok(null); };
    } catch {
      soloMemoria = true;
      ok(null);
    }
  });
  return aperto;
}

function richiesta<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}

async function tutti<T>(store: typeof BRANI | typeof SCALETTE): Promise<T[]> {
  const db = await apri();
  if (!db) return [...memoria[store].values()] as T[];
  return richiesta(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

async function scrivi<T extends { id: string }>(store: typeof BRANI | typeof SCALETTE, v: T): Promise<void> {
  const db = await apri();
  if (!db) { (memoria[store] as unknown as Map<string, T>).set(v.id, v); return; }
  await richiesta(db.transaction(store, 'readwrite').objectStore(store).put(v));
}

async function togli(store: typeof BRANI | typeof SCALETTE, id: string): Promise<void> {
  const db = await apri();
  if (!db) { memoria[store].delete(id); return; }
  await richiesta(db.transaction(store, 'readwrite').objectStore(store).delete(id));
}

export const elencoBrani = () => tutti<Brano>(BRANI);
export const elencoScalette = () => tutti<Scaletta>(SCALETTE);
export async function brano(id: string) {
  return (await elencoBrani()).find((b) => b.id === id) ?? null;
}
export async function scaletta(id: string) {
  return (await elencoScalette()).find((s) => s.id === id) ?? null;
}

export async function salvaBrano(b: Brano) {
  b.aggiornata = Date.now();
  await scrivi(BRANI, b);
  // Ask the browser not to evict the library under storage pressure (iOS especially).
  void navigator.storage?.persist?.().catch(() => undefined);
}
export async function salvaScaletta(s: Scaletta) {
  s.aggiornata = Date.now();
  await scrivi(SCALETTE, s);
}
export async function eliminaBrano(id: string) {
  await togli(BRANI, id);
  for (const s of await elencoScalette()) {
    if (s.brani.includes(id)) await salvaScaletta({ ...s, brani: s.brani.filter((x) => x !== id) });
  }
}
export const eliminaScaletta = (id: string) => togli(SCALETTE, id);

/** A new library entry from a parsed song. */
export function branoDa(c: Canzone): Brano {
  const ora = Date.now();
  return {
    id: nuovoId(), titolo: c.titolo || 'Senza titolo', artista: c.artista, chordpro: scriviChordPro(c),
    preferita: false, trasporto: 0, capo: c.capo, semplifica: 0, bpm: c.bpm, battute: 2, battiti: 4, velocita: 20,
    creata: ora, aggiornata: ora,
  };
}

export const canzoneDi = (b: Brano) => leggiCanzone(b.chordpro);

/** True when the song has no lyrics or chords yet (only its metadata). */
export const senzaTesto = (b: Brano) => !b.chordpro.replace(/\{[^}]*\}/g, '').trim();

const chiave = (titolo: string, artista: string) =>
  `${titolo}|${artista}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9|]+/g, '');

/**
 * Add the band's setlist to the library as title + artist entries, once per device.
 * `fatti` lists the songs already offered here: one deleted on purpose doesn't come back,
 * one added to repertorio.json later does. A song already in the library by title is skipped.
 * Returns the updated list.
 */
export async function caricaRepertorio(fatti: string[]): Promise<string[]> {
  const presenti = await elencoBrani();
  // Without IndexedDB the library lives in memory: offer the whole setlist again every time.
  const visti = new Set(soloMemoria ? [] : fatti);
  const mancanti = repertorio.filter((r) => !visti.has(chiave(r.titolo, r.artista)));
  if (!mancanti.length) return fatti;
  const titoli = new Set(presenti.map((b) => chiave(b.titolo, '')));
  for (const r of mancanti) {
    visti.add(chiave(r.titolo, r.artista));
    if (titoli.has(chiave(r.titolo, ''))) continue;
    const b = branoDa({ titolo: r.titolo, artista: r.artista, tonalita: null, capo: 0, bpm: null, righe: [] });
    b.repertorio = true;
    await scrivi(BRANI, b);
  }
  return [...visti];
}

/* ---------- Export and import ---------- */

export async function esportaTutto(): Promise<string> {
  return JSON.stringify({ formato: 'plettro', versione: 1, esportato: new Date().toISOString(), brani: await elencoBrani(), scalette: await elencoScalette() }, null, 2);
}

/** Import a JSON backup (newer copies win) or ChordPro/text files. Returns how many songs came in. */
export async function importaFile(file: File): Promise<number> {
  const testo = await file.text();
  if (/\.json$/i.test(file.name) || /^\s*\{\s*"formato"\s*:\s*"plettro"/.test(testo)) {
    const dati = JSON.parse(testo) as { formato?: string; brani?: Brano[]; scalette?: Scaletta[] };
    if (dati.formato !== 'plettro') throw new Error('Questo file JSON non è un backup di Plettro.');
    const esistenti = new Map((await elencoBrani()).map((b) => [b.id, b]));
    let n = 0;
    for (const b of dati.brani ?? []) {
      const e = esistenti.get(b.id);
      if (!e || e.aggiornata < b.aggiornata) { await scrivi(BRANI, b); n++; }
    }
    const sc = new Map((await elencoScalette()).map((s) => [s.id, s]));
    for (const s of dati.scalette ?? []) {
      const e = sc.get(s.id);
      if (!e || e.aggiornata < s.aggiornata) await scrivi(SCALETTE, s);
    }
    return n;
  }
  const c = leggiCanzone(testo);
  if (!c.titolo) c.titolo = file.name.replace(/\.(cho|chopro|chordpro|crd|pro|txt)$/i, '');
  await salvaBrano(branoDa(c));
  return 1;
}

export function scarica(nome: string, contenuto: string | Uint8Array, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenuto as BlobPart], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const nomeFile = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'canzone';
