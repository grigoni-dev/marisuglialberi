// Metronome: lookahead scheduler on the audio clock, flash, spoken count-in, and its view.
import type { Suonatore } from '../../lib/plettro/audio/synth';
import { inOttavi, limitaBpm, numeroParlato, Pianificatore, tempo, TEMPI, type Colpo, type IdTempo, type Impostazioni, type Suddivisione } from '../../lib/plettro/audio/metronomo';
import { BattitoATocco } from '../../lib/plettro/songs/tempo';
import { S, salva } from './stato';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

const OGNI_MS = 25;
const ANTICIPO = 0.1;

export interface OpzioniAvvio {
  /** Speak the count-in numbers (where the browser has a voice). */
  voce?: boolean;
  /** Stop after the count-in. */
  soloConto?: boolean;
  /** Called on the downbeat after the count-in. */
  quandoMusica?: () => void;
}

/** The audio engine, shared by the Metronome section, the reader and the stage. */
export class MotoreMetronomo {
  private piano: Pianificatore | null = null;
  private timer = 0;
  private raf = 0;
  private coda: Colpo[] = [];
  private parlati: ReturnType<typeof setTimeout>[] = [];
  private inizioMusica = 0;
  private musicaPartita = false;
  private opz: OpzioniAvvio = {};
  private suColpi = new Set<(c: Colpo) => void>();
  private suFine = new Set<() => void>();
  /** Visual beat: `fn` is called when a click actually sounds. */
  colpo(fn: (c: Colpo) => void) {
    this.suColpi.add(fn);
  }
  /** Called whenever the metronome stops. */
  fine(fn: () => void) {
    this.suFine.add(fn);
  }

  constructor(private suono: Suonatore) {}

  get attivo() {
    return this.piano !== null;
  }

  avvia(imp: Impostazioni, opz: OpzioniAvvio = {}) {
    this.ferma();
    const ctx = this.suono.contesto();
    this.opz = opz;
    const inizio = ctx.currentTime + 0.12;
    this.piano = new Pianificatore({ ...imp }, inizio);
    this.inizioMusica = Pianificatore.inizioMusica(imp, inizio);
    this.musicaPartita = false;
    this.programma();
    this.timer = window.setInterval(() => this.programma(), OGNI_MS);
    this.raf = requestAnimationFrame(this.guarda);
  }

  /** New BPM, accent or subdivision while running. */
  aggiorna(imp: Impostazioni) {
    if (this.piano) this.piano.impostazioni = { ...imp, conto: this.piano.impostazioni.conto };
  }

  ferma() {
    clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
    this.parlati.forEach(clearTimeout);
    this.parlati = [];
    this.coda = [];
    const eraAttivo = this.piano !== null;
    this.piano = null;
    if (eraAttivo) this.suFine.forEach((f) => f());
  }

  private programma() {
    if (!this.piano) return;
    const ctx = this.suono.contesto();
    for (const c of this.piano.fino(ctx.currentTime + ANTICIPO)) {
      if (this.opz.soloConto && c.battuta >= 0) {
        // Count-in done: no more clicks; the watcher fires quandoMusica on time.
        clearInterval(this.timer);
        return;
      }
      this.suono.clic(c.quando, c.livello);
      this.coda.push(c);
      if (c.numero && this.opz.voce) this.parla(c.numero, c.quando - ctx.currentTime);
    }
  }

  private parla(n: number, tra: number) {
    if (!('speechSynthesis' in window)) return;
    this.parlati.push(setTimeout(() => {
      const u = new SpeechSynthesisUtterance(numeroParlato(n));
      u.lang = 'it-IT';
      u.rate = 1.4;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }, Math.max(0, tra * 1000 - 40)));
  }

  private guarda = () => {
    const ora = this.suono.contesto().currentTime;
    while (this.coda.length && this.coda[0].quando <= ora) {
      const c = this.coda.shift()!;
      this.suColpi.forEach((f) => f(c));
    }
    if (!this.musicaPartita && ora >= this.inizioMusica) {
      this.musicaPartita = true;
      this.opz.quandoMusica?.();
      if (this.opz.soloConto) { this.ferma(); return; }
    }
    if (this.piano) this.raf = requestAnimationFrame(this.guarda);
  };
}

/** Light up an element on a beat: strong beats fill, others outline. */
export function lampeggia(el: HTMLElement, c: Colpo) {
  el.dataset.l = c.livello;
  el.classList.remove('pl-luce-on');
  void el.offsetWidth;
  el.classList.add('pl-luce-on');
  clearTimeout(Number(el.dataset.t));
  el.dataset.t = String(setTimeout(() => el.classList.remove('pl-luce-on'), 110));
}

const SUDDIVISIONI: [Suddivisione, string][] = [[1, 'Nessuna'], [2, 'Ottavi'], [3, 'Terzine'], [4, 'Sedicesimi']];

export class VistaMetronomo {
  private tap = new BattitoATocco();

  constructor(private motore: MotoreMetronomo) {}

  private get imp(): Impostazioni {
    const m = S.metro;
    return { bpm: m.bpm, tempo: m.tempo, accento: m.accento, suddivisione: m.sudd, conto: m.conto };
  }

  disegna() {
    const m = S.metro;
    const T = tempo(m.tempo);
    $('#m-bpm').textContent = String(m.bpm);
    $<HTMLInputElement>('#m-range').value = String(m.bpm);
    $('#m-tempo').innerHTML = TEMPI.map((t) => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === m.tempo}">${t.id}</button>`).join('');
    $('#m-sudd').innerHTML = SUDDIVISIONI.map(([v, n]) => {
      const no = inOttavi(T) && v > 2;
      return `<button type="button" data-s="${v}" aria-pressed="${v === m.sudd && !no}"${no ? ' disabled' : ''}>${inOttavi(T) && v === 2 ? 'Doppi' : n}</button>`;
    }).join('');
    $('#m-conto').querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.c) === m.conto)));
    $<HTMLInputElement>('#m-accento').checked = m.accento;
    $<HTMLInputElement>('#m-voce').checked = m.voce;
    $<HTMLInputElement>('#m-vol').value = String(Math.round(m.volume * 100));
    $('#m-unita').textContent = inOttavi(T) ? 'BPM (ottavi)' : 'BPM';
    $('#m-punti').innerHTML = Array.from({ length: T.pulsazioni }, (_, i) => `<i data-p="${i}"></i>`).join('');
    this.suono();
  }

  private suono() {
    const attivo = this.motore.attivo;
    const b = $('#m-avvia');
    b.setAttribute('aria-pressed', String(attivo));
    b.lastElementChild!.textContent = attivo ? 'Ferma' : 'Avvia';
    b.firstElementChild!.className = attivo ? 'pl-pausa' : 'pl-triangolo';
  }

  private cambia() {
    S.metro.bpm = limitaBpm(S.metro.bpm);
    salva();
    if (this.motore.attivo) this.motore.aggiorna(this.imp);
    this.disegna();
  }

  collega(suono: Suonatore) {
    suono.volume('metronomo', S.metro.volume);
    this.motore.colpo((c) => {
      if ($('#v-metronomo').hidden) return;
      lampeggia($('#m-luce'), c);
      $('#m-numero').textContent = c.livello === 'sotto' ? $('#m-numero').textContent : String(c.numero || c.pulsazione + 1);
      $('#m-punti').querySelectorAll<HTMLElement>('i').forEach((i) => i.classList.toggle('on', Number(i.dataset.p) === c.pulsazione && c.battuta >= 0));
    });
    this.motore.fine(() => { this.suono(); $('#m-numero').textContent = ''; });
    $('#m-avvia').addEventListener('click', () => {
      if (this.motore.attivo) this.motore.ferma();
      else this.motore.avvia(this.imp, { voce: S.metro.voce });
      this.suono();
    });
    $('#m-meno').addEventListener('click', () => { S.metro.bpm--; this.cambia(); });
    $('#m-piu').addEventListener('click', () => { S.metro.bpm++; this.cambia(); });
    $('#m-range').addEventListener('input', (e) => { S.metro.bpm = Number((e.target as HTMLInputElement).value); this.cambia(); });
    $('#m-tap').addEventListener('click', () => {
      const bpm = this.tap.tocca(performance.now());
      if (bpm) { S.metro.bpm = bpm; this.cambia(); }
      $('#m-tap').textContent = bpm ? `Batti il tempo · ${bpm}` : 'Batti il tempo · continua…';
    });
    $('#m-tempo').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
      if (!b) return;
      S.metro.tempo = b.dataset.t as IdTempo;
      if (inOttavi(tempo(S.metro.tempo)) && S.metro.sudd > 2) S.metro.sudd = 1;
      this.cambia();
    });
    $('#m-sudd').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-s]');
      if (!b || b.disabled) return;
      S.metro.sudd = Number(b.dataset.s) as Suddivisione;
      this.cambia();
    });
    $('#m-conto').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
      if (!b) return;
      S.metro.conto = Number(b.dataset.c) as 0 | 1 | 2;
      this.cambia();
    });
    $('#m-accento').addEventListener('change', (e) => { S.metro.accento = (e.target as HTMLInputElement).checked; this.cambia(); });
    $('#m-voce').addEventListener('change', (e) => { S.metro.voce = (e.target as HTMLInputElement).checked; salva(); });
    $('#m-vol').addEventListener('input', (e) => {
      S.metro.volume = Number((e.target as HTMLInputElement).value) / 100;
      suono.volume('metronomo', S.metro.volume);
      salva();
    });
    // Space starts and stops while the section is open (not on a focused control).
    document.addEventListener('keydown', (e) => {
      if ($('#v-metronomo').hidden || e.key !== ' ') return;
      if ((e.target as HTMLElement).closest('input, textarea, select, button, a, summary')) return;
      e.preventDefault();
      $('#m-avvia').click();
    });
  }
}
