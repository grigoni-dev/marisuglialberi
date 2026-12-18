// Karaoke on the big screen: the song's lines without chords, and an estimate of when each word
// is sung, so a little sprite can hop from word to word. The line itself always comes from the
// stage phone; the estimate only paces the words inside it.
import type { Canzone } from './songs/canzone';

export interface RigaKaraoke {
  parole: string[];
  /** Only chords on it (intro, solo): nothing to sing. */
  strumentale: boolean;
  ritornello: boolean;
}

/**
 * One entry per lyric line, in the same order and count as the reader's lines (and the
 * follower's line numbers): text lines only, comments and blank lines left out.
 */
export function righeKaraoke(c: Canzone): RigaKaraoke[] {
  const out: RigaKaraoke[] = [];
  let ritornello = 0;
  for (const r of c.righe) {
    if (r.tipo === 'inizio' && r.sezione === 'ritornello') ritornello++;
    else if (r.tipo === 'fine' && r.sezione === 'ritornello') ritornello = Math.max(0, ritornello - 1);
    else if (r.tipo === 'testo') {
      const parole = r.pezzi.map((p) => p.testo).join('').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
      out.push({ parole, strumentale: parole.length === 0, ritornello: ritornello > 0 });
    }
  }
  return out;
}

/** Rough syllable count (vowel groups), at least 1: long words take longer to sing. */
export function sillabe(parola: string): number {
  return Math.max(1, (parola.toLowerCase().match(/[aeiouyàèéìíòóùú]+/g) ?? []).length);
}

/**
 * How long a line lasts, in seconds: `battute` bars of `battiti` beats at `bpm`.
 * Without BPM, a line every 4.5 seconds, an average sung pace.
 */
export function durataRiga(bpm: number | null | undefined, battute = 2, battiti = 4): number {
  if (!bpm || bpm < 30) return 4.5;
  return Math.min(20, Math.max(1.5, (battute * battiti * 60) / bpm));
}

/**
 * When each word starts, in seconds from the start of the line, by syllables. Words fill the
 * first 85% of the line: singers usually finish before the next one comes.
 */
export function tempiParole(parole: string[], durata: number): number[] {
  const pesi = parole.map(sillabe);
  const totale = pesi.reduce((a, b) => a + b, 0);
  const t: number[] = [];
  let acc = 0;
  for (const p of pesi) {
    t.push((acc / Math.max(1, totale)) * durata * 0.85);
    acc += p;
  }
  return t;
}

/** Index of the word being sung at second `t` of the line (−1 before the first). */
export function parolaAl(tempi: number[], t: number): number {
  let i = -1;
  while (i + 1 < tempi.length && tempi[i + 1] <= t) i++;
  return i;
}

/** The next line with something to sing after `i`, or −1. */
export function prossimaCantata(righe: RigaKaraoke[], i: number): number {
  for (let k = i + 1; k < righe.length; k++) if (!righe[k].strumentale) return k;
  return -1;
}
