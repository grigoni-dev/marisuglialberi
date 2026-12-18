import { describe, expect, it } from 'vitest';
import { codice, migliore, posizioni } from '../theory/voicings';

const codici = (pc: number, id: Parameters<typeof posizioni>[1]) => posizioni(pc, id).map((p) => codice(p.tasti));
const top = (pc: number, id: Parameters<typeof posizioni>[1]) => codice(migliore(posizioni(pc, id))!.tasti);

describe('posizioni', () => {
  it('Do → x32010', () => expect(top(0, 'maj')).toBe('x32010'));
  it('Re → xx0232 tra i risultati', () => expect(codici(2, 'maj')).toContain('xx0232'));
  it('Fa → 133211', () => expect(top(5, 'maj')).toBe('133211'));
  it('Mim → 022000', () => expect(top(4, 'min')).toBe('022000'));
  it('Lam → x02210', () => expect(top(9, 'min')).toBe('x02210'));
  it('Do♯dim7 → x42323 tra i risultati', () => expect(codici(1, 'dim7')).toContain('x42323'));
  it('al massimo 6, ordinate per posizione, basso sempre sulla fondamentale', () => {
    for (let pc = 0; pc < 12; pc++) {
      const P = posizioni(pc, '7');
      expect(P.length).toBeGreaterThan(0);
      expect(P.length).toBeLessThanOrEqual(6);
      for (let i = 1; i < P.length; i++) expect(P[i].posizione).toBeGreaterThanOrEqual(P[i - 1].posizione);
      for (const p of P) expect(([40, 45, 50, 55, 59, 64][p.basso] + p.tasti[p.basso]) % 12).toBe(pc);
    }
  });
});
