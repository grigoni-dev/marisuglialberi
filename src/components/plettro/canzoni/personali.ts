// Personal settings in the band's songbook: the key is the band's, but capo, chord simplification,
// scroll speed and text size are each member's own, per song. They live on the member's account
// (plettro_impostazioni) with a copy on the device. Pure logic, tested with fakes.
//
// Rules:
// - A personal value exists only once the member changed it; until then the song's own value
//   (capo, simplification, speed) is the starting point, so the song's capo works as a suggestion.
// - Changed settings go in a queue of song ids, sent once that song is in the database. Then the
//   device copies the account's settings, except those still waiting to go.
import type { LivelloSemplifica } from '../../../lib/plettro/songs/simboli';
import type { Brano } from './archivio';

export interface Personali {
  capo?: number;
  semplifica?: LivelloSemplifica;
  velocita?: number;
  dim?: number;
}

/** Song fields that each member sets for themselves when signed in. */
export const CAMPI = ['capo', 'semplifica', 'velocita'] as const;
type Campo = (typeof CAMPI)[number];

const intero = (x: unknown, min: number, max: number) =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : undefined;

/** Keep only valid values: what comes from the database or the device is not trusted blindly. */
export function pulisci(x: unknown): Personali {
  const d = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const p: Personali = {
    capo: intero(d.capo, 0, 11),
    semplifica: intero(d.semplifica, 0, 2) as LivelloSemplifica | undefined,
    velocita: intero(d.velocita, 4, 120),
    dim: intero(d.dim, 14, 40),
  };
  for (const k of Object.keys(p) as (keyof Personali)[]) if (p[k] === undefined) delete p[k];
  return p;
}

/** The song as this member sees it: a copy with their own values on top. */
export function applica(b: Brano, p: Personali | undefined): Brano {
  const v = { ...b };
  for (const k of CAMPI) if (p?.[k] !== undefined) (v as Record<Campo, unknown>)[k] = p[k];
  return v;
}

/**
 * Split what the member changed in the reader: personal fields go to their settings, the song keeps
 * its own values. A field becomes personal when it differs from the song's or already was personal.
 */
export function separa(vista: Brano, originale: Brano, prima: Personali | undefined) {
  const personali: Personali = { ...(prima ?? {}) };
  const brano = { ...vista };
  for (const k of CAMPI) {
    if (vista[k] !== originale[k] || prima?.[k] !== undefined) (personali as Record<Campo, unknown>)[k] = vista[k];
    (brano as Record<Campo, unknown>)[k] = originale[k];
  }
  const cambiate = CAMPI.some((k) => personali[k] !== prima?.[k]);
  return { brano, personali, cambiate };
}

/** Did anything the band shares change? (Not the personal fields, not the save time.) */
export function cambiataPerLaBand(a: Brano, b: Brano) {
  const neutro = (x: Brano) => JSON.stringify({ ...x, aggiornata: 0, preferita: false });
  return neutro(a) !== neutro(b);
}

export interface RigaImpostazioni {
  brano_id: string;
  dati: Personali;
}

export interface RemotoPersonali {
  /** This member's settings (the database shows each member only their own). */
  tutte(): Promise<RigaImpostazioni[]>;
  salva(righe: RigaImpostazioni[]): Promise<void>;
}

export interface EsitoPersonali {
  coda: string[];
  /** Settings from the account, by song id (the queued ones left out). */
  ricevute: Record<string, Personali>;
  inSospeso: boolean;
}

/**
 * Send the queued settings of songs already in the database (`inBand`), keep those of songs still
 * only on this device (`qui`), drop the rest, then read the account's settings.
 */
export async function sincronizzaPersonali(
  mie: Record<string, Personali>, coda: string[], inBand: Set<string>, qui: Set<string>, r: RemotoPersonali,
): Promise<EsitoPersonali> {
  const pronte = coda.filter((id) => inBand.has(id) && mie[id]);
  const resta = coda.filter((id) => !inBand.has(id) && qui.has(id));
  try {
    if (pronte.length) await r.salva(pronte.map((id) => ({ brano_id: id, dati: pulisci(mie[id]) })));
  } catch {
    return { coda, ricevute: {}, inSospeso: true };
  }
  const ricevute: Record<string, Personali> = {};
  try {
    for (const riga of await r.tutte()) if (!resta.includes(riga.brano_id)) ricevute[riga.brano_id] = pulisci(riga.dati);
  } catch {
    return { coda: resta, ricevute: {}, inSospeso: true };
  }
  return { coda: resta, ricevute, inSospeso: false };
}
