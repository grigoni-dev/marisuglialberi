import { describe, expect, it } from 'vitest';
import { nomeAccordo } from '../theory/chords';
import { accordiDellaTonalita, tonalitaDellAccordo } from '../theory/diatonic';

const vedi = (t: number, m: 'major' | 'minor', s = false) =>
  accordiDellaTonalita(t, m, s).map((a) => `${a.romano}:${nomeAccordo(a.radice.nota, a.id)}:${a.funzione}`);

describe('accordi della tonalità', () => {
  it('Do maggiore, triadi', () => {
    expect(vedi(0, 'major')).toEqual(['I:Do:T', 'ii:Rem:S', 'iii:Mim:T', 'IV:Fa:S', 'V:Sol:D', 'vi:Lam:T', 'vii°:Sidim:D']);
  });
  it('Do maggiore, settime', () => {
    expect(vedi(0, 'major', true)).toEqual(['Imaj7:Domaj7:T', 'ii7:Rem7:S', 'iii7:Mim7:T', 'IVmaj7:Famaj7:S', 'V7:Sol7:D', 'vi7:Lam7:T', 'viiø7:Sim7♭5:D']);
  });
  it('La minore, triadi', () => {
    expect(vedi(9, 'minor')).toEqual(['i:Lam:T', 'ii°:Sidim:S', 'III:Do:T', 'iv:Rem:S', 'v:Mim:D', 'VI:Fa:S', 'VII:Sol:D']);
  });
  it('Mi♭ maggiore resta coi bemolli, Fa♯ minore coi diesis', () => {
    expect(vedi(3, 'major').map((s) => s.split(':')[1])).toEqual(['Mi♭', 'Fam', 'Solm', 'La♭', 'Si♭', 'Dom', 'Redim']);
    expect(vedi(6, 'minor').map((s) => s.split(':')[1])).toEqual(['Fa♯m', 'Sol♯dim', 'La', 'Sim', 'Do♯m', 'Re', 'Mi']);
  });
  it('Sol maggiore è I in Sol, IV in Re, V in Do', () => {
    const k = tonalitaDellAccordo(7, 'maj').map((t) => `${t.accordo.romano}@${t.tonica}${t.modo}`);
    expect(k).toEqual(expect.arrayContaining(['I@7major', 'IV@2major', 'V@0major', 'III@4minor', 'VI@11minor', 'VII@9minor']));
  });
  it('gli accordi di colore non sono diatonici', () => {
    expect(tonalitaDellAccordo(0, 'add9')).toEqual([]);
  });
});
