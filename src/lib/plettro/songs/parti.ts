// Instrument parts of a song (bass line, riff, backing vocals, cajon notes): one text per section
// type, shown under that section's label for whoever plays that instrument. A part written for
// «Ritornello» shows at every chorus; the one for the whole song sits at the top.
import type { Canzone } from './canzone';

export const STRUMENTI = [
  { id: 'chitarra', nome: 'Chitarra' },
  { id: 'basso', nome: 'Basso' },
  { id: 'voce', nome: 'Voce e cori' },
  { id: 'percussioni', nome: 'Percussioni' },
  { id: 'ukulele', nome: 'Ukulele' },
  { id: 'tastiera', nome: 'Tastiera' },
] as const;
export type Strumento = (typeof STRUMENTI)[number]['id'];

/** By instrument, then by section key ('' = the whole song). */
export type Parti = Partial<Record<Strumento, Record<string, string>>>;

/** Key of the part that covers the whole song, shown at the top. */
export const TUTTA = '';

const SINONIMI: [RegExp, string][] = [
  [/^(?:intro|introduzione)$/, 'intro'],
  [/^(?:strofa|verse|strofe)$/, 'strofa'],
  [/^(?:pre-?rit\w*|pre-?chorus)$/, 'pre-ritornello'],
  [/^(?:rit|ritornello|chorus|refrain)$/, 'ritornello'],
  [/^(?:bridge|ponte|special)$/, 'bridge'],
  [/^(?:solo|assolo|strumentale|interludio)$/, 'strumentale'],
  [/^(?:outro|finale|coda|fine)$/, 'finale'],
];

const NOMI: Record<string, string> = {
  [TUTTA]: 'Tutta la canzone', intro: 'Intro', strofa: 'Strofa', 'pre-ritornello': 'Pre-ritornello',
  ritornello: 'Ritornello', bridge: 'Bridge', strumentale: 'Strumentale', finale: 'Finale',
};

/** Section key of a label ("Strofa 2:", "[Chorus]", "Rit.") or null if it isn't a section. */
export function chiaveSezione(etichetta: string): string | null {
  const parola = etichetta.toLowerCase().replace(/[[\]:.]/g, ' ').trim().split(/\s+/)[0] ?? '';
  for (const [re, chiave] of SINONIMI) if (re.test(parola)) return chiave;
  return null;
}

export const nomeSezione = (chiave: string) => NOMI[chiave] ?? chiave;

/** The section label of a song line, if it is one: a label comment or the start of a section. */
export function sezioneDi(r: Canzone['righe'][number]): string | null {
  if (r.tipo === 'commento') return chiaveSezione(r.testo);
  if (r.tipo === 'inizio' && r.sezione !== 'tab') return (r.etichetta && chiaveSezione(r.etichetta)) || (r.sezione === 'ritornello' ? 'ritornello' : r.sezione);
  return null;
}

/** The section types of a song, in order of first appearance, after «Tutta la canzone». */
export function sezioni(c: Canzone): string[] {
  const out = [TUTTA];
  for (const r of c.righe) {
    const k = sezioneDi(r);
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

const MAX = 4000;

/** Keep only known instruments and short texts: parts come from the band's database. */
export function pulisciParti(x: unknown): Parti {
  const out: Parti = {};
  if (!x || typeof x !== 'object') return out;
  for (const { id } of STRUMENTI) {
    const p = (x as Record<string, unknown>)[id];
    if (!p || typeof p !== 'object') continue;
    const sez: Record<string, string> = {};
    for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim() && k.length <= 40) sez[k] = v.slice(0, MAX);
    }
    if (Object.keys(sez).length) out[id] = sez;
  }
  return out;
}

/** The parts with one text changed; an empty text removes it. */
export function conParte(parti: Parti | undefined, strumento: Strumento, chiave: string, testo: string): Parti {
  const out = pulisciParti(parti);
  const sez = { ...(out[strumento] ?? {}) };
  if (testo.trim()) sez[chiave] = testo.replace(/\s+$/, '').slice(0, MAX);
  else delete sez[chiave];
  if (Object.keys(sez).length) out[strumento] = sez;
  else delete out[strumento];
  return out;
}

/** Instruments that have at least one part in this song. */
export const strumentiConParte = (parti: Parti | undefined) => STRUMENTI.filter((s) => parti?.[s.id] && Object.keys(parti[s.id]!).length);
