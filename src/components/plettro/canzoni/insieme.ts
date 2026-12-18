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
}

/**
 * The song to go to, if any: the most recent choice of another device, newer than the last one
 * this device made or followed, and on a song of the setlist.
 */
export function daSeguire(posti: Posto[], io: Posto, brani: readonly string[]): Posto | null {
  let meglio: Posto | null = null;
  for (const p of posti) {
    if (p.chi === io.chi || p.dal <= io.dal || !brani.includes(p.brano)) continue;
    if (!meglio || p.dal > meglio.dal) meglio = p;
  }
  return meglio && meglio.brano !== io.brano ? meglio : null;
}

/** Who else is on stage with this setlist: names, once each, in a steady order. */
export function compagni(posti: Posto[], io: Posto): string[] {
  const nomi = new Set<string>();
  for (const p of posti) if (p.chi !== io.chi && p.utente !== io.utente && p.nome) nomi.add(p.nome);
  return [...nomi].sort((a, b) => a.localeCompare(b, 'it'));
}

/** "con Celi", "con Celi e Coraz", "con Celi, Coraz e Chambers". */
export function elencoNomi(nomi: string[]): string {
  if (nomi.length < 2) return nomi[0] ?? '';
  return `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`;
}
