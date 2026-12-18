import { describe, expect, it } from 'vitest';
import { midiDaFrequenza } from '../theory/notes';
import { consiglio, cordaPiuVicina, Mediana, yin } from '../tuner/pitch';
import { STRUMENTI } from '../tuner/tunings';

const SR = 48000;
/** Sum of harmonics with given amplitudes, plus a little noise. */
function segnale(f: number, n: number, armoniche = [1], rumore = 0, fase = 0.3): Float32Array {
  const x = new Float32Array(n);
  let seme = 1;
  const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) {
    let v = 0;
    armoniche.forEach((a, k) => (v += a * Math.sin((2 * Math.PI * f * (k + 1) * i) / SR + fase * k)));
    x[i] = 0.3 * v + rumore * caso();
  }
  return x;
}
const cent = (misurata: number, attesa: number) => 1200 * Math.log2(misurata / attesa);

describe('YIN', () => {
  const g = STRUMENTI.guitar;
  const b = STRUMENTI.bass5;
  it('Mi2 (82,41 Hz) entro ±2 cent', () => {
    const f = yin(segnale(82.4069, g.finestra), SR, { minHz: g.minHz, maxHz: g.maxHz });
    expect(Math.abs(cent(f, 82.4069))).toBeLessThan(2);
  });
  it('La4 (440 Hz) entro ±2 cent', () => {
    const f = yin(segnale(440, g.finestra), SR, { minHz: g.minHz, maxHz: g.maxHz });
    expect(Math.abs(cent(f, 440))).toBeLessThan(2);
  });
  it('Mi2 con armonici forti e rumore: niente errori d\'ottava', () => {
    const f = yin(segnale(82.4069, g.finestra, [0.5, 1, 0.8, 0.6, 0.3], 0.01), SR, { minHz: g.minHz, maxHz: g.maxHz });
    expect(Math.abs(cent(f, 82.4069))).toBeLessThan(2);
  });
  it('Si0 (30,87 Hz) sul basso 5 corde, con la fondamentale debole', () => {
    const f = yin(segnale(30.8677, b.finestra, [0.35, 1, 0.7, 0.5, 0.3], 0.01), SR, { minHz: b.minHz, maxHz: b.maxHz });
    expect(Math.abs(cent(f, 30.8677))).toBeLessThan(2);
  });
  it('silenzio → 0', () => {
    expect(yin(new Float32Array(4096), SR, { minHz: 60, maxHz: 1000 })).toBe(0);
  });
  it('corda più vicina, consiglio e mediana', () => {
    expect(cordaPiuVicina(midiDaFrequenza(111), [40, 45, 50, 55, 59, 64])).toBe(1);
    expect(consiglio(-12)).toBe('bassa');
    expect(consiglio(3)).toBe('ok');
    expect(consiglio(450)).toBe('lontano');
    const m = new Mediana(5);
    [100, 300, 101, 99, 100].forEach((v) => m.aggiungi(v));
    expect(m.aggiungi(102)).toBe(101);
  });
});
