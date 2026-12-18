// Sound: Karplus-Strong pluck, strum, arpeggio and the reference tone.
// The sample generation is pure and testable; the player wraps a Web Audio context,
// which must be created or resumed only after a user gesture (iOS).

import { frequenzaMidi } from '../theory/notes';

/** Karplus-Strong plucked string as raw samples. */
export function campioniPizzico(freq: number, sampleRate: number, { secondi = 2.6, smorzamento = 0.996, caso = Math.random } = {}): Float32Array {
  const N = Math.max(2, Math.round(sampleRate / freq));
  const L = Math.floor(sampleRate * secondi);
  const y = new Float32Array(L);
  // Low-passed noise burst: a softer, rounder attack.
  let prec = 0;
  for (let i = 0; i < Math.min(N, L); i++) {
    prec = 0.5 * prec + 0.5 * (caso() * 2 - 1);
    y[i] = prec * 0.5;
  }
  for (let i = N; i < L; i++) y[i] = smorzamento * 0.5 * (y[i - N] + y[i - N - 1 >= 0 ? i - N - 1 : 0]);
  return y;
}

type ContestoAudio = AudioContext;

export class Suonatore {
  private ctx: ContestoAudio | null = null;
  private master: GainNode | null = null;
  private cache = new Map<string, AudioBuffer>();
  private rif: { o1: OscillatorNode; o2: OscillatorNode; g: GainNode } | null = null;
  la = 440;

  /** Create or resume the context. Call only from a user gesture. */
  contesto(): ContestoAudio {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new C();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      const lp = this.ctx.createBiquadFilter();
      lp.frequency.value = 5000;
      this.master.connect(lp);
      lp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private buffer(midi: number): AudioBuffer {
    const k = `${midi}@${this.la}`;
    const c = this.cache.get(k);
    if (c) return c;
    const ctx = this.contesto();
    const dati = campioniPizzico(frequenzaMidi(midi, this.la), ctx.sampleRate, { smorzamento: midi < 45 ? 0.997 : 0.995 });
    const b = ctx.createBuffer(1, dati.length, ctx.sampleRate);
    b.getChannelData(0).set(dati);
    this.cache.set(k, b);
    return b;
  }

  pizzica(midi: number, quando = 0, volume = 0.32) {
    const ctx = this.contesto();
    const s = ctx.createBufferSource();
    const v = ctx.createGain();
    s.buffer = this.buffer(midi);
    v.gain.value = volume;
    s.connect(v);
    v.connect(this.master!);
    s.start(ctx.currentTime + quando);
  }

  /** Strum low to high, 35 ms between strings. */
  pennata(midi: readonly number[], quando = 0, spazio = 0.035) {
    midi.forEach((m, i) => this.pizzica(m, quando + i * spazio, 0.26));
  }

  arpeggio(midi: readonly number[], spazio = 0.32) {
    midi.forEach((m, i) => this.pizzica(m, i * spazio));
  }

  get tonoAcceso() {
    return this.rif !== null;
  }

  /** Continuous reference tone: triangle plus a soft second harmonic, low-passed. */
  accendiTono(midi: number) {
    this.spegniTono();
    const ctx = this.contesto();
    const f = frequenzaMidi(midi, this.la);
    const g = ctx.createGain();
    const g2 = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.value = f;
    o2.frequency.value = f * 2;
    lp.frequency.value = 2500;
    g2.gain.value = 0.3;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(lp);
    lp.connect(this.master!);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 0.08);
    o1.start();
    o2.start();
    this.rif = { o1, o2, g };
  }

  spegniTono() {
    if (!this.rif || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.rif.g.gain.cancelScheduledValues(t);
    this.rif.g.gain.setValueAtTime(this.rif.g.gain.value, t);
    this.rif.g.gain.linearRampToValueAtTime(0, t + 0.05);
    this.rif.o1.stop(t + 0.06);
    this.rif.o2.stop(t + 0.06);
    this.rif = null;
  }
}
