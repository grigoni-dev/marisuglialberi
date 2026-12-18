import { describe, expect, test } from 'vitest';
import { Pianificatore, livelloPulsazione, tempo, TEMPI } from '../audio/metronomo';
import { esito, NotaStabile, tonalitaConsigliate, type Estensione } from '../voce/estensione';
import { NotaTenuta, noteSchema, punteggioNote, radiciSerie, scartoCent, schema } from '../voce/esercizi';
import { armonizza, gradoDiatonico, inEstensione, tempoForte } from '../theory/harmony';
import { trascrivi } from '../voce/trascrivi';
import { accordiFrase, FRASI, leggiMelodia, pcsAccordo } from '../voce/frasi';

const imp = (x: Partial<ConstructorParameters<typeof Pianificatore>[0]> = {}) => ({ bpm: 120, tempo: '4/4' as const, accento: true, suddivisione: 1 as const, conto: 0 as const, ...x });

describe('metronomo', () => {
  test('4/4 a 120: un colpo ogni mezzo secondo, accento sull\'1', () => {
    const c = new Pianificatore(imp(), 0).fino(2.01);
    expect(c.map((x) => x.quando)).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(c.map((x) => x.livello)).toEqual(['forte', 'debole', 'debole', 'debole', 'forte']);
  });
  test('senza accento tutti i colpi sono uguali', () => {
    const c = new Pianificatore(imp({ accento: false }), 0).fino(2);
    expect(new Set(c.map((x) => x.livello))).toEqual(new Set(['debole']));
  });
  test('6/8 e 7/8: accenti sui gruppi', () => {
    expect([0, 1, 2, 3, 4, 5].map((p) => livelloPulsazione(tempo('6/8'), p, true))).toEqual(['forte', 'debole', 'debole', 'medio', 'debole', 'debole']);
    expect([0, 1, 2, 3, 4, 5, 6].map((p) => livelloPulsazione(tempo('7/8'), p, true))).toEqual(['forte', 'debole', 'medio', 'debole', 'medio', 'debole', 'debole']);
    expect(TEMPI.map((t) => t.gruppi.reduce((a, b) => a + b, 0))).toEqual(TEMPI.map((t) => t.pulsazioni));
  });
  test('terzine: tre colpi per battito, gli ultimi due sono suddivisioni', () => {
    const c = new Pianificatore(imp({ bpm: 60, suddivisione: 3 }), 0).fino(1.01);
    expect(c.map((x) => x.livello)).toEqual(['forte', 'sotto', 'sotto', 'debole']);
    expect(c[1].quando).toBeCloseTo(1 / 3);
  });
  test('in x/8 le terzine non si applicano', () => {
    const c = new Pianificatore(imp({ tempo: '6/8', suddivisione: 3 }), 0).fino(1.01);
    expect(c.map((x) => x.quando)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
  test('conto iniziale di 1 battuta con i numeri, poi la musica', () => {
    const p = new Pianificatore(imp({ conto: 1 }), 10);
    const c = p.fino(12.01);
    expect(c.slice(0, 4).map((x) => [x.livello, x.numero])).toEqual([['conto', 1], ['conto', 2], ['conto', 3], ['conto', 4]]);
    expect(c[4]).toMatchObject({ quando: 12, livello: 'forte', battuta: 0 });
    expect(Pianificatore.inizioMusica(imp({ conto: 2, bpm: 60, tempo: '3/4' }), 0)).toBe(6);
  });
  test('i BPM cambiano dal colpo dopo', () => {
    const p = new Pianificatore(imp({ bpm: 60 }), 0);
    p.fino(0.5);
    p.impostazioni = imp({ bpm: 120 });
    const c = p.fino(2);
    expect(c.map((x) => x.quando)).toEqual([1, 1.5]);
  });
});

const voce: Estensione = { comodoBasso: 48, comodoAlto: 64, estremoBasso: 45, estremoAlto: 67, data: 0 };

describe('estensione e tonalità consigliata', () => {
  test('una nota vale se resta ferma per un secondo', () => {
    const n = new NotaStabile();
    expect(n.aggiungi(0, 60).midi).toBeNull();
    expect(n.aggiungi(500, 60.2).progresso).toBeCloseTo(0.5);
    expect(n.aggiungi(1000, 60.1).midi).toBeCloseTo(60.1, 1);
    // Off by more than 30 cents: starts over.
    expect(n.aggiungi(1100, 60.6).progresso).toBe(0);
  });
  test('esito della melodia nella voce', () => {
    expect(esito({ basso: 50, alto: 62 }, voce, 0)).toBe('comodo');
    expect(esito({ basso: 50, alto: 62 }, voce, 4)).toBe('limite-alto');
    expect(esito({ basso: 50, alto: 62 }, voce, -4)).toBe('limite-basso');
    expect(esito({ basso: 50, alto: 62 }, voce, 6)).toBe('fuori');
  });
  test('sceglie una tonalità comoda e centrata, poi la più facile per la chitarra', () => {
    const uguale = () => ({ capo: 0, forme: '', barre: 0, costo: 0 });
    // Melody 55–67 (middle 61), voice 48–64 (middle 56): −5 centres it.
    expect(tonalitaConsigliate({ basso: 55, alto: 67 }, voce, uguale)[0]).toMatchObject({ trasporto: -5, esito: 'comodo', scarto: 0 });
    // One semitone off centre, but much easier on guitar: it wins.
    const facile = (t: number) => ({ capo: 0, forme: '', barre: t === -4 ? 0 : 2, costo: t === -4 ? 0 : 4 });
    const r = tonalitaConsigliate({ basso: 55, alto: 67 }, voce, facile);
    expect(r[0]).toMatchObject({ trasporto: -4, esito: 'comodo' });
    expect(r.length).toBe(3);
    // A melody too wide for the comfortable range still gets alternatives.
    const larga = tonalitaConsigliate({ basso: 40, alto: 70 }, voce, facile);
    expect(larga.length).toBe(3);
  });
});

describe('esercizi di intonazione', () => {
  test('le ripetizioni salgono di un semitono restando nell\'estensione', () => {
    const r = radiciSerie(schema('triade'), voce);
    expect(r[0]).toBe(48);
    expect(r[r.length - 1] + 12).toBeLessThanOrEqual(64);
    expect(r).toEqual([48, 49, 50, 51, 52]);
    expect(noteSchema(schema('triade'), 48).map((n) => n.midi)).toEqual([48, 52, 55, 60, 55, 52, 48]);
  });
  test('scarto in cent, anche all\'ottava', () => {
    expect(scartoCent(60.1, 60)).toBeCloseTo(10);
    expect(scartoCent(48.05, 60, true)).toBeCloseTo(5);
    expect(scartoCent(48.05, 60, false)).toBeCloseTo(-1195);
  });
  test('ripeti la nota: riuscita dopo un secondo entro ±15 cent', () => {
    const n = new NotaTenuta(57);
    n.aggiungi(0, 57.3); // 30 cents: not yet
    expect(n.aggiungi(100, 57.1).progresso).toBe(0);
    n.aggiungi(600, 57.05);
    expect(n.riuscita).toBe(false);
    n.aggiungi(1100, 56.95);
    expect(n.riuscita).toBe(true);
  });
  test('punteggio per nota', () => {
    const attese = [{ midi: 60, da: 0, a: 1 }, { midi: 62, da: 1, a: 2 }];
    const traccia = Array.from({ length: 40 }, (_, i) => ({ t: i * 0.05, midi: i < 20 ? 60.1 : 63 }));
    const p = punteggioNote(attese, traccia);
    expect(p[0]).toBe(1);
    expect(p[1]).toBe(0);
  });
});

describe('armonizzazione', () => {
  test('in Do maggiore la terza sopra di Mi è Sol e quella di Si è Re', () => {
    expect(gradoDiatonico(64, 2, 0, false)).toBe(67);
    expect(gradoDiatonico(71, 2, 0, false)).toBe(74);
    // Diatonic, not parallel: above Re the third is Fa (minor third).
    expect(gradoDiatonico(62, 2, 0, false)).toBe(65);
    expect(gradoDiatonico(60, -5, 0, false)).toBe(52); // sixth below Do = Mi
    expect(gradoDiatonico(64, -2, 0, false)).toBe(60); // third below Mi = Do
  });
  test('su Sol7 nel tempo forte, sopra un Re va su Fa o Si e mai su Mi', () => {
    const sol7 = [{ inizio: 0, pcs: pcsAccordo('G7') }];
    const h = armonizza([{ midi: 62, inizio: 0, durata: 1 }], { tonica: 0, minore: false, tipo: 'intelligente', accordi: sol7 });
    expect([65, 71]).toContain(h[0].midi);
    // Melody Do on Sol7: the plain third (Mi) is not in the chord, the smart voice moves.
    const h2 = armonizza([{ midi: 60, inizio: 0, durata: 1 }], { tonica: 0, minore: false, tipo: 'intelligente', accordi: sol7 });
    expect(h2[0].midi % 12).not.toBe(4);
    expect(h2[0].midi).toBeGreaterThan(60);
  });
  test('la voce sopra non incrocia mai la melodia e non fa salti oltre la quinta', () => {
    for (const f of FRASI) {
      const mel = leggiMelodia(f.melodia);
      const h = armonizza(mel, { tonica: f.tonica, minore: f.minore, tipo: 'intelligente', accordi: accordiFrase(f), battiti: f.battiti });
      h.forEach((n, i) => {
        expect(n.midi).toBeGreaterThan(mel[i].midi);
        if (i) expect(Math.abs(n.midi - h[i - 1].midi)).toBeLessThanOrEqual(9);
      });
      const sotto = armonizza(mel, { tonica: f.tonica, minore: f.minore, tipo: 'sesta-sotto' });
      sotto.forEach((n, i) => expect(n.midi).toBeLessThan(mel[i].midi));
    }
  });
  test('tempi forti e spostamento di ottava nell\'estensione', () => {
    expect([0, 1, 2, 3, 4, 0.5].map((t) => tempoForte(t))).toEqual([true, false, true, false, true, false]);
    expect(tempoForte(3, 3)).toBe(true);
    const l = inEstensione([{ midi: 72, inizio: 0, durata: 1 }, { midi: 76, inizio: 1, durata: 1 }], 48, 64);
    expect(l.map((n) => n.midi)).toEqual([60, 64]);
  });
});

describe('frasi e trascrizione', () => {
  test('ogni frase ha battute complete e accordi validi', () => {
    for (const f of FRASI) {
      const mel = leggiMelodia(f.melodia);
      const fine = mel[mel.length - 1].inizio + mel[mel.length - 1].durata;
      expect(fine, f.id).toBe(accordiFrase(f).length * f.battiti);
    }
    expect(FRASI.length).toBeGreaterThanOrEqual(10);
  });
  test('trascrive e quantizza una melodia cantata', () => {
    // 120 BPM: a beat is 0.5 s. Do for a beat, Re for a beat, Mi for two, with wobble and a blip.
    const traccia = [];
    for (let t = 0; t < 2; t += 0.02) {
      const base = t < 0.5 ? 60 : t < 1 ? 62 : 64;
      traccia.push({ t, midi: Math.abs(t - 0.7) < 0.01 ? 70 : base + Math.sin(t * 40) * 0.2 });
    }
    expect(trascrivi(traccia, { bpm: 120 })).toEqual([
      { midi: 60, inizio: 0, durata: 1 },
      { midi: 62, inizio: 1, durata: 1 },
      { midi: 64, inizio: 2, durata: 2 },
    ]);
  });
});
