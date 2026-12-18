import { describe, expect, it } from 'vitest';
import { differenze, righeCambiate } from '../songs/versioni';

const v = (dati: Record<string, unknown>, titolo = 'Magnolia') => ({ titolo, artista: 'Negrita', dati });

describe('differenze tra versioni', () => {
  it('uguali: niente', () => {
    expect(differenze(v({ chordpro: '[C]la', capo: 2 }), v({ chordpro: '[C]la', capo: 2 }))).toEqual([]);
  });

  it('conta le righe tolte e aggiunte, senza badare all’ordine', () => {
    expect(righeCambiate('a\nb\nc', 'c\nb\na')).toEqual({ tolte: 0, aggiunte: 0 });
    expect(righeCambiate('a\nb\n\nc', 'a\nB\nc\nd')).toEqual({ tolte: 1, aggiunte: 2 });
  });

  it('dice cosa è cambiato, in parole', () => {
    const d = differenze(
      v({ chordpro: 'a\nb', capo: 0, bpm: null, parti: { basso: { '': 'x' } } }),
      v({ chordpro: 'a\nB\nc', capo: 2, bpm: 96, parti: { basso: { '': 'y' }, voce: { ritornello: 'z' } }, melodia: [1] }, 'Magnolia (live)'),
    );
    expect(d).toEqual([
      'Titolo: «Magnolia» → «Magnolia (live)»',
      'Testo e accordi: 1 riga tolta, 2 righe aggiunte',
      'Capotasto: 0 → 2',
      'BPM: — → 96',
      'Parti: basso, voce e cori',
      'Melodia trascritta',
    ]);
  });

  it('impostazioni sconosciute in una riga sola', () => {
    expect(differenze(v({ chordpro: 'a', repertorio: true }), v({ chordpro: 'a' }))).toEqual(['Altre impostazioni']);
  });
});
