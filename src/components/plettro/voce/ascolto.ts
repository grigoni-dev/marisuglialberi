// Microphone + YIN for the voice (70–1100 Hz), shared by every voice exercise.
import type { Suonatore } from '../../../lib/plettro/audio/synth';
import { midiDaFrequenza } from '../../../lib/plettro/theory/notes';
import { Mediana, yin } from '../../../lib/plettro/tuner/pitch';
import { VOCE_MAX_HZ, VOCE_MIN_HZ } from '../../../lib/plettro/voce/estensione';
import { S } from '../stato';

export type Ascoltatore = (ora: number, midi: number | null) => void;

export const MESSAGGIO_MICROFONO = '<p><b>Il microfono non è disponibile.</b> Forse il permesso è stato negato, oppure la pagina non è aperta in https.</p><p>Consenti il microfono nelle impostazioni del browser e riprova. Puoi sempre ascoltare gli esercizi e, per l\'estensione, inserire le note a mano.</p>';

export class Ascolto {
  private mic: MediaStream | null = null;
  private sorgente: MediaStreamAudioSourceNode | null = null;
  private analizzatore: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private raf = 0;
  private ultima = 0;
  private mediana = new Mediana(3);
  private ascoltatore: Ascoltatore | null = null;
  /** Raw stream, for recording. */
  get flusso() {
    return this.mic;
  }

  constructor(private suono: Suonatore) {}

  get attivo() {
    return this.mic !== null;
  }

  /** Ask for the microphone (from a user gesture). Returns false when denied or missing. */
  async apri(): Promise<boolean> {
    if (this.mic) return true;
    const ctx = this.suono.contesto();
    try {
      if (!navigator.mediaDevices?.getUserMedia) return false;
      // Echo cancellation on: the app plays notes while you sing, and we want your pitch, not ours.
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    } catch {
      this.mic = null;
      return false;
    }
    this.analizzatore = ctx.createAnalyser();
    this.analizzatore.fftSize = 2048;
    this.buf = new Float32Array(this.analizzatore.fftSize);
    this.sorgente = ctx.createMediaStreamSource(this.mic);
    this.sorgente.connect(this.analizzatore);
    return true;
  }

  /** Start sending estimates (~33 per second) to `fn`; replaces the previous listener. */
  ascolta(fn: Ascoltatore) {
    this.ascoltatore = fn;
    this.mediana.azzera();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.ciclo);
  }

  /** Stop listening but keep the microphone open. */
  pausa() {
    cancelAnimationFrame(this.raf);
    this.ascoltatore = null;
  }

  /** Close the microphone (leaving the section turns the mic light off). */
  chiudi() {
    this.pausa();
    this.mic?.getTracks().forEach((t) => t.stop());
    this.mic = null;
    this.sorgente?.disconnect();
    this.sorgente = null;
  }

  private ciclo = () => {
    this.raf = requestAnimationFrame(this.ciclo);
    const ora = performance.now();
    if (ora - this.ultima < 30 || !this.analizzatore || !this.buf || !this.ascoltatore) return;
    this.ultima = ora;
    this.analizzatore.getFloatTimeDomainData(this.buf);
    const f = yin(this.buf, this.suono.contesto().sampleRate, { minHz: VOCE_MIN_HZ, maxHz: VOCE_MAX_HZ, soglia: 0.12, sogliaRms: 0.01 });
    this.ascoltatore(this.suono.contesto().currentTime, f ? midiDaFrequenza(this.mediana.aggiungi(f), S.a4) : null);
  };
}
