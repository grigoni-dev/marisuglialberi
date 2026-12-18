import { describe, expect, it } from 'vitest';
import { coppie, giri, preseATempo, pulisciStorico, sirena, Tenuta, tempi } from '../voce/guidato';

const v = { comodoBasso: 52, comodoAlto: 69 };
const nome = (m: number) => String(m);
const fisso = () => 0.5;

describe('riscaldamento guidato', () => {
  it('la sirena sale di semitono in semitono e torna giù', () => {
    const b = sirena(50, 4).map((x) => x.midi);
    expect(b).toEqual([50, 51, 52, 53, 54, 53, 52, 51, 50]);
  });

  it('ogni esercizio resta nella zona comoda', () => {
    for (const id of ['tenuta', 'sirena', 'scala', 'triade', 'pentatonica', 'intervalli', 'ripeti'] as const) {
      for (const g of giri(id, v, nome, fisso)) {
        for (const b of g.blocchi) {
          expect(b.midi).toBeGreaterThanOrEqual(v.comodoBasso);
          expect(b.midi).toBeLessThanOrEqual(v.comodoAlto);
        }
      }
    }
  });

  it('negli intervalli la prima nota si suona, la seconda si trova; su e giù si alternano', () => {
    const c = coppie(v, 4, fisso);
    expect(c.every(([a, b]) => a.suona && !b.suona)).toBe(true);
    expect(c[0][1].midi).toBeGreaterThan(c[0][0].midi);
    expect(c[1][1].midi).toBeLessThan(c[1][0].midi);
    expect(c.map(([a, b]) => Math.abs(b.midi - a.midi))).toEqual([4, 3, 7, 12]);
  });

  it('con un\'estensione stretta niente ottava', () => {
    const c = coppie({ comodoBasso: 60, comodoAlto: 67 }, 6, fisso);
    expect(c.every(([a, b]) => Math.abs(b.midi - a.midi) <= 7)).toBe(true);
  });

  it('a tempo un blocco è preso se metà è intonata', () => {
    const attese = tempi([{ midi: 60, battiti: 1, suona: true }, { midi: 64, battiti: 1, suona: true }], 0, 1);
    expect(attese).toEqual([{ midi: 60, da: 0, a: 1 }, { midi: 64, da: 1, a: 2 }]);
    const traccia = [];
    for (let t = 0; t < 2; t += 0.05) traccia.push({ t, midi: t < 1 ? 60.1 : t < 1.3 ? 64 : null });
    expect(preseATempo(attese, traccia)).toEqual([true, false]);
  });

  it('vale anche un\'ottava sopra', () => {
    const attese = [{ midi: 48, da: 0, a: 1 }];
    const traccia = Array.from({ length: 20 }, (_, i) => ({ t: i * 0.05, midi: 60 }));
    expect(preseATempo(attese, traccia)).toEqual([true]);
  });

  it('la nota tenuta misura durata e oscillazione, e si chiude dopo una pausa', () => {
    const t = new Tenuta(57);
    expect(t.aggiungi(0, null)).toBeNull();
    expect(t.iniziata).toBe(false);
    for (let i = 0; i <= 100; i++) t.aggiungi(1 + i * 0.03, 57 + (i % 2 ? 0.1 : -0.1));
    expect(t.secondi).toBeCloseTo(3, 1);
    expect(t.oscillazione).toBeCloseTo(10, 0);
    t.aggiungi(4.1, null); // a short gap does not end it
    expect(t.finita).toBe(false);
    t.aggiungi(4.5, null);
    expect(t.finita).toBe(true);
  });

  it('lo storico tiene solo voci valide, al massimo 20', () => {
    const buone = Array.from({ length: 25 }, (_, i) => ({ data: i, nome: 'x', prese: 1, totali: 2, tenuta: null }));
    expect(pulisciStorico([...buone, { nome: 3 }, null]).length).toBe(20);
    expect(pulisciStorico('no')).toEqual([]);
  });
});
