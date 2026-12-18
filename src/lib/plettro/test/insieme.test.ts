import { describe, expect, it } from 'vitest';
import { branoPerSchermo, compagni, conSchermo, daSeguire, elencoNomi, rigaDa, type Posto } from '../../../components/plettro/canzoni/insieme';

const BRANI = ['a', 'b', 'c', 'd'];
const p = (chi: string, brano: string, dal: number, nome = chi.toUpperCase(), utente = chi): Posto => ({ chi, utente, nome, brano, dal });

describe('scaletta dal vivo', () => {
  it('segue la scelta più recente fatta da un altro', () => {
    const io = p('io', 'a', 0);
    const altri = [p('celi', 'b', 100), p('coraz', 'c', 200)];
    expect(daSeguire([io, ...altri], io, BRANI)?.brano).toBe('c');
  });

  it('chi entra dopo raggiunge gli altri, ma aprire il palco non trascina nessuno', () => {
    // Celi opens the stage on song "a" without choosing anything (dal 0): nobody moves.
    const celi = p('celi', 'a', 0);
    const giova = p('giova', 'c', 500);
    expect(daSeguire([celi, giova], giova, BRANI)).toBeNull();
    // Celi, on the other hand, goes to Giova's song.
    expect(daSeguire([celi, giova], celi, BRANI)?.brano).toBe('c');
  });

  it('una scelta più vecchia della mia non conta', () => {
    const io = p('io', 'b', 300);
    expect(daSeguire([io, p('celi', 'c', 200)], io, BRANI)).toBeNull();
  });

  it('dopo aver seguito, lo stesso posto non fa ripartire niente', () => {
    // Following copies the leader's time: equal times don't trigger again.
    const io = p('io', 'c', 200);
    expect(daSeguire([io, p('coraz', 'c', 200)], io, BRANI)).toBeNull();
  });

  it('ignora canzoni che non sono nella scaletta', () => {
    const io = p('io', 'a', 0);
    expect(daSeguire([io, p('celi', 'zzz', 900)], io, BRANI)).toBeNull();
  });

  it('se sono già sulla canzone giusta non serve muoversi', () => {
    const io = p('io', 'b', 0);
    expect(daSeguire([io, p('celi', 'b', 900)], io, BRANI)).toBeNull();
  });

  it('compagni: altri membri, una volta sola, in ordine; il mio tablet non conta', () => {
    const io = p('io', 'a', 0, 'Giova', 'u1');
    const posti = [io, p('tab', 'a', 0, 'Giova', 'u1'), p('x', 'a', 0, 'Coraz', 'u3'), p('y', 'a', 0, 'Celi', 'u2'), p('z', 'b', 0, 'Celi', 'u2')];
    expect(compagni(posti, io)).toEqual(['Celi', 'Coraz']);
    expect(elencoNomi(['Celi'])).toBe('Celi');
    expect(elencoNomi(['Celi', 'Coraz'])).toBe('Celi e Coraz');
    expect(elencoNomi(['Celi', 'Chambers', 'Coraz'])).toBe('Celi, Chambers e Coraz');
  });

  it('lo schermo del karaoke non guida e non conta tra i compagni', () => {
    const io = p('io', 'a', 0, 'Giova', 'u1');
    const schermo: Posto = { ...p('sch', 'd', 999, 'Schermo', 'u1'), schermo: true };
    expect(daSeguire([io, schermo], io, BRANI)).toBeNull();
    expect(compagni([io, schermo, p('x', 'a', 0, 'Celi', 'u2')], io)).toEqual(['Celi']);
    expect(conSchermo([io, schermo])).toBe(true);
    expect(conSchermo([io])).toBe(false);
  });

  it('lo schermo va sulla scelta più recente, o dove sono i telefoni se nessuno ha scelto', () => {
    const sch: Posto = { ...p('sch', '', 0), schermo: true };
    expect(branoPerSchermo([sch, p('g', 'b', 0), p('c', 'b', 0)], sch, BRANI)).toBe('b');
    expect(branoPerSchermo([sch, p('g', 'b', 0), p('c', 'c', 300)], sch, BRANI)).toBe('c');
    const giaLi = { ...sch, brano: 'c', dal: 300 };
    expect(branoPerSchermo([giaLi, p('c', 'c', 300)], giaLi, BRANI)).toBeNull();
    expect(branoPerSchermo([giaLi, p('c', 'd', 400)], giaLi, BRANI)).toBe('d');
  });

  it('la riga è quella inviata per ultima da un telefono sulla stessa canzone', () => {
    const posti: Posto[] = [
      { ...p('g', 'a', 0), riga: 3, rigaDal: 100 },
      { ...p('c', 'a', 0), riga: 4, rigaDal: 200 },
      { ...p('x', 'b', 0), riga: 9, rigaDal: 900 },
      { ...p('s', 'a', 0), schermo: true, riga: 7, rigaDal: 999 },
    ];
    expect(rigaDa(posti, 'a')).toEqual({ riga: 4, dal: 200 });
    expect(rigaDa(posti, 'c')).toBeNull();
  });
});
