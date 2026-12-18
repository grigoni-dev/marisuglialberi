// Tuner view: microphone, YIN, dial, strings, reference tone.
import type { Suonatore } from '../../lib/plettro/audio/synth';
import { frequenzaMidi, midiDaFrequenza, nomeMidi, ottava } from '../../lib/plettro/theory/notes';
import { consiglio, cordaPiuVicina, Mediana, yin, type Consiglio } from '../../lib/plettro/tuner/pitch';
import { STRUMENTI, type IdStrumento } from '../../lib/plettro/tuner/tunings';
import { S } from './stato';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

const TESTI: Record<Consiglio, string> = {
  lontano: 'Molto lontano: controlla di essere sulla corda giusta',
  ok: 'Ci sei quasi…',
  bassa: 'Troppo bassa: tendi la corda ↑',
  alta: 'Troppo alta: allenta la corda ↓',
};

export class Accordatore {
  private corda = 0;
  private mic: MediaStream | null = null;
  private analizzatore: AnalyserNode | null = null;
  private sorgente: MediaStreamAudioSourceNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private raf = 0;
  private ultima = 0;
  private ultimaStima = 0;
  private mediana = new Mediana(5);
  private okDa = 0;
  private suggerimento = '';

  constructor(private suono: Suonatore, private salva: () => void) {}

  private get strumento() {
    return STRUMENTI[S.inst];
  }
  private get corde() {
    return this.strumento.accordature[S.tun][1];
  }

  disegna() {
    const I = this.strumento;
    if (!I.accordature[S.tun]) S.tun = 0;
    $('#t-inst').innerHTML = Object.entries(STRUMENTI).map(([k, v]) => `<option value="${k}"${k === S.inst ? ' selected' : ''}>${v.nome}</option>`).join('');
    $('#t-tun').innerHTML = I.accordature.map(([nome, note], i) => `<option value="${i}"${i === S.tun ? ' selected' : ''}>${nome} · ${note.map((m) => nomeMidi(m, S.nota)).join(' ')}</option>`).join('');
    $<HTMLInputElement>('#t-a4').value = String(S.a4);
    $('#t-a4v').textContent = String(S.a4);
    $<HTMLInputElement>('#t-chrom').checked = S.chrom;
    $<HTMLInputElement>('#t-lock').checked = S.lock;
    const ms = this.corde;
    if (this.corda >= ms.length) this.corda = 0;
    $('#t-strings').innerHTML = ms.map((m, i) => `<button type="button" data-i="${i}" aria-pressed="${i === this.corda}" aria-label="Corda ${ms.length - i}: ${nomeMidi(m, S.nota)}">${nomeMidi(m, S.nota)}<small>${ms.length - i}ª</small></button>`).join('');
    let tacche = '';
    for (let c = -50; c <= 50; c += 10) {
      const a = (c / 50) * 60 * (Math.PI / 180);
      const r1 = c % 50 === 0 ? 100 : 106;
      tacche += `<line x1="${150 + Math.sin(a) * r1}" y1="${150 - Math.cos(a) * r1}" x2="${150 + Math.sin(a) * 114}" y2="${150 - Math.cos(a) * 114}" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>`;
    }
    $('#ticks').innerHTML = tacche;
    this.aggiornaTono();
  }

  collega() {
    $<HTMLSelectElement>('#t-inst').addEventListener('change', (e) => {
      S.inst = (e.target as HTMLSelectElement).value as IdStrumento;
      S.tun = 0;
      this.corda = 0;
      this.suono.spegniTono();
      this.disegna();
      this.salva();
      if (this.mic) this.preparaAnalisi();
    });
    $<HTMLSelectElement>('#t-tun').addEventListener('change', (e) => {
      S.tun = Number((e.target as HTMLSelectElement).value);
      this.corda = 0;
      this.suono.spegniTono();
      this.disegna();
      this.salva();
    });
    $<HTMLInputElement>('#t-a4').addEventListener('input', (e) => {
      S.a4 = Number((e.target as HTMLInputElement).value);
      this.suono.la = S.a4;
      $('#t-a4v').textContent = String(S.a4);
      if (this.suono.tonoAcceso) this.suono.accendiTono(this.corde[this.corda]);
      this.salva();
    });
    $<HTMLInputElement>('#t-chrom').addEventListener('change', (e) => { S.chrom = (e.target as HTMLInputElement).checked; this.salva(); });
    $<HTMLInputElement>('#t-lock').addEventListener('change', (e) => { S.lock = (e.target as HTMLInputElement).checked; this.salva(); });
    $('#t-strings').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      this.corda = Number(b.dataset.i);
      S.lock = true;
      $<HTMLInputElement>('#t-lock').checked = true;
      this.salva();
      this.segnaCorda();
      if (this.suono.tonoAcceso) this.suono.accendiTono(this.corde[this.corda]);
      else this.suono.pizzica(this.corde[this.corda], 0, 0.35);
      this.aggiornaTono();
    });
    $('#t-ref').addEventListener('click', () => {
      if (this.suono.tonoAcceso) this.suono.spegniTono();
      else this.suono.accendiTono(this.corde[this.corda]);
      this.aggiornaTono();
    });
    $('#t-mic').addEventListener('click', () => (this.mic ? this.ferma() : void this.avvia()));
  }

  private aggiornaTono() {
    const b = $('#t-ref');
    b.textContent = this.suono.tonoAcceso ? `Tono di riferimento: ${nomeMidi(this.corde[this.corda], S.nota)} · spegni` : 'Tono di riferimento: spento';
    b.setAttribute('aria-pressed', String(this.suono.tonoAcceso));
  }

  private segnaCorda(ok = false) {
    $('#t-strings').querySelectorAll<HTMLElement>('button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === this.corda));
      b.classList.toggle('ok', ok && i === this.corda && !S.chrom);
    });
  }

  private suggerisci(testo: string, ok = false) {
    if (testo === this.suggerimento) return;
    this.suggerimento = testo;
    const h = $('#t-hint');
    h.textContent = testo;
    h.classList.toggle('ok', ok);
  }

  private async avvia() {
    const msg = $('#t-msg');
    msg.hidden = true;
    this.suono.contesto(); // created inside the tap, as iOS requires
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia non disponibile');
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      this.mic = null;
      msg.hidden = false;
      msg.innerHTML = '<p><b>Il microfono non è disponibile.</b> Forse il permesso è stato negato, oppure la pagina non è aperta in https.</p><p>Per usare l\'accordatore che ascolta, consenti il microfono nelle impostazioni del browser e riprova. Intanto puoi accordare a orecchio: tocca una corda e accendi il <b>tono di riferimento</b>.</p>';
      return;
    }
    this.preparaAnalisi();
    $('#t-mic').textContent = 'Ferma il microfono';
    $('#t-mic').setAttribute('aria-pressed', 'true');
    this.suggerisci('In ascolto… suona una corda');
    this.ciclo();
  }

  /** Stop the microphone (also when leaving the section, so the mic light goes off). */
  ferma() {
    cancelAnimationFrame(this.raf);
    if (!this.mic) return;
    this.mic.getTracks().forEach((t) => t.stop());
    this.mic = null;
    this.sorgente?.disconnect();
    this.sorgente = null;
    this.mediana.azzera();
    $('#t-mic').textContent = 'Avvia il microfono';
    $('#t-mic').setAttribute('aria-pressed', 'false');
    this.suggerisci('Microfono spento');
  }

  private preparaAnalisi() {
    const ctx = this.suono.contesto();
    this.sorgente?.disconnect();
    this.analizzatore = ctx.createAnalyser();
    this.analizzatore.fftSize = this.strumento.finestra;
    this.buf = new Float32Array(this.analizzatore.fftSize);
    this.sorgente = ctx.createMediaStreamSource(this.mic!);
    this.sorgente.connect(this.analizzatore);
  }

  private ciclo = () => {
    this.raf = requestAnimationFrame(this.ciclo);
    const ora = performance.now();
    const I = this.strumento;
    if (ora - this.ultima < I.ogniMs || !this.analizzatore || !this.buf) return;
    this.ultima = ora;
    this.analizzatore.getFloatTimeDomainData(this.buf);
    const f = yin(this.buf, this.suono.contesto().sampleRate, { minHz: I.minHz, maxHz: I.maxHz });
    if (!f) {
      if (!this.mediana.vuota && ora - this.ultimaStima > 600) this.mediana.azzera();
      return;
    }
    this.ultimaStima = ora;
    const fm = this.mediana.aggiungi(f);
    const midi = midiDaFrequenza(fm, S.a4);
    const ms = this.corde;
    let obiettivo: number;
    if (S.chrom) obiettivo = Math.round(midi);
    else {
      if (!S.lock) {
        const c = cordaPiuVicina(midi, ms);
        if (c !== this.corda) { this.corda = c; this.segnaCorda(); }
      }
      obiettivo = ms[this.corda];
    }
    const cent = (midi - obiettivo) * 100;
    const mostrati = Math.max(-50, Math.min(50, cent));
    $('#needle').style.transform = `rotate(${(mostrati / 50) * 60}deg)`;
    $('#t-note').innerHTML = `${nomeMidi(obiettivo, S.nota)}<sub>${ottava(obiettivo)}</sub>`;
    $('#t-freq').textContent = `${fm.toFixed(1)} Hz · obiettivo ${frequenzaMidi(obiettivo, S.a4).toFixed(1)} Hz · ${cent > 0 ? '+' : ''}${cent.toFixed(0)} cent`;
    const c = consiglio(cent);
    const ok = c === 'ok';
    if (ok) { if (!this.okDa) this.okDa = ora; } else this.okDa = 0;
    const stabile = ok && ora - this.okDa > 400;
    this.suggerisci(stabile ? 'Accordata' : TESTI[c], stabile);
    this.segnaCorda(stabile);
  };
}
