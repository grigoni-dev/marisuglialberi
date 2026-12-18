import { describe, expect, it } from 'vitest';
import { toni, tipoAccordo, nomeAccordoPc } from '../theory/chords';
import { etichettaGrado, nomeIntervallo, nomeNota, radice } from '../theory/notes';
import { passi, scala } from '../theory/scales';

const nomi = (pc: number, id: Parameters<typeof tipoAccordo>[0], n: 'it' | 'en' = 'it') =>
  toni(pc, tipoAccordo(id).intervalli).map((t) => nomeNota(t.nota, n));

describe('spelling', () => {
  it('Fa minore è Fa La♭ Do, non Fa Sol♯ Do', () => {
    expect(nomi(5, 'min')).toEqual(['Fa', 'La♭', 'Do']);
  });
  it('Do♯dim7 contiene Si♭', () => {
    expect(nomi(1, 'dim7')).toEqual(['Do♯', 'Mi', 'Sol', 'Si♭']);
  });
  it('radice maggiore e minore sulle 12 classi', () => {
    const mag = Array.from({ length: 12 }, (_, i) => nomeNota(radice(i, false)));
    const min = Array.from({ length: 12 }, (_, i) => nomeNota(radice(i, true)));
    expect(mag.join(' ')).toBe('Do Re♭ Re Mi♭ Mi Fa Fa♯ Sol La♭ La Si♭ Si');
    expect(min.join(' ')).toBe('Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si');
  });
  it('notazione inglese', () => {
    expect(nomi(10, '7', 'en')).toEqual(['B♭', 'D', 'F', 'A♭']);
    expect(nomeAccordoPc(9, 'min')).toBe('Lam');
    expect(nomeAccordoPc(1, 'dim7', 'en')).toBe('C♯dim7');
  });
  it('scala di Sol maggiore ha il Fa♯, Re♭ maggiore i bemolli', () => {
    expect(toni(7, scala('major').intervalli).map((t) => nomeNota(t.nota)).join(' ')).toBe('Sol La Si Do Re Mi Fa♯');
    expect(toni(1, scala('major').intervalli).map((t) => nomeNota(t.nota)).join(' ')).toBe('Re♭ Mi♭ Fa Sol♭ La♭ Si♭ Do');
  });
  it('etichette dei gradi', () => {
    expect([[1, 0], [3, 3], [3, 4], [5, 6], [5, 8], [7, 9], [7, 10], [7, 11], [9, 14]].map((iv) => etichettaGrado(iv as [number, number])))
      .toEqual(['R', '♭3', '3', '♭5', '♯5', '♭♭7', '♭7', '7', '9']);
  });
  it('nomi degli intervalli', () => {
    expect(nomeIntervallo([3, 4])).toBe('terza maggiore');
    expect(nomeIntervallo([5, 7])).toBe('quinta giusta');
    expect(nomeIntervallo([7, 9])).toBe('settima diminuita');
    expect(nomeIntervallo([5, 6])).toBe('quinta diminuita');
    expect(nomeIntervallo([4, 6])).toBe('quarta aumentata');
    expect(nomeIntervallo([1, 0])).toBe('fondamentale');
  });
  it('passi delle scale', () => {
    expect(passi(scala('major').intervalli).join(' ')).toBe('T T S T T T S');
    expect(passi(scala('pmin').intervalli).join(' ')).toBe('T½ T T T½ T');
  });
});
