import { describe, expect, it } from 'vitest';
import { leggiCanzone } from '../songs/canzone';
import { chiaveSezione, conParte, nomeSezione, pulisciParti, sezioni, strumentiConParte, TUTTA } from '../songs/parti';

describe('parti per strumento', () => {
  it('riconosce le sezioni dalle etichette, anche in inglese e numerate', () => {
    expect(chiaveSezione('Strofa 2:')).toBe('strofa');
    expect(chiaveSezione('[Chorus]')).toBe('ritornello');
    expect(chiaveSezione('Rit.')).toBe('ritornello');
    expect(chiaveSezione('Pre-chorus')).toBe('pre-ritornello');
    expect(chiaveSezione('Outro')).toBe('finale');
    expect(chiaveSezione('attacca piano')).toBeNull();
    expect(nomeSezione(TUTTA)).toBe('Tutta la canzone');
  });

  it('elenca le sezioni della canzone una volta sola, in ordine', () => {
    const c = leggiCanzone('Intro:\nG D\nStrofa 1:\n[G]la la\n{soc}\n[C]ri\n{eoc}\nStrofa 2:\n[G]la\n{c: attacca piano}\nRit. x2\n{sob: Special}\n[D]br\n{eob}');
    expect(sezioni(c)).toEqual([TUTTA, 'intro', 'strofa', 'ritornello', 'bridge']);
  });

  it('scrive e cancella una parte senza toccare le altre', () => {
    let p = conParte(undefined, 'basso', 'ritornello', 'G G D D\n');
    p = conParte(p, 'basso', TUTTA, 'Plettro, suono corto');
    p = conParte(p, 'voce', 'strofa', 'seconda voce una terza sopra');
    expect(p).toEqual({ basso: { ritornello: 'G G D D', '': 'Plettro, suono corto' }, voce: { strofa: 'seconda voce una terza sopra' } });
    p = conParte(p, 'voce', 'strofa', '  ');
    expect(p).toEqual({ basso: { ritornello: 'G G D D', '': 'Plettro, suono corto' } });
    expect(strumentiConParte(p).map((s) => s.id)).toEqual(['basso']);
  });

  it('pulisce quello che arriva dal database', () => {
    expect(pulisciParti({ basso: { strofa: 'ok', vuota: ' ', numero: 3 }, triangolo: { x: 'y' } })).toEqual({ basso: { strofa: 'ok' } });
    expect(pulisciParti(null)).toEqual({});
  });
});
