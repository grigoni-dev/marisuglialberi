// What changed between two versions of a song, in words a musician reads at a glance.
// Pure module, no DOM.

import { STRUMENTI } from './parti';

export interface Versione {
  titolo: string;
  artista: string;
  dati: Record<string, unknown>;
}

const CAMPI: readonly [string, string][] = [
  ['capo', 'Capotasto'],
  ['trasporto', 'Trasporto'],
  ['semplifica', 'Semplificazione'],
  ['bpm', 'BPM'],
  ['tempo', 'Tempo'],
  ['battute', 'Battute di conto'],
  ['battiti', 'Battiti per battuta'],
  ['conto', 'Conto'],
  ['velocita', 'Velocità di scorrimento'],
];

const valore = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v));

/** Lines removed and added, as multisets (order changes alone don't count). */
export function righeCambiate(a: string, b: string): { tolte: number; aggiunte: number } {
  const conta = (s: string) => {
    const m = new Map<string, number>();
    for (const r of s.split('\n').map((x) => x.trimEnd()).filter((x) => x.trim())) m.set(r, (m.get(r) ?? 0) + 1);
    return m;
  };
  const ma = conta(a);
  const mb = conta(b);
  let tolte = 0;
  let aggiunte = 0;
  for (const [r, n] of ma) tolte += Math.max(0, n - (mb.get(r) ?? 0));
  for (const [r, n] of mb) aggiunte += Math.max(0, n - (ma.get(r) ?? 0));
  return { tolte, aggiunte };
}

const righe = (n: number, cosa: string) => `${n} ${n === 1 ? 'riga' : 'righe'} ${cosa}${n === 1 ? 'a' : 'e'}`;

/** The changes from `prima` to `dopo`, one short sentence each. Empty when they are the same. */
export function differenze(prima: Versione, dopo: Versione): string[] {
  const out: string[] = [];
  if (prima.titolo !== dopo.titolo) out.push(`Titolo: «${prima.titolo}» → «${dopo.titolo}»`);
  if (prima.artista !== dopo.artista) out.push(`Artista: ${valore(prima.artista)} → ${valore(dopo.artista)}`);
  const a = prima.dati ?? {};
  const b = dopo.dati ?? {};
  const testoA = typeof a.chordpro === 'string' ? a.chordpro : '';
  const testoB = typeof b.chordpro === 'string' ? b.chordpro : '';
  if (testoA !== testoB) {
    const { tolte, aggiunte } = righeCambiate(testoA, testoB);
    const parti = [tolte ? righe(tolte, 'tolt') : '', aggiunte ? righe(aggiunte, 'aggiunt') : ''].filter(Boolean);
    out.push(`Testo e accordi: ${parti.length ? parti.join(', ') : 'spazi e ordine'}`);
  }
  for (const [k, nome] of CAMPI) {
    if (JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null)) out.push(`${nome}: ${valore(a[k])} → ${valore(b[k])}`);
  }
  const pa = (a.parti ?? {}) as Record<string, unknown>;
  const pb = (b.parti ?? {}) as Record<string, unknown>;
  const strumenti = STRUMENTI.filter((s) => JSON.stringify(pa[s.id] ?? null) !== JSON.stringify(pb[s.id] ?? null)).map((s) => s.nome.toLowerCase());
  if (strumenti.length) out.push(`Parti: ${strumenti.join(', ')}`);
  if (JSON.stringify(a.melodia ?? null) !== JSON.stringify(b.melodia ?? null)) out.push('Melodia trascritta');
  const note = new Set(['chordpro', 'parti', 'melodia', ...CAMPI.map(([k]) => k)]);
  const altre = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !note.has(k) && JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
  if (altre.length) out.push('Altre impostazioni');
  return out;
}
