// The band's shared songbook: the database is the source, this device keeps a copy for the stage.
// Pure sync logic, with the local library and the database passed in (tested with fakes).
//
// Rules:
// - Every change made while signed in goes into a queue ("b:id", "b-:id", "s:id", "s-:id") that
//   survives reloads. The queue is sent first, in order; a network error stops it and keeps the rest.
// - Then the device mirrors the database: new and changed rows are copied in, local copies of rows
//   deleted by someone else are removed. Items still waiting in the queue are left alone.
// - Last write wins. Favourites stay personal: they never leave the device.
import type { Brano, Scaletta } from './archivio';

export interface RigaBrano {
  id: string;
  titolo: string;
  artista: string;
  dati: Record<string, unknown>;
  creata?: string;
  aggiornata?: string;
  aggiornata_da?: string | null;
}

export interface RigaScaletta {
  id: string;
  nome: string;
  brani: string[];
  voci: Record<string, unknown>;
  creata?: string;
  aggiornata?: string;
  aggiornata_da?: string | null;
}

export interface Locale {
  brani(): Promise<Brano[]>;
  scalette(): Promise<Scaletta[]>;
  scriviBrano(b: Brano): Promise<void>;
  scriviScaletta(s: Scaletta): Promise<void>;
  togliBrano(id: string): Promise<void>;
  togliScaletta(id: string): Promise<void>;
}

export interface Remoto {
  brani(): Promise<RigaBrano[]>;
  scalette(): Promise<RigaScaletta[]>;
  salvaBrano(r: RigaBrano): Promise<void>;
  salvaScaletta(r: RigaScaletta): Promise<void>;
  eliminaBrano(id: string): Promise<void>;
  eliminaScaletta(id: string): Promise<void>;
}

/** Fields that stay on this device or live in their own columns. */
const SOLO_QUI = new Set(['id', 'titolo', 'artista', 'preferita', 'remota', 'creata', 'aggiornata', 'modificataDa']);

export function rigaDaBrano(b: Brano): RigaBrano {
  const dati: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(b)) if (!SOLO_QUI.has(k) && v !== undefined) dati[k] = v;
  return { id: b.id, titolo: b.titolo.slice(0, 200) || 'Senza titolo', artista: b.artista.slice(0, 200), dati };
}

const ms = (t: string | undefined, riserva: number) => (t ? Date.parse(t) || riserva : riserva);

export function branoDaRiga(r: RigaBrano, preferita = false): Brano {
  const ora = Date.now();
  const d = r.dati as Partial<Brano>;
  return {
    trasporto: 0, capo: 0, semplifica: 0, bpm: null, battute: 2, battiti: 4, velocita: 20,
    ...d,
    chordpro: typeof d.chordpro === 'string' ? d.chordpro : '',
    id: r.id, titolo: r.titolo, artista: r.artista, preferita, remota: true,
    creata: ms(r.creata, ora), aggiornata: ms(r.aggiornata, ora), modificataDa: r.aggiornata_da ?? null,
  };
}

export const rigaDaScaletta = (s: Scaletta): RigaScaletta => ({
  id: s.id, nome: s.nome.slice(0, 120) || 'Scaletta', brani: s.brani, voci: (s.voci ?? {}) as Record<string, unknown>,
});

export const scalettaDaRiga = (r: RigaScaletta): Scaletta => ({
  id: r.id, nome: r.nome, brani: r.brani ?? [], voci: (r.voci ?? {}) as Scaletta['voci'],
  aggiornata: ms(r.aggiornata, Date.now()), remota: true, modificataDa: r.aggiornata_da ?? null,
});

/** Add a change to the queue: the newest entry for an item replaces older ones. */
export function accoda(coda: string[], tipo: 'b' | 's', id: string, elimina = false): string[] {
  const senza = coda.filter((x) => x.slice(x.indexOf(':') + 1) !== id || x[0] !== tipo);
  return [...senza, `${tipo}${elimina ? '-' : ''}:${id}`];
}

const idDi = (voce: string) => voce.slice(voce.indexOf(':') + 1);

export interface Esito {
  coda: string[];
  /** Changes sent, and items copied in or removed from this device. */
  inviate: number;
  ricevute: number;
  /** The queue could not be emptied (usually: no network). */
  inSospeso: boolean;
}

/** Same-title, still empty setlist songs on this device, now that the band's copy exists. */
const titolo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export async function sincronizza(locale: Locale, remoto: Remoto, codaIniziale: string[]): Promise<Esito> {
  let coda = [...codaIniziale];
  let inviate = 0;
  // 1. Send the queue. A setlist takes its songs along, so nobody gets a setlist with holes.
  const brani = new Map((await locale.brani()).map((b) => [b.id, b]));
  const scalette = new Map((await locale.scalette()).map((s) => [s.id, s]));
  for (const s of coda.filter((x) => x.startsWith('s:')).map((x) => scalette.get(idDi(x)))) {
    for (const id of s?.brani ?? []) {
      const b = brani.get(id);
      if (b && !b.remota && !coda.includes(`b:${id}`)) coda = [`b:${id}`, ...coda];
    }
  }
  try {
    while (coda.length) {
      const voce = coda[0];
      const id = idDi(voce);
      if (voce.startsWith('b:')) {
        const b = brani.get(id);
        if (b) {
          await remoto.salvaBrano(rigaDaBrano(b));
          await locale.scriviBrano({ ...b, remota: true });
          brani.set(id, { ...b, remota: true });
        }
      } else if (voce.startsWith('s:')) {
        const s = scalette.get(id);
        if (s) {
          await remoto.salvaScaletta(rigaDaScaletta(s));
          await locale.scriviScaletta({ ...s, remota: true });
        }
      } else if (voce.startsWith('b-:')) await remoto.eliminaBrano(id);
      else if (voce.startsWith('s-:')) await remoto.eliminaScaletta(id);
      coda = coda.slice(1);
      inviate++;
    }
  } catch {
    return { coda, inviate, ricevute: 0, inSospeso: true };
  }

  // 2. Mirror the database.
  const [rb, rs] = await Promise.all([remoto.brani(), remoto.scalette()]);
  let ricevute = 0;
  const remotiB = new Set(rb.map((r) => r.id));
  const titoliRemoti = new Set(rb.map((r) => titolo(r.titolo)));
  for (const r of rb) {
    const qui = brani.get(r.id);
    const nuovo = branoDaRiga(r, qui?.preferita ?? false);
    if (!qui || !qui.remota || qui.aggiornata !== nuovo.aggiornata || qui.modificataDa !== nuovo.modificataDa) {
      await locale.scriviBrano(nuovo);
      ricevute++;
    }
  }
  for (const b of brani.values()) {
    const viaDaRemoto = b.remota && !remotiB.has(b.id);
    // The setlist titles added on this device before signing in: the band's copy replaces them.
    const doppione = !b.remota && b.repertorio && !b.chordpro.replace(/\{[^}]*\}/g, '').trim() && titoliRemoti.has(titolo(b.titolo));
    if (viaDaRemoto || doppione) { await locale.togliBrano(b.id); ricevute++; }
  }
  const remotiS = new Set(rs.map((r) => r.id));
  for (const r of rs) {
    const qui = scalette.get(r.id);
    const nuova = scalettaDaRiga(r);
    if (!qui || !qui.remota || qui.aggiornata !== nuova.aggiornata) { await locale.scriviScaletta(nuova); ricevute++; }
  }
  for (const s of scalette.values()) {
    if (s.remota && !remotiS.has(s.id)) { await locale.togliScaletta(s.id); ricevute++; }
  }
  return { coda, inviate, ricevute, inSospeso: false };
}
