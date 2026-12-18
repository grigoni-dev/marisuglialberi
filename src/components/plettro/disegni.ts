// SVG drawings as strings: chord diagrams, the full neck, the semitone ladder.
import type { Tono } from '../../lib/plettro/theory/chords';
import { coloreGrado, famiglia, mod, nomeIntervallo, nomeNota, type Notazione } from '../../lib/plettro/theory/notes';
import { ACCORDATURA_STANDARD, type Posizione } from '../../lib/plettro/theory/voicings';

const GTR = ACCORDATURA_STANDARD;

/** Text colour on a degree dot: the fifth's neutral dot takes the ground colour, the others white. */
const suColore = (grado: number) => (famiglia(grado) === 'quinta' ? 'var(--p-fondo)' : '#fff');

const mappa = (T: readonly Tono[]) => {
  const m = new Map<number, Tono>();
  for (const t of T) if (!m.has(t.pc)) m.set(t.pc, t);
  return m;
};

export function diagramma(p: Posizione, T: readonly Tono[], notazione: Notazione, etichetta: string): string {
  const m = mappa(T);
  const premuti = p.tasti.filter((f) => f > 0);
  const max = premuti.length ? Math.max(...premuti) : 0;
  const inizio = max <= 4 ? 1 : Math.min(...premuti);
  const x = (i: number) => 29 + i * 18;
  const y = (r: number) => 34 + r * 24;
  const nomi = p.tasti.map((f, i) => (f < 0 ? 'muta' : nomeNota(m.get(mod(GTR[i] + f, 12))!.nota, notazione))).join(', ');
  // Long names (Sol♯, Fa♯…) don't fit 18px apart: stagger them on two rows.
  const lunghi = p.tasti.some((f, i) => f >= 0 && nomeNota(m.get(mod(GTR[i] + f, 12))!.nota, notazione).length > 2);
  let s = `<svg width="136" height="186" viewBox="0 0 136 186" role="img" aria-label="${etichetta}: ${nomi}">`;
  for (let r = 0; r <= 5; r++) {
    const capo = r === 0 && inizio === 1;
    s += `<line x1="${x(0)}" x2="${x(5)}" y1="${y(r)}" y2="${y(r)}" stroke="currentColor" stroke-opacity="${capo ? 1 : 0.35}" stroke-width="${capo ? 5 : 1.4}"/>`;
  }
  for (let i = 0; i < 6; i++) s += `<line x1="${x(i)}" x2="${x(i)}" y1="${y(0)}" y2="${y(5)}" stroke="currentColor" stroke-opacity=".6" stroke-width="${1.8 - i * 0.15}"/>`;
  if (inizio > 1) s += `<text x="${x(0) - 12}" y="${y(0) + 16}" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">${inizio}</text>`;
  p.tasti.forEach((f, i) => {
    if (f < 0) {
      s += `<path d="M${x(i) - 4} 13l8 8M${x(i) + 4} 13l-8 8" stroke="currentColor" stroke-opacity=".6" stroke-width="2"/>`;
      return;
    }
    const t = m.get(mod(GTR[i] + f, 12))!;
    if (f === 0) {
      s += `<circle cx="${x(i)}" cy="17" r="6" fill="none" stroke="${coloreGrado(t.grado)}" stroke-width="2.6"/>`;
    } else {
      const cy = y(f - inizio) + 12;
      s += `<circle cx="${x(i)}" cy="${cy}" r="9" fill="${coloreGrado(t.grado)}"/><text x="${x(i)}" y="${cy + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${suColore(t.grado)}">${t.etichetta}</text>`;
    }
    s += `<text x="${x(i)}" y="${y(5) + (lunghi && i % 2 ? 27 : 15)}" text-anchor="middle" font-size="9.5" fill="currentColor">${nomeNota(t.nota, notazione)}</text>`;
  });
  return s + '</svg>';
}

/** Full neck, frets 0–15, with the tones marked; `evidenza` highlights one shape. */
export function manico(T: readonly Tono[], etichette: 'deg' | 'note', notazione: Notazione, evidenza: number[] | null): string {
  const m = mappa(T);
  const W = 820, X0 = 40, FW = (W - X0 - 10) / 15, Y0 = 22, SH = 28;
  const x = (f: number) => (f === 0 ? X0 - 18 : X0 + (f - 0.5) * FW);
  const y = (i: number) => Y0 + (5 - i) * SH;
  let s = `<svg viewBox="0 0 ${W} ${Y0 + 5 * SH + 34}" role="img" aria-label="Manico della chitarra, tasti da 0 a 15">`;
  s += `<rect x="${X0}" y="${Y0 - 8}" width="${W - X0 - 10}" height="${5 * SH + 16}" fill="var(--p-manico)"/>`;
  for (const f of [3, 5, 7, 9, 15]) s += `<circle cx="${X0 + (f - 0.5) * FW}" cy="${Y0 + 2.5 * SH}" r="5" fill="currentColor" opacity=".18"/>`;
  s += `<circle cx="${X0 + 11.5 * FW}" cy="${Y0 + 1.5 * SH}" r="5" fill="currentColor" opacity=".18"/><circle cx="${X0 + 11.5 * FW}" cy="${Y0 + 3.5 * SH}" r="5" fill="currentColor" opacity=".18"/>`;
  for (let f = 0; f <= 15; f++) s += `<line x1="${X0 + f * FW}" x2="${X0 + f * FW}" y1="${Y0 - 8}" y2="${Y0 + 5 * SH + 8}" stroke="currentColor" stroke-opacity="${f === 0 ? 1 : 0.35}" stroke-width="${f === 0 ? 5 : 1.5}"/>`;
  for (let i = 0; i < 6; i++) s += `<line x1="${X0}" x2="${W - 10}" y1="${y(i)}" y2="${y(i)}" stroke="currentColor" stroke-opacity=".55" stroke-width="${2.6 - i * 0.3}"/>`;
  for (const f of [1, 3, 5, 7, 9, 12, 15]) s += `<text x="${X0 + (f - 0.5) * FW}" y="${Y0 + 5 * SH + 28}" text-anchor="middle" font-size="12" fill="currentColor">${f}</text>`;
  for (let i = 0; i < 6; i++) {
    for (let f = 0; f <= 15; f++) {
      const t = m.get(mod(GTR[i] + f, 12));
      if (!t) continue;
      const acceso = evidenza !== null && evidenza[i] === f;
      const spento = evidenza !== null && !acceso;
      const txt = etichette === 'deg' ? t.etichetta : nomeNota(t.nota, notazione);
      s += `<g opacity="${spento ? 0.3 : 1}"><circle cx="${x(f)}" cy="${y(i)}" r="${acceso ? 13 : 11}" fill="${coloreGrado(t.grado)}"${acceso ? ' stroke="currentColor" stroke-width="3"' : ''}/><text x="${x(f)}" y="${y(i) + 4}" text-anchor="middle" font-size="${txt.length > 3 ? 8.5 : 10}" font-weight="700" fill="${suColore(t.grado)}">${txt}</text></g>`;
    }
  }
  return s + '</svg>';
}

export function legenda(T: readonly Tono[]): string {
  const visti = new Set<string>();
  return T.filter((t) => !visti.has(t.etichetta) && visti.add(t.etichetta))
    .map((t) => `<span style="--c:${coloreGrado(t.grado)}">${t.etichetta} = ${nomeIntervallo([t.grado, t.semitoni])}</span>`)
    .join('');
}

/** Semitone ladder: 0 to 12 (or 14), with the degrees placed on it. */
export function scalaSemitoni(T: readonly Tono[]): string {
  const max = Math.max(12, ...T.map((t) => t.semitoni));
  let h = '';
  for (let i = 0; i <= max; i++) h += `<i style="left:${(i / max) * 100}%"></i>`;
  for (const t of T) {
    const l = `${(t.semitoni / max) * 100}%`;
    h += `<em style="left:${l};--c:${coloreGrado(t.grado)};--su:${suColore(t.grado)}">${t.etichetta}</em><small style="left:${l}">${t.semitoni}</small>`;
  }
  return h;
}

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function schedaTono(t: Tono, notazione: Notazione): string {
  return `<div class="pl-tono" style="--c:${coloreGrado(t.grado)}"><b>${nomeNota(t.nota, notazione)}</b><span>${maiuscola(nomeIntervallo([t.grado, t.semitoni]))}</span><span>${t.semitoni === 0 ? 'punto di partenza' : `${t.semitoni} semitoni`}</span></div>`;
}
