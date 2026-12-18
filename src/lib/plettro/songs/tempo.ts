// Tempo helpers for the auto-scroll: tap tempo and scroll speed from BPM.

/** Tap tempo: average of the last 4 intervals; a pause longer than 2 s starts over. */
export class BattitoATocco {
  private tocchi: number[] = [];
  tocca(ora: number): number | null {
    const ultimo = this.tocchi[this.tocchi.length - 1];
    if (ultimo !== undefined && ora - ultimo > 2000) this.tocchi = [];
    this.tocchi.push(ora);
    if (this.tocchi.length > 5) this.tocchi.shift();
    if (this.tocchi.length < 2) return null;
    const intervalli = this.tocchi.slice(1).map((t, i) => t - this.tocchi[i]);
    const medio = intervalli.reduce((a, b) => a + b, 0) / intervalli.length;
    return Math.round(Math.min(250, Math.max(30, 60000 / medio)));
  }
}

/** Pixels per second so that one line of `altezzaRiga` px passes every `battute` bars. */
export function velocitaDaBpm(bpm: number, battute: number, battitiPerBattuta: number, altezzaRiga: number): number {
  const secondiPerRiga = (battute * battitiPerBattuta * 60) / bpm;
  return altezzaRiga / secondiPerRiga;
}
