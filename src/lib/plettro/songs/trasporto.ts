// Transposition of a whole song, capo suggestion, and the list of chords a song uses.
import { pc as pcNota } from '../theory/notes';
import { migliore, posizioni } from '../theory/voicings';
import type { Canzone, Pezzo } from './canzone';
import {
  leggiTonalita, nomeTonalita, semplifica, tipoPerDiagramma, trasponiSimbolo, trasponiTonalita,
  type LivelloSemplifica, type Simbolo, type Tonalita,
} from './simboli';

/** Key of the song: the {key} directive, otherwise guessed from the first chord. */
export function tonalitaDi(c: Canzone): Tonalita | null {
  const t = leggiTonalita(c.tonalita);
  if (t) return t;
  for (const r of c.righe) {
    if (r.tipo !== 'testo') continue;
    for (const p of r.pezzi) {
      if (p.accordo) return { pc: pcNota(p.accordo.radice), minore: /^(m(?!aj)|min|-)/.test(p.accordo.suffisso) };
    }
  }
  return null;
}

export interface Vista {
  /** Semitones the song is moved by (−11…+11). */
  trasporto: number;
  /** Capo fret: chords are shown as shapes, i.e. `capo` semitones lower than they sound. */
  capo: number;
  semplifica: LivelloSemplifica;
}

/**
 * The function that turns a written chord into the one to show:
 * transposed by (trasporto − capo), spelled for the key of the shapes, simplified.
 */
export function trasformatore(c: Canzone, v: Vista): (s: Simbolo) => Simbolo {
  const spostamento = v.trasporto - v.capo;
  const t = tonalitaDi(c) ?? { pc: 0, minore: false };
  const arrivo = trasponiTonalita(t, spostamento);
  return (s) => semplifica(trasponiSimbolo(s, spostamento, arrivo), v.semplifica);
}

/** Key the song sounds in, and the key of the shapes when a capo is on. */
export function tonalitaMostrate(c: Canzone, v: Vista, notazione: 'it' | 'en') {
  const t = tonalitaDi(c);
  if (!t) return null;
  return {
    suona: nomeTonalita(trasponiTonalita(t, v.trasporto), notazione),
    forme: v.capo ? nomeTonalita(trasponiTonalita(t, v.trasporto - v.capo), notazione) : null,
  };
}

/** Distinct chords of a song, in order of appearance. */
export function accordiUsati(c: Canzone): Simbolo[] {
  const visti = new Map<string, Simbolo>();
  for (const r of c.righe) {
    if (r.tipo !== 'testo') continue;
    for (const p of r.pezzi as Pezzo[]) {
      if (!p.accordo) continue;
      const k = `${pcNota(p.accordo.radice)}|${p.accordo.suffisso}|${p.accordo.basso ? pcNota(p.accordo.basso) : ''}`;
      if (!visti.has(k)) visti.set(k, p.accordo);
    }
  }
  return [...visti.values()];
}

export interface Proposta {
  capo: number;
  barre: number;
  /** Key of the shapes with this capo. */
  forme: string;
  /** Barre +2, no shape +3, no open string +1, plus a little per capo fret. */
  costo: number;
}

/**
 * Capo positions 0–7 ranked by how many barre chords (or chords without a comfortable shape) remain.
 * Ties go to the lower capo.
 */
export function proponiCapo(c: Canzone, trasporto: number, notazione: 'it' | 'en' = 'it'): Proposta[] {
  const accordi = accordiUsati(c);
  const t = tonalitaDi(c);
  if (!accordi.length || !t) return [];
  const out: Proposta[] = [];
  for (let capo = 0; capo <= 7; capo++) {
    let costo = 0;
    let barre = 0;
    for (const a of accordi) {
      const p = pcNota(a.radice) + trasporto - capo;
      const best = migliore(posizioni(((p % 12) + 12) % 12, tipoPerDiagramma(a).id));
      if (!best) { costo += 3; barre++; continue; }
      if (best.barre) { costo += 2; barre++; } else if (!best.tasti.includes(0)) costo += 1;
    }
    out.push({ capo, barre, costo: costo + capo * 0.05, forme: nomeTonalita(trasponiTonalita(t, trasporto - capo), notazione) });
  }
  return out.sort((a, b) => a.costo - b.costo);
}
