// Live setlist: every phone on stage says which song it's on and since when it chose it.
// The most recent choice made by hand wins and the others follow, unless they've unhooked.
// Pure logic, so it's tested without a network.

export interface Posto {
  /** One per device (the same member can have a phone and a tablet). */
  chi: string;
  utente: string;
  nome: string;
  brano: string;
  /** When this song was chosen by hand (ms), or the time of the choice being followed. 0 = never chose. */
  dal: number;
  /** The karaoke screen: it follows and never leads. */
  schermo?: boolean;
  /** Line being played on this song (listening or a tap), and when it got there. Never lyrics. */
  riga?: number;
  rigaDal?: number;
}

/**
 * The song to go to, if any: the most recent choice of another device, newer than the last one
 * this device made or followed, and on a song of the setlist.
 */
export function daSeguire(posti: Posto[], io: Posto, brani: readonly string[]): Posto | null {
  let meglio: Posto | null = null;
  for (const p of posti) {
    if (p.chi === io.chi || p.schermo || p.dal <= io.dal || !brani.includes(p.brano)) continue;
    if (!meglio || p.dal > meglio.dal) meglio = p;
  }
  return meglio && meglio.brano !== io.brano ? meglio : null;
}

/** Who else is on stage with this setlist: names, once each, in a steady order. */
export function compagni(posti: Posto[], io: Posto): string[] {
  const nomi = new Set<string>();
  for (const p of posti) if (p.chi !== io.chi && !p.schermo && p.utente !== io.utente && p.nome) nomi.add(p.nome);
  return [...nomi].sort((a, b) => a.localeCompare(b, 'it'));
}

/** "con Celi", "con Celi e Coraz", "con Celi, Coraz e Chambers". */
export function elencoNomi(nomi: string[]): string {
  if (nomi.length < 2) return nomi[0] ?? '';
  return `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`;
}

/** Is a karaoke screen following this setlist? */
export function conSchermo(posti: Posto[]): boolean {
  return posti.some((p) => p.schermo);
}

/**
 * Song for the karaoke screen: the band's latest choice; before anyone has chosen, the song the
 * phones are on (the most recent among them).
 */
export function branoPerSchermo(posti: Posto[], io: Posto, brani: readonly string[]): string | null {
  const scelto = daSeguire(posti, io, brani);
  if (scelto) return scelto.brano;
  if (io.brano) return null;
  const palco = posti.filter((p) => !p.schermo && brani.includes(p.brano)).sort((a, b) => b.dal - a.dal)[0];
  return palco?.brano ?? null;
}

/** The line the band is on in `brano`: the most recent one sent by a phone on that song. */
export function rigaDa(posti: Posto[], brano: string): { riga: number; dal: number } | null {
  let meglio: { riga: number; dal: number } | null = null;
  for (const p of posti) {
    if (p.schermo || p.brano !== brano || p.riga === undefined || p.riga < 0 || !p.rigaDal) continue;
    if (!meglio || p.rigaDal > meglio.dal) meglio = { riga: p.riga, dal: p.rigaDal };
  }
  return meglio;
}
