import { describe, expect, it } from 'vitest';
import { durataRiga, parolaAl, prossimaCantata, righeKaraoke, sillabe, tempiParole } from '../karaoke';
import { eventi } from '../ascolto/accordi';
import { leggiCanzone } from '../songs/canzone';

const C = leggiCanzone(`{title: Prova}
{comment: Intro}
[G] [D]
[G]Siamo sugli [D]alberi
e guardiamo il mare

{soc}
[C]Canta con [G]noi
{eoc}
[Em]Fine`);

describe('karaoke', () => {
  it('righe senza accordi, con strumentali e ritornello, nello stesso ordine del lettore', () => {
    const r = righeKaraoke(C);
    expect(r.map((x) => x.parole.join(' '))).toEqual(['', 'Siamo sugli alberi', 'e guardiamo il mare', 'Canta con noi', 'Fine']);
    expect(r.map((x) => x.strumentale)).toEqual([true, false, false, false, false]);
    expect(r.map((x) => x.ritornello)).toEqual([false, false, false, true, false]);
    // Same numbering as the chord follower: its lines point at these.
    expect(Math.max(...eventi(C).map((e) => e.riga))).toBe(r.length - 1);
  });

  it('sillabe e durate', () => {
    expect(sillabe('alberi')).toBe(3);
    expect(sillabe('noi')).toBe(1);
    expect(sillabe('e')).toBe(1);
    expect(sillabe('perché')).toBe(2);
    expect(durataRiga(120, 2, 4)).toBe(4);
    expect(durataRiga(null)).toBe(4.5);
    expect(durataRiga(300, 1, 2)).toBe(1.5);
  });

  it('le parole partono in ordine, le lunghe durano di più, finiscono prima della riga dopo', () => {
    const t = tempiParole(['Siamo', 'sugli', 'alberi'], 4);
    expect(t[0]).toBe(0);
    expect(t[1]).toBeGreaterThan(t[0]);
    expect(t[2] - t[1]).toBeCloseTo(t[1] - t[0], 5);
    expect(t[2]).toBeLessThan(4 * 0.85);
    expect(parolaAl(t, -0.1)).toBe(-1);
    expect(parolaAl(t, 0)).toBe(0);
    expect(parolaAl(t, t[2] + 0.01)).toBe(2);
    expect(parolaAl(t, 99)).toBe(2);
  });

  it('la prossima riga da cantare salta gli strumentali', () => {
    const r = righeKaraoke(C);
    expect(prossimaCantata(r, -1)).toBe(1);
    expect(prossimaCantata(r, 3)).toBe(4);
    expect(prossimaCantata(r, 4)).toBe(-1);
  });
});
