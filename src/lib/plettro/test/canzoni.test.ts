import { describe, expect, it } from 'vitest';
import { eRigaDiAccordi, leggiCanzone, scriviChordPro, scriviTestoConAccordi, sembraChordPro, type Riga } from '../songs/canzone';
import { leggiSimbolo, scriviSimbolo, semplifica, tipoPerDiagramma, type Simbolo } from '../songs/simboli';
import { BattitoATocco, velocitaDaBpm } from '../songs/tempo';
import { accordiUsati, proponiCapo, tonalitaDi, trasformatore } from '../songs/trasporto';

const s = (t: string) => leggiSimbolo(t)!;
const en = (x: Simbolo) => scriviSimbolo(x, 'en');

describe('simboli', () => {
  it('legge accordi inglesi e italiani', () => {
    for (const t of ['A', 'Am', 'F#m7b5', 'Bb', 'Cmaj7', 'Dsus4', 'G/B', 'C#dim7', 'E7(9)', 'Asus2', 'Fadd9', 'D/F#', 'Gm6', 'C°', 'Bø', 'A-7', 'F+'])
      expect(leggiSimbolo(t), t).not.toBeNull();
    expect(en(s('Lam'))).toBe('Am');
    expect(en(s('Sol/Si'))).toBe('G/B');
    expect(en(s('Do#m7'))).toBe('C♯m7');
    expect(en(s('Sib'))).toBe('B♭');
    expect(en(s('REm'))).toBe('Dm');
    expect(scriviSimbolo(s('F#m7b5'))).toBe('Fa♯m7♭5');
  });
  it('non scambia parole per accordi', () => {
    for (const t of ['la', 'mi', 'Amore', 'Domani', 'Sole', 'Ciao', 'Rit.', 'Bimbo', 'Ehi', 'Am7x', 'Dom.'])
      expect(leggiSimbolo(t), t).toBeNull();
  });
  it('righe di soli accordi', () => {
    expect(eRigaDiAccordi('Am   F    C   G')).toBe(true);
    expect(eRigaDiAccordi('Lam  Fa  Do  Sol  (x2)')).toBe(true);
    expect(eRigaDiAccordi('| Am | F | C | G |')).toBe(true);
    expect(eRigaDiAccordi('La la la la')).toBe(false);
    expect(eRigaDiAccordi('Mi manchi tanto')).toBe(false);
    expect(eRigaDiAccordi('A me piace il mare')).toBe(false);
  });
  it('semplifica, due livelli', () => {
    const l1 = (t: string) => en(semplifica(s(t), 1));
    const l2 = (t: string) => en(semplifica(s(t), 2));
    expect(['Cmaj7', 'C6', 'Cadd9', 'Csus4', 'Csus2', 'C/E'].map(l1)).toEqual(['C', 'C', 'C', 'C', 'C', 'C']);
    expect(['Am7', 'Am6', 'Am9'].map(l1)).toEqual(['Am', 'Am', 'Am']);
    expect(['G7', 'G9', 'G13'].map(l1)).toEqual(['G7', 'G7', 'G7']);
    expect(['G7', 'G9', 'Bm7b5'].map(l2)).toEqual(['G', 'G', 'Bdim']);
  });
  it('tipo per il diagramma', () => {
    expect(tipoPerDiagramma(s('Am7'))).toEqual({ id: 'm7', esatto: true });
    expect(tipoPerDiagramma(s('G13'))).toEqual({ id: '7', esatto: false });
  });
});

const TESTO = `Il giro
Intro: Am F C G

Am        F
Quando arriva sera
C              G
e la strada è nostra
Rit.
F    G     Am
Oh oh oh`;

const testi = (r: Riga[]) => r.map((x) => (x.tipo === 'testo' ? x.pezzi.map((p) => (p.accordo ? `[${en(p.accordo)}]` : p.grezzo ? `[${p.grezzo}]` : '') + p.testo).join('') : x.tipo === 'commento' ? `#${x.testo}` : x.tipo));

describe('canzone', () => {
  it('accordi sopra il testo → accordi ancorati', () => {
    expect(testi(leggiCanzone(TESTO).righe)).toEqual([
      'Il giro', '#Intro', '[Am] [F] [C] [G]', 'vuota',
      '[Am]Quando arr[F]iva sera', '[C]e la strada è n[G]ostra', '#Rit.', '[F]Oh oh[G] oh   [Am]',
    ]);
  });
  it('accordo oltre la fine del testo', () => {
    const c = leggiCanzone('C       G       Am\nciao');
    expect(testi(c.righe)).toEqual(['[C]ciao    [G]        [Am]']);
  });
  it('legge ChordPro con direttive e ritornello', () => {
    const cp = `{title: Prova}\n{artist: Nessuno}\n{key: G}\n{capo: 2}\n\n[G]Sole [D/F#]alto\n{soc}\n[C]Tutti in[G]sieme\n{eoc}\n{c: finale doppio}`;
    expect(sembraChordPro(cp)).toBe(true);
    const c = leggiCanzone(cp);
    expect([c.titolo, c.artista, c.tonalita, c.capo]).toEqual(['Prova', 'Nessuno', 'G', 2]);
    expect(testi(c.righe)).toEqual(['[G]Sole [D/F♯]alto', 'inizio', '[C]Tutti in[G]sieme', 'fine', '#finale doppio']);
    // Round trip
    expect(testi(leggiCanzone(scriviChordPro(c)).righe)).toEqual(testi(c.righe));
  });
  it('dal modello al testo con accordi sopra e ritorno', () => {
    const c = leggiCanzone(TESTO);
    const t = scriviTestoConAccordi(c);
    expect(t).toContain('Am        F\nQuando arriva sera');
    expect(testi(leggiCanzone(t).righe)).toEqual(testi(c.righe));
  });
  it('[Chorus] da solo è un\'etichetta, [N.C.] resta com\'è', () => {
    const c = leggiCanzone('[Chorus]\n[N.C.]Silenzio [Am]poi');
    expect(testi(c.righe)).toEqual(['#Chorus', '[N.C.]Silenzio [Am]poi']);
  });
});

describe('trasposizione e capotasto', () => {
  const c = leggiCanzone('{key: F}\n[F]uno [Bb]due [C7]tre [Dm]quattro [Gm/Bb]cinque');
  const mostra = (tr: number, capo = 0, liv: 0 | 1 | 2 = 0) => {
    const f = trasformatore(c, { trasporto: tr, capo, semplifica: liv });
    return accordiUsati(c).map((a) => en(f(a)));
  };
  it('senza trasporto resta come scritto', () => expect(mostra(0)).toEqual(['F', 'B♭', 'C7', 'Dm', 'Gm/B♭']));
  it('+2 va in Sol: diesis', () => expect(mostra(2)).toEqual(['G', 'C', 'D7', 'Em', 'Am/C']));
  it('+1 va in Fa♯: diesis', () => expect(mostra(1)).toEqual(['F♯', 'B', 'C♯7', 'D♯m', 'G♯m/B']));
  it('−2 va in Mi♭: bemolli', () => expect(mostra(-2)).toEqual(['E♭', 'A♭', 'B♭7', 'Cm', 'Fm/A♭']));
  it('capo 3 in Fa: forme di Re', () => expect(mostra(0, 3)).toEqual(['D', 'G', 'A7', 'Bm', 'Em/G']));
  it('tonalità indovinata dal primo accordo', () => {
    expect(tonalitaDi(leggiCanzone('[Am]ciao [G]tu'))).toEqual({ pc: 9, minore: true });
  });
  it('il capo suggerito riduce i barrè', () => {
    const mib = leggiCanzone('[Eb]a [Ab]b [Bb]c [Cm]d');
    const P = proponiCapo(mib, 0, 'en');
    expect(P[0].barre).toBeLessThan(P.find((p) => p.capo === 0)!.barre);
    expect(P[0].capo).toBeGreaterThan(0);
    expect(proponiCapo(leggiCanzone('[G]a [C]b [D]c [Em]d'), 0)[0].capo).toBe(0);
  });
});

describe('tempo', () => {
  it('tap tempo', () => {
    const t = new BattitoATocco();
    expect(t.tocca(0)).toBeNull();
    [500, 1000, 1500, 2000].forEach((x) => t.tocca(x));
    expect(t.tocca(2500)).toBe(120);
    expect(t.tocca(6000)).toBeNull();
  });
  it('velocità da BPM', () => {
    // 120 BPM, 2 bars of 4/4 per line = 4 s per line; 40 px lines → 10 px/s
    expect(velocitaDaBpm(120, 2, 4, 40)).toBe(10);
  });
});
