import { describe, expect, it } from 'vitest';
import { cromagramma, eventi, Inseguitore, sagoma, somiglianza } from '../ascolto/accordi';
import { leggiCanzone } from '../songs/canzone';
import { leggiSimbolo } from '../songs/simboli';

const SR = 48000;
const FFT = 8192;
const s = (t: string) => leggiSimbolo(t)!;

// Guitar voicings as MIDI notes (open chords), to build realistic spectra.
const FORME: Record<string, number[]> = {
  C: [48, 52, 55, 60, 64],
  G: [43, 47, 50, 55, 59, 67],
  Am: [45, 52, 57, 60, 64],
  F: [41, 48, 53, 57, 60, 65],
  D: [50, 57, 62, 66],
  Em: [40, 47, 52, 55, 59, 64],
  E: [40, 47, 52, 56, 59, 64],
  Dm: [50, 57, 62, 65],
};

/** A fake analyser spectrum in dB: each string with five harmonics over a noise floor. */
function spettro(note: number[], { rumore = -95, livello = -30, seme = 1 } = {}) {
  let x = seme;
  const caso = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const db = new Float32Array(FFT / 2).map(() => rumore + caso() * 8);
  const hz = SR / FFT;
  for (const m of note) {
    const f0 = 440 * 2 ** ((m - 69) / 12);
    for (let h = 1; h <= 5; h++) {
      const pos = (f0 * h) / hz;
      const i = Math.round(pos);
      if (i >= db.length - 1) continue;
      const picco = livello - 20 * Math.log10(h) - caso() * 3;
      // Spread over neighbouring bins as a real window would.
      for (let d = -1; d <= 1; d++) {
        const v = picco - 12 * Math.abs(i + d - pos);
        if (v > db[i + d]) db[i + d] = v;
      }
    }
  }
  return db;
}

const croma = (nome: string, o = {}) => cromagramma(spettro(FORME[nome], o), SR, FFT)!;

describe('cromagramma', () => {
  it('le note di un accordo vengono fuori dallo spettro', () => {
    const c = croma('C');
    const forti = c.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, i]) => i).sort((a, b) => a - b);
    expect(forti).toEqual([0, 4, 7]);
  });

  it('il silenzio non è un accordo', () => {
    expect(cromagramma(new Float32Array(FFT / 2).fill(-120), SR, FFT)).toBeNull();
    expect(cromagramma(spettro(FORME.C, { livello: -90, rumore: -100 }), SR, FFT)).toBeNull();
  });

  it('ogni accordo somiglia di più alla sua sagoma che alle altre', () => {
    for (const [nome] of Object.entries(FORME)) {
      const c = croma(nome);
      const mia = somiglianza(c, sagoma(s(nome)));
      for (const altro of Object.keys(FORME)) {
        if (altro !== nome) expect(mia).toBeGreaterThan(somiglianza(c, sagoma(s(altro))));
      }
      expect(mia).toBeGreaterThan(0.8);
    }
  });

  it('la sagoma segue il trasporto (suona un tono sopra: Do diventa Re)', () => {
    expect(somiglianza(sagoma(s('C'), 2), sagoma(s('D')))).toBeCloseTo(1, 5);
    expect(somiglianza(croma('D'), sagoma(s('C'), 2))).toBeGreaterThan(0.8);
  });
});

const CANZONE = leggiCanzone(`{title: Prova}
[C]Prima riga con [G]due accordi
[Am]Seconda [F]riga
[F]Terza riga, stesso accordo
[C]Quarta [G]riga
e qui si canta soltanto
[Am]Ultima riga`);

describe('eventi', () => {
  it('in ordine, con la riga, e un accordo ripetuto subito dopo conta una volta', () => {
    const ev = eventi(CANZONE);
    expect(ev.map((e) => e.riga)).toEqual([0, 0, 1, 1, 3, 3, 5]);
    expect(ev).toHaveLength(7);
  });
});

/** Play a list of chords, each for `ms` milliseconds, at 30 frames per second. */
function suona(t: Inseguitore, accordi: (string | null)[], ms = 1500, inizio = 0) {
  const righe: number[] = [];
  let ora = inizio;
  let seme = 1;
  for (const a of accordi) {
    for (let k = 0; k < ms / 33; k++) {
      const r = t.passo(a ? croma(a, { seme: seme++ }) : null, ora);
      if (r !== null) righe.push(r);
      ora += 33;
    }
  }
  return { righe, ora };
}

describe('inseguitore', () => {
  it('segue la canzone accordo per accordo e salta la riga senza accordi', () => {
    const t = new Inseguitore(eventi(CANZONE));
    const { righe } = suona(t, ['C', 'G', 'Am', 'F', 'C', 'G', 'Am']);
    expect(righe).toEqual([0, 0, 1, 1, 3, 3, 5]);
    expect(t.fine).toBe(true);
  });

  it('un colpo veloce non basta: serve che l’accordo duri', () => {
    const t = new Inseguitore(eventi(CANZONE));
    suona(t, ['C']);
    suona(t, ['G'], 200, 10_000);
    expect(t.pos).toBe(0);
  });

  it('se suoni altro (un assolo, un errore) aspetta e non salta', () => {
    const t = new Inseguitore(eventi(CANZONE));
    suona(t, ['C', 'G']);
    const { righe } = suona(t, ['E', 'D', 'Em'], 1500, 10_000);
    expect(righe).toEqual([]);
    expect(t.pos).toBe(1);
  });

  it('regge una voce che canta sopra, anche con note fuori dall’accordo', () => {
    const t = new Inseguitore(eventi(CANZONE));
    const melodia = [67, 69, 71, 72, 74, 76, 65];
    const seq = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am'];
    const righe: number[] = [];
    let ora = 0;
    seq.forEach((a, k) => {
      for (let f = 0; f < 45; f++) {
        // The voice is as loud as the guitar and changes note every ~300 ms.
        const voce = melodia[(k + Math.floor(f / 9)) % melodia.length];
        const db = spettro([...FORME[a], voce], { seme: k * 100 + f + 1 });
        const r = t.passo(cromagramma(db, SR, FFT), ora);
        if (r !== null) righe.push(r);
        ora += 33;
      }
    });
    expect(righe).toEqual([0, 0, 1, 1, 3, 3, 5]);
  });

  it('il silenzio non muove niente', () => {
    const t = new Inseguitore(eventi(CANZONE));
    suona(t, ['C', null, null]);
    expect(t.pos).toBe(0);
  });

  it('un accordo saltato: va avanti di due, mai di più', () => {
    const t = new Inseguitore(eventi(CANZONE));
    suona(t, ['C']);
    // G skipped: Am is two ahead and clearly different from C and G.
    const { righe } = suona(t, ['Am'], 2000, 10_000);
    expect(righe).toEqual([1]);
    expect(t.pos).toBe(2);
    // Three ahead (C at event 4 after Am at 2) is never reached in one jump.
    const t2 = new Inseguitore(eventi(CANZONE));
    suona(t2, ['C', 'G', 'Am']);
    suona(t2, ['G'], 3000, 20_000);
    expect(t2.pos).toBeLessThanOrEqual(4);
  });

  it('correzione a mano: un tocco su una riga riparte da lì', () => {
    const t = new Inseguitore(eventi(CANZONE));
    t.imposta(3);
    expect(t.riga).toBe(3);
    expect(t.pos).toBe(4);
    const { righe } = suona(t, ['C', 'G', 'Am']);
    expect(righe).toEqual([3, 5]);
    // A line without chords: the chord before it.
    t.imposta(4);
    expect(t.pos).toBe(5);
  });
});
