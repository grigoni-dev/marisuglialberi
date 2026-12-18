// Karaoke on the big screen (#canzoni/karaoke/<setlist>): a band member's laptop, plugged into a
// monitor or projector, joins the live setlist as a screen. It follows the song the stage phones
// are on and the line they send (heard by «Ascolta» or tapped); it never leads. Lyrics come from
// the band's own songbook on this laptop, behind the sign-in: they never sit at a public address.
import * as P from '../../../lib/giochi/pixel';
import { durataRiga, parolaAl, prossimaCantata, righeKaraoke, tempiParole, type RigaKaraoke } from '../../../lib/plettro/karaoke';
import { S } from '../stato';
import * as A from './archivio';
import { bandConfigurata } from './band';
import { DalVivo } from './dalvivo';
import { rigaDa, type Posto } from './insieme';
import { schermoIntero, SchermoAcceso } from './palco';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ridotto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A note for the instrumental lines. */
const NOTA = [
  '...llll',
  '...l..l',
  '...l..l',
  '...l..l',
  '.lll.ll',
  'llll.ll',
  '.ll....',
];

const urlDi = (s: P.Sprite) => s.tela.toDataURL();

export class Karaoke {
  private dalVivo: DalVivo | null = null;
  private scaletta: A.Scaletta | null = null;
  private brano: A.Brano | null = null;
  private righe: RigaKaraoke[] = [];
  /** Line on screen; −1 = the first line is waiting for the band to start. */
  private riga = -1;
  /** Time of the last line signal used, so the same signal isn't applied twice. */
  private rigaDal = 0;
  private tempi: number[] = [];
  private inizio = 0;
  private anima = 0;
  private conto: ReturnType<typeof setTimeout>[] = [];
  private inCartello = false;
  private fermo: ReturnType<typeof setTimeout> | undefined;
  private schermo = new SchermoAcceso();
  private disegnata = false;
  private aperta = '';

  /** Open the screen for setlist `id`. */
  async apri(id: string) {
    if (this.aperta === id) return;
    this.chiudi();
    const s = await A.scaletta(id);
    if (!s) { location.hash = 'canzoni/scalette'; return; }
    this.aperta = id;
    this.scaletta = s;
    this.preparaBand();
    document.documentElement.classList.add('pl-karaoke-on');
    $<HTMLAnchorElement>('#c-k-esci').href = `#canzoni/scaletta/${s.id}`;
    $('#c-k-scaletta').textContent = s.nome;
    void this.schermo.accendi();
    this.attesa();
    this.muovi();
    if (bandConfigurata && S.band) {
      this.dalVivo = new DalVivo((p) => void this.segui(p), () => this.cambiato(), true);
      await this.dalVivo.entra(s.id, s.brani, '');
      this.stato();
    } else {
      // Without the live setlist the laptop drives itself, by keyboard.
      this.stato();
      if (s.brani[0]) await this.carica(s.brani[0]);
    }
  }

  chiudi() {
    if (!this.aperta) return;
    this.aperta = '';
    void this.dalVivo?.esci();
    this.dalVivo = null;
    this.fermaConto();
    cancelAnimationFrame(this.anima);
    clearTimeout(this.fermo);
    document.documentElement.classList.remove('pl-karaoke-on', 'pl-k-quieto');
    for (const id of ['#c-k-ora', '#c-k-dopo', '#c-k-titolo', '#c-k-c-titolo']) $(id).innerHTML = '';
    this.brano = null;
    this.righe = [];
    void this.schermo.rilascia();
    if (document.fullscreenElement) void schermoIntero(false);
  }

  /* ---------- Following the stage ---------- */

  private async segui(p: Posto) {
    if (p.brano && p.brano !== this.brano?.id) await this.carica(p.brano);
  }

  private cambiato() {
    this.stato();
    if (!this.dalVivo || !this.brano) return;
    const r = rigaDa(this.dalVivo.posti, this.brano.id);
    if (r && r.dal > this.rigaDal) {
      this.rigaDal = r.dal;
      this.vaiA(r.riga);
    }
  }

  private stato() {
    const el = $('#c-k-stato');
    if (!this.dalVivo) { el.textContent = 'Senza collegamento: frecce per le righe, N e P per le canzoni'; return; }
    if (!this.dalVivo.attivo) { el.textContent = 'Mi collego…'; return; }
    el.textContent = this.dalVivo.posti.some((p) => !p.schermo) ? 'Collegato al palco' : 'In attesa del palco';
  }

  /* ---------- Songs ---------- */

  private async carica(id: string) {
    const b = await A.brano(id);
    if (!b || !this.aperta) return;
    this.brano = b;
    this.righe = righeKaraoke(A.canzoneDi(b));
    this.riga = -1;
    this.tempi = [];
    $('#c-k-titolo').textContent = b.titolo;
    $('#c-karaoke').style.setProperty('--k-battito', `${60 / (b.bpm && b.bpm >= 30 ? b.bpm : 100)}s`);
    this.cartello(b);
    this.cambiato();
  }

  /** Between songs: «Prossima canzone», the title, «Pronti?» and 3-2-1. A line signal cuts it short. */
  private cartello(b: A.Brano) {
    this.fermaConto();
    this.inCartello = true;
    $('#c-k-righe').hidden = true;
    $('#c-k-pallina').hidden = true;
    $('#c-k-cartello').hidden = false;
    $('#c-k-c-sopra').textContent = 'Prossima canzone';
    $('#c-k-c-titolo').textContent = b.titolo;
    $('#c-k-c-artista').textContent = b.artista;
    $('#c-k-c-sotto').textContent = 'Pronti?';
    $('#c-k-conto').textContent = '';
    const passo = (n: number) => () => {
      const el = $('#c-k-conto');
      el.textContent = String(n);
      el.classList.remove('pl-k-batti');
      void el.offsetWidth;
      el.classList.add('pl-k-batti');
    };
    this.conto = [
      setTimeout(passo(3), 2500), setTimeout(passo(2), 3500), setTimeout(passo(1), 4500),
      setTimeout(() => this.mostraTesto(), 5500),
    ];
  }

  private fermaConto() {
    for (const t of this.conto) clearTimeout(t);
    this.conto = [];
  }

  /** Waiting for the band: no song yet. */
  private attesa() {
    this.fermaConto();
    this.inCartello = true;
    $('#c-k-righe').hidden = true;
    $('#c-k-pallina').hidden = true;
    $('#c-k-cartello').hidden = false;
    $('#c-k-c-sopra').textContent = 'Karaoke';
    $('#c-k-c-titolo').textContent = 'Mari sugli alberi';
    $('#c-k-c-artista').textContent = '';
    $('#c-k-c-sotto').textContent = 'Tra poco si canta tutti insieme';
    $('#c-k-conto').textContent = '';
  }

  private mostraTesto() {
    this.fermaConto();
    this.inCartello = false;
    $('#c-k-cartello').hidden = true;
    $('#c-k-righe').hidden = false;
    this.disegna();
  }

  /* ---------- Lines ---------- */

  /** The band is on line `i`: show it and start pacing its words. */
  private vaiA(i: number) {
    if (!this.brano || !this.righe.length) return;
    this.riga = Math.max(0, Math.min(this.righe.length - 1, i));
    const r = this.righe[this.riga];
    this.tempi = tempiParole(r.parole, durataRiga(this.brano.bpm, this.brano.battute, this.brano.battiti));
    this.inizio = performance.now();
    this.mostraTesto();
  }

  private disegna() {
    const ora = $('#c-k-ora');
    const dopo = $('#c-k-dopo');
    const qui = this.riga < 0 ? prossimaCantata(this.righe, -1) : this.riga;
    const r = this.righe[qui];
    $('#c-k-righe').classList.toggle('pl-k-rit', !!r?.ritornello);
    if (!r) {
      // No lyrics in the songbook yet, or past the last line.
      ora.innerHTML = `<span class="pl-k-fine">${this.righe.length ? 'Fine' : 'Questa la suoniamo noi'}</span>`;
      dopo.textContent = '';
      $('#c-k-pallina').hidden = true;
      return;
    }
    const nota = `<img src="${urlDi(P.sprite(NOTA))}" alt="" class="pl-k-nota">`;
    ora.innerHTML = r.strumentale
      ? `<span class="pl-k-strumentale">${nota}${nota}${nota}</span>`
      : r.parole.map((p) => `<span class="pl-k-parola">${esc(p)}</span>`).join(' ');
    ora.setAttribute('aria-label', r.strumentale ? 'Strumentale' : r.parole.join(' '));
    const k = prossimaCantata(this.righe, qui);
    dopo.textContent = k >= 0 ? this.righe[k].parole.join(' ') : '';
    $('#c-k-pallina').hidden = r.strumentale;
  }

  /** Every frame: which words are sung, and where the pick is hopping. */
  private muovi = () => {
    this.anima = requestAnimationFrame(this.muovi);
    if (this.inCartello) return;
    const parole = [...document.querySelectorAll<HTMLElement>('#c-k-ora .pl-k-parola')];
    const pallina = $('#c-k-pallina');
    if (!parole.length) return;
    const t = (performance.now() - this.inizio) / 1000;
    const i = this.riga < 0 ? -1 : parolaAl(this.tempi, t);
    parole.forEach((p, k) => p.classList.toggle('pl-k-cantata', k <= i));
    const base = $('#c-k-righe').getBoundingClientRect();
    const centro = (k: number) => {
      const q = parole[Math.max(0, Math.min(parole.length - 1, k))].getBoundingClientRect();
      return { x: q.left + q.width / 2 - base.left, y: q.top - base.top };
    };
    // Before the first word: resting on it. Then from word to word on an arc.
    let x: number, y: number;
    if (i < 0 || ridotto()) {
      const c = centro(Math.max(0, i));
      x = c.x; y = c.y;
    } else {
      const a = centro(i), b = centro(i + 1);
      const da = this.tempi[i], fino = this.tempi[i + 1] ?? da + 0.6;
      const f = i + 1 < parole.length ? Math.min(1, Math.max(0, (t - da) / Math.max(0.05, fino - da))) : 1;
      const salto = i + 1 < parole.length ? Math.sin(f * Math.PI) * Math.min(80, base.height * 0.25) : 0;
      x = a.x + (b.x - a.x) * f;
      y = a.y + (b.y - a.y) * f - salto;
    }
    pallina.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -110%)`;
  };

  /* ---------- Keyboard and screen ---------- */

  private async passoCanzone(passo: 1 | -1) {
    const s = this.scaletta;
    if (!s) return;
    const id = s.brani[(this.brano ? s.brani.indexOf(this.brano.id) : -1) + passo];
    if (id) await this.carica(id);
  }

  tasto(e: KeyboardEvent) {
    if (!this.aperta || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' || k === 'PageDown') { e.preventDefault(); this.vaiA(this.riga + 1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); this.vaiA(this.riga - 1); }
    else if (k === 'n' || k === 'N') void this.passoCanzone(1);
    else if (k === 'p' || k === 'P') void this.passoCanzone(-1);
    else if (k === 'f' || k === 'F') void this.intero();
  }

  private async intero() {
    await schermoIntero(!document.fullscreenElement);
  }

  /** Hide the pointer and the controls when the mouse rests. */
  private sveglia = () => {
    document.documentElement.classList.remove('pl-k-quieto');
    clearTimeout(this.fermo);
    this.fermo = setTimeout(() => { if (this.aperta) document.documentElement.classList.add('pl-k-quieto'); }, 2500);
  };

  private preparaBand() {
    if (this.disegnata) return;
    this.disegnata = true;
    const img = (righe: string[], giro = false) => {
      const s = P.contorno(P.sprite(righe));
      return `<img src="${urlDi(giro ? P.specchio(s) : s)}" alt="" width="${s.w}" height="${s.h}">`;
    };
    $('#c-k-band-sx').innerHTML = img(P.GIOVA) + img(P.CELI);
    $('#c-k-band-dx').innerHTML = img(P.CORAZ, true) + img(P.CHAMBERS, true);
    $('#c-k-luci').innerHTML = img(P.LUCINE) + img(P.LUCINE) + img(P.LUCINE);
    $<HTMLImageElement>('#c-k-pallina').src = urlDi(P.sprite(P.PLETTRO));
  }

  collega() {
    document.addEventListener('keydown', (e) => this.tasto(e));
    $('#c-karaoke').addEventListener('pointermove', this.sveglia);
    $('#c-k-intero').addEventListener('click', () => void this.intero());
  }
}
