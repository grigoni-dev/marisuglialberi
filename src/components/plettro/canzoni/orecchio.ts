// Listening mode: the microphone, a fine spectrum, and the chord follower that moves the lyrics.
import type { Suonatore } from '../../../lib/plettro/audio/synth';
import { cromagramma, type Inseguitore } from '../../../lib/plettro/ascolto/accordi';

/** Frames per second the follower gets: enough to feel a chord change, light on the battery. */
const OGNI_MS = 50;

export class Orecchio {
  private mic: MediaStream | null = null;
  private sorgente: MediaStreamAudioSourceNode | null = null;
  private analizzatore: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private suono: Suonatore) {}

  get attivo() {
    return this.timer !== undefined;
  }

  /** Ask for the microphone (from a user gesture). False when denied or missing. */
  async apri(): Promise<boolean> {
    if (this.mic) return true;
    if (!navigator.mediaDevices?.getUserMedia) return false;
    const ctx = this.suono.contesto();
    try {
      // Music, not speech: the phone's voice filters would cut the guitar out.
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      this.mic = null;
      return false;
    }
    if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
    this.analizzatore = ctx.createAnalyser();
    // ~0.17 s at 48 kHz, 5.9 Hz per bin: fine enough to tell E2 from F2.
    this.analizzatore.fftSize = 8192;
    this.analizzatore.smoothingTimeConstant = 0.5;
    this.analizzatore.minDecibels = -110;
    this.buf = new Float32Array(this.analizzatore.frequencyBinCount);
    this.sorgente = ctx.createMediaStreamSource(this.mic);
    this.sorgente.connect(this.analizzatore);
    return true;
  }

  /** Feed the follower; `quandoRiga` gets the line each time the position moves. */
  avvia(seguito: () => Inseguitore | null, quandoRiga: (riga: number) => void) {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const a = this.analizzatore;
      const ins = seguito();
      if (!a || !this.buf || !ins) return;
      a.getFloatFrequencyData(this.buf);
      const r = ins.passo(cromagramma(this.buf, a.context.sampleRate, a.fftSize), performance.now());
      if (r !== null) quandoRiga(r);
    }, OGNI_MS);
  }

  /** Stop and close the microphone (the browser's mic indicator goes off). */
  chiudi() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.mic?.getTracks().forEach((t) => t.stop());
    this.mic = null;
    this.sorgente?.disconnect();
    this.sorgente = null;
    this.analizzatore = null;
  }
}
