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
  private canali = new Map<string, GainNode>();
  private attive = new Set<AudioScheduledSourceNode>();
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

  /** A named output with its own volume (e.g. "melodia", "accompagnamento", "metronomo"). */
  canale(nome: string): GainNode {
    let g = this.canali.get(nome);
    if (!g) {
      const ctx = this.contesto();
      g = ctx.createGain();
      g.connect(this.master!);
      this.canali.set(nome, g);
    }
    return g;
  }

  volume(nome: string, v: number) {
    this.canale(nome).gain.value = v;
  }

  /** Current audio clock (seconds); creates the context if needed. */
  get ora() {
    return this.contesto().currentTime;
  }

  private segui(n: AudioScheduledSourceNode) {
    this.attive.add(n);
    n.onended = () => this.attive.delete(n);
  }

  /** Stop everything scheduled (exercises, phrases), not the reference tone. */
  zittisci() {
    for (const n of this.attive) { try { n.stop(); } catch { /* already stopped */ } }
    this.attive.clear();
  }

  /** `quando` is relative to now unless `assoluto`. */
  pizzica(midi: number, quando = 0, volume = 0.32, canale?: string, assoluto = false) {
    const ctx = this.contesto();
    const s = ctx.createBufferSource();
    const v = ctx.createGain();
    s.buffer = this.buffer(midi);
    v.gain.value = volume;
    s.connect(v);
    v.connect(canale ? this.canale(canale) : this.master!);
    s.start(assoluto ? quando : ctx.currentTime + quando);
    this.segui(s);
  }

  /** Strum low to high, 35 ms between strings. */
  pennata(midi: readonly number[], quando = 0, spazio = 0.035, canale?: string, assoluto = false) {
    midi.forEach((m, i) => this.pizzica(m, quando + i * spazio, 0.26, canale, assoluto));
  }

  /**
   * A soft sung-like note (triangle + sine, gentle attack and release) to sing along with.
   * Times are absolute on the audio clock.
   */
  nota(midi: number, inizio: number, durata: number, volume = 0.3, canale?: string) {
    const ctx = this.contesto();
    const f = frequenzaMidi(midi, this.la);
    const g = ctx.createGain();
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.value = f;
    o2.frequency.value = f * 2;
    g2.gain.value = 0.25;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(canale ? this.canale(canale) : this.master!);
    const fine = inizio + Math.max(0.08, durata);
    g.gain.setValueAtTime(0, inizio);
    g.gain.linearRampToValueAtTime(volume, inizio + 0.04);
    g.gain.setValueAtTime(volume, fine - 0.06);
    g.gain.linearRampToValueAtTime(0, fine);
    for (const o of [o1, o2]) { o.start(inizio); o.stop(fine + 0.02); this.segui(o); }
  }

  /** A glide between two notes (sirens). */
  scivolata(da: number, a: number, inizio: number, durata: number, volume = 0.28, canale?: string) {
    const ctx = this.contesto();
    const g = ctx.createGain();
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(frequenzaMidi(da, this.la), inizio);
    o.frequency.exponentialRampToValueAtTime(frequenzaMidi(a, this.la), inizio + durata);
    o.connect(g);
    g.connect(canale ? this.canale(canale) : this.master!);
    g.gain.setValueAtTime(0, inizio);
    g.gain.linearRampToValueAtTime(volume, inizio + 0.05);
    g.gain.setValueAtTime(volume, inizio + durata - 0.06);
    g.gain.linearRampToValueAtTime(0, inizio + durata);
    o.start(inizio);
    o.stop(inizio + durata + 0.02);
    this.segui(o);
  }

  /** Metronome click: a short pitched blip; louder and higher on accents. */
  clic(quando: number, livello: 'forte' | 'medio' | 'debole' | 'sotto' | 'conto') {
    const ctx = this.contesto();
    const freq = { forte: 1760, medio: 1320, debole: 1046, sotto: 880, conto: 1175 }[livello];
    const vol = { forte: 0.9, medio: 0.7, debole: 0.55, sotto: 0.3, conto: 0.7 }[livello];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    o.connect(g);
    g.connect(this.canale('metronomo'));
    g.gain.setValueAtTime(vol * 0.35, quando);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.045);
    o.start(quando);
    o.stop(quando + 0.05);
  }

  /** A held chord (drone) until the returned function is called. */
  tieni(midi: readonly number[], volume = 0.12, canale?: string): () => void {
    const ctx = this.contesto();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = 1800;
    g.connect(lp);
    lp.connect(canale ? this.canale(canale) : this.master!);
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.3);
    const osc = midi.map((m) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = frequenzaMidi(m, this.la);
      o.detune.value = (Math.random() - 0.5) * 6;
      o.connect(g);
      o.start(t);
      return o;
    });
    return () => {
      const f = ctx.currentTime;
      g.gain.cancelScheduledValues(f);
      g.gain.setValueAtTime(g.gain.value, f);
      g.gain.linearRampToValueAtTime(0, f + 0.25);
      osc.forEach((o) => o.stop(f + 0.3));
    };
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
