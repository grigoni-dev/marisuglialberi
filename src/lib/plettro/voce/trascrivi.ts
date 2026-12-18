// Melody from the voice: pitch track → notes → quantized to the song's beat. Pure module.

import type { Campione } from './esercizi';
import type { NotaMelodia } from '../theory/harmony';

export interface OpzioniTrascrizione {
  bpm: number;
  /** Grid in beats: 0.5 = eighths. */
  griglia?: number;
  /** Shortest note kept, seconds. */
  minima?: number;
}

/**
 * Segments a pitch track into notes: runs of the same rounded pitch (after a 5-point median),
 * short gaps bridged, too-short blips dropped; then start and length snap to the grid.
 */
export function trascrivi(traccia: readonly Campione[], { bpm, griglia = 0.5, minima = 0.12 }: OpzioniTrascrizione): NotaMelodia[] {
  if (!traccia.length) return [];
  const t0 = traccia[0].t;
  // Median of 5 on the rounded pitch, silence kept as null.
  const tonde = traccia.map((c) => (c.midi === null ? null : Math.round(c.midi)));
  const liscia = tonde.map((v, i) => {
    if (v === null) return null;
    const vicini = tonde.slice(Math.max(0, i - 2), i + 3).filter((x): x is number => x !== null).sort((a, b) => a - b);
    return vicini[vicini.length >> 1];
  });
  // Runs of equal pitch.
  type Run = { midi: number; da: number; a: number };
  const run: Run[] = [];
  for (let i = 0; i < traccia.length; i++) {
    const m = liscia[i];
    const t = traccia[i].t - t0;
    const fine = i + 1 < traccia.length ? traccia[i + 1].t - t0 : t + 0.02;
    if (m === null) continue;
    const ultima = run[run.length - 1];
    if (ultima && ultima.midi === m && t - ultima.a < 0.09) ultima.a = fine;
    else run.push({ midi: m, da: t, a: fine });
  }
  const note = run.filter((r) => r.a - r.da >= minima);
  // Quantize.
  const battito = 60 / bpm;
  const out: NotaMelodia[] = [];
  for (const r of note) {
    const inizio = Math.round(r.da / battito / griglia) * griglia;
    const durata = Math.max(griglia, Math.round((r.a - r.da) / battito / griglia) * griglia);
    const prec = out[out.length - 1];
    if (prec && inizio < prec.inizio + prec.durata) {
      if (inizio <= prec.inizio) continue; // same slot: keep the first
      prec.durata = inizio - prec.inizio;
    }
    if (prec && prec.midi === r.midi && inizio === prec.inizio + prec.durata) { prec.durata += durata; continue; }
    out.push({ midi: r.midi, inizio, durata });
  }
  return out;
}

/** Lowest and highest note of a melody. */
export function estremi(m: readonly NotaMelodia[]): { basso: number; alto: number } | null {
  if (!m.length) return null;
  return { basso: Math.min(...m.map((n) => n.midi)), alto: Math.max(...m.map((n) => n.midi)) };
}
