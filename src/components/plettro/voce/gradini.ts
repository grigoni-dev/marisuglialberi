// Guided warm-up on a pixel canvas: each note is a step, Giova climbs with your voice
// and a step lights up when you reach it. Three layouts: wait (one step at a time),
// timed (steps scroll towards Giova) and held note (one long step that fills with time).
import { contorno, GIOVA, sprite, TAVOLOZZA, type Sprite } from '../../../lib/giochi/pixel';
import { scartoCent } from '../../../lib/plettro/voce/esercizi';
import type { Blocco } from '../../../lib/plettro/voce/guidato';

export type ModoGradini = 'attesa' | 'tempo' | 'tenuta';
type StatoBlocco = 'futuro' | 'attivo' | 'preso' | 'mancato';

interface Scintilla { x: number; y: number; vx: number; vy: number; nata: number }

const fermo = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Gradini {
  private ctx: CanvasRenderingContext2D;
  private blocchi: Blocco[] = [];
  private stati: StatoBlocco[] = [];
  private modo: ModoGradini = 'attesa';
  private tempi: { da: number; a: number }[] = [];
  private ora: () => number = () => performance.now() / 1000;
  private nomi: (m: number) => string = String;
  private attivo = 0;
  private avanz = 0;
  private voceMidi: number | null = null;
  private yGiova: number | null = null;
  private scorri = 0;
  private scintille: Scintilla[] = [];
  private raf = 0;
  private basso = 48;
  private alto = 72;
  private secondi = 0;
  private record = 0;
  private tenendo = false;
  private giova: Sprite | null = null;
  private colori = { fondo: '#f3eee4', testo: '#111', tenue: '#777', terra: '#e8e0d1' };

  constructor(private tela: HTMLCanvasElement) {
    this.ctx = tela.getContext('2d')!;
  }

  imposta(blocchi: Blocco[], modo: ModoGradini, opz: { nomi: (m: number) => string; tempi?: { da: number; a: number }[]; ora?: () => number; record?: number }) {
    this.blocchi = blocchi;
    this.stati = blocchi.map((_, i) => (i === 0 && modo !== 'tempo' ? 'attivo' : 'futuro'));
    this.modo = modo;
    this.tempi = opz.tempi ?? [];
    if (opz.ora) this.ora = opz.ora;
    this.nomi = opz.nomi;
    this.record = opz.record ?? 0;
    this.attivo = 0;
    this.avanz = 0;
    this.secondi = 0;
    this.tenendo = false;
    this.voceMidi = null;
    this.scintille = [];
    this.scorri = 0;
    const m = blocchi.map((b) => b.midi);
    if (m.length) {
      this.basso = Math.min(...m) - 2;
      this.alto = Math.max(...m) + 2;
      if (this.alto - this.basso < 10) { const c = (this.alto + this.basso) / 2; this.basso = Math.floor(c - 5); this.alto = Math.ceil(c + 5); }
    }
    const cs = getComputedStyle(this.tela);
    const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    this.colori = { fondo: v('--p-fondo', '#f3eee4'), testo: v('--p-testo', '#111'), tenue: v('--p-tenue', '#777'), terra: v('--p-carta2', '#e8e0d1') };
    this.giova ??= contorno(sprite(GIOVA));
  }

  /** Wait mode: the step to reach now. */
  attiva(i: number) {
    this.attivo = i;
    this.avanz = 0;
    if (this.stati[i] === 'futuro') this.stati[i] = 'attivo';
  }

  progresso(p: number) {
    this.avanz = p;
  }

  segna(i: number, preso: boolean) {
    if (this.stati[i] === 'preso' || this.stati[i] === 'mancato') return;
    this.stati[i] = preso ? 'preso' : 'mancato';
    if (preso && !fermo()) this.esplodi(i);
  }

  voce(midi: number | null) {
    this.voceMidi = midi;
  }

  tenuta(secondi: number, tenendo: boolean) {
    this.secondi = secondi;
    this.tenendo = tenendo;
  }

  avvia() {
    cancelAnimationFrame(this.raf);
    const ciclo = () => {
      this.raf = requestAnimationFrame(ciclo);
      this.disegna();
    };
    this.raf = requestAnimationFrame(ciclo);
  }

  ferma() {
    cancelAnimationFrame(this.raf);
    this.disegna();
  }

  /* ---------- geometry, in cells of P css pixels ---------- */

  private misure() {
    const dpr = devicePixelRatio || 1;
    const w = this.tela.clientWidth || 320;
    const h = this.tela.clientHeight || 200;
    if (this.tela.width !== Math.round(w * dpr) || this.tela.height !== Math.round(h * dpr)) {
      this.tela.width = Math.round(w * dpr);
      this.tela.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    const P = Math.max(4, Math.round(h / 36));
    const colonne = Math.floor(w / P);
    const righe = Math.floor(h / P);
    // Ground: the last 5 rows (labels sit on it); sky: 3 rows on top for Giova's head room.
    const terra = righe - 5;
    const cielo = 7;
    const semi = this.alto - this.basso;
    const passo = Math.max(1, (terra - cielo) / Math.max(1, semi));
    const y = (midi: number) => Math.round(terra - (midi - this.basso) * passo);
    return { w, h, P, colonne, righe, terra, y };
  }

  /** Width of a step in cells: siren steps are thin. */
  private larghezza(b: Blocco, colonne: number) {
    if (this.modo === 'tenuta') return Math.max(10, colonne - 16);
    return b.passo ? 2 : 6;
  }

  /** x (in cells) of each step. */
  private posizioni(colonne: number): number[] {
    if (this.modo === 'tenuta') return [8];
    if (this.modo === 'tempo') {
      const ora = this.ora();
      const giova = Math.round(colonne * 0.22);
      // Five seconds ahead fit in the rest of the width: the steps show up while the app plays.
      const velocita = Math.max(6, (colonne - giova) / 5);
      return this.tempi.map((t) => Math.round(giova + (t.da - ora) * velocita));
    }
    const xs: number[] = [];
    let x = 0;
    for (const b of this.blocchi) {
      xs.push(x);
      x += this.larghezza(b, colonne) + (b.passo ? 0 : 2);
    }
    // Keep the active step at a third of the width, scrolling smoothly.
    const mira = Math.max(0, xs[this.attivo] - Math.round(colonne / 3));
    const fine = Math.max(0, x - colonne + 2);
    const voluto = Math.min(mira, fine);
    this.scorri += (voluto - this.scorri) * 0.15;
    return xs.map((v) => Math.round(v - this.scorri + 2));
  }

  private esplodi(i: number) {
    const { colonne, y } = this.misure();
    const x = this.posizioni(colonne)[i] + this.larghezza(this.blocchi[i], colonne) / 2;
    const ora = performance.now();
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * 2 * k) / 8 + Math.random() * 0.4;
      this.scintille.push({ x, y: y(this.blocchi[i].midi) - 1, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9 - 6, nata: ora });
    }
  }

  /* ---------- drawing ---------- */

  disegna() {
    const { w, h, P, colonne, terra, y } = this.misure();
    const g = this.ctx;
    const cella = (x: number, yy: number, cw: number, ch: number, colore: string) => {
      g.fillStyle = colore;
      g.fillRect(x * P, yy * P, cw * P, ch * P);
    };
    g.fillStyle = this.colori.fondo;
    g.fillRect(0, 0, w, h);
    // Ground with a pixel edge.
    cella(0, terra + 1, colonne + 1, 5, this.colori.terra);
    for (let x = 0; x <= colonne; x += 2) cella(x, terra + 1, 1, 1, this.colori.tenue);

    const xs = this.posizioni(colonne);
    const lampeggia = Math.floor(performance.now() / 300) % 2 === 0;
    g.font = `700 ${Math.max(10, P * 2)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    this.blocchi.forEach((b, i) => {
      const lw = this.larghezza(b, colonne);
      const x = xs[i];
      if (x + lw < 0 || x > colonne) return;
      const top = y(b.midi);
      const stato = this.modo === 'tempo' && this.stati[i] === 'futuro' && this.sottoGiova(i) ? 'attivo' : this.stati[i];
      // Pillar down to the ground, then the brick on top.
      if (!b.passo) cella(x + 1, top + 2, lw - 2, terra + 1 - top - 2, this.colori.terra);
      const mattone = { futuro: TAVOLOZZA.C, attivo: TAVOLOZZA.c, preso: TAVOLOZZA.y, mancato: TAVOLOZZA.e }[stato];
      cella(x, top, lw, 2, mattone);
      if (stato === 'preso' && !b.passo) { cella(x + 1, top, 1, 1, TAVOLOZZA.w); cella(x + lw - 2, top + 1, 1, 1, TAVOLOZZA.b); }
      if (stato === 'attivo') {
        const riempi = this.modo === 'tenuta' ? Math.min(1, this.secondi / Math.max(10, this.record || 10)) : this.avanz;
        cella(x, top, Math.round(lw * riempi), 2, TAVOLOZZA.t);
        // Blinking outline on the step to reach.
        if (lampeggia || (this.modo === 'tenuta' && this.tenendo)) {
          g.strokeStyle = this.colori.testo;
          g.lineWidth = 2;
          g.strokeRect(x * P - 1, top * P - 1, lw * P + 2, 2 * P + 2);
        }
      }
      if (!b.passo && this.modo !== 'tenuta') {
        g.fillStyle = stato === 'mancato' ? this.colori.tenue : this.colori.testo;
        g.fillText(this.nomi(b.midi), (x + lw / 2) * P, (terra + 2) * P);
      }
    });

    if (this.modo === 'tenuta') this.disegnaTenuta(P, colonne, terra, y);
    this.disegnaGiova(P, colonne, terra, y, xs);
    this.disegnaScintille(P);
  }

  /** Timed mode: is step i under Giova right now? */
  private sottoGiova(i: number) {
    const t = this.tempi[i];
    const ora = this.ora();
    return !!t && ora >= t.da && ora < t.a;
  }

  private disegnaTenuta(P: number, colonne: number, terra: number, y: (m: number) => number) {
    const g = this.ctx;
    const b = this.blocchi[0];
    if (!b) return;
    const lw = this.larghezza(b, colonne);
    const scala = Math.max(10, this.record || 10);
    // A teal flag on the record, if there is one.
    if (this.record > 0) {
      const xr = 8 + Math.round((lw * Math.min(this.record, scala)) / scala);
      const top = y(b.midi);
      g.fillStyle = TAVOLOZZA.T;
      g.fillRect(xr * P, (top - 5) * P, P, 5 * P);
      g.fillRect((xr + 1) * P, (top - 5) * P, 2 * P, 2 * P);
    }
    g.fillStyle = this.colori.testo;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.font = `900 ${Math.max(18, P * 5)}px system-ui, sans-serif`;
    g.fillText(`${this.secondi.toFixed(1).replace('.', ',')} s`, (colonne - 2) * P, 1 * P);
    g.textAlign = 'left';
    g.font = `700 ${Math.max(10, P * 2)}px system-ui, sans-serif`;
    g.fillText(`${this.nomi(b.midi)}${this.record ? ` · record ${this.record.toFixed(1).replace('.', ',')} s` : ''}`, 8 * P, (terra + 2) * P);
    g.textAlign = 'center';
  }

  private disegnaGiova(P: number, colonne: number, terra: number, y: (m: number) => number, xs: number[]) {
    const s = this.giova;
    if (!s) return;
    const sp = Math.max(2, Math.round(P * 0.5));
    const larghi = Math.ceil((s.w * sp) / P);
    let xCella: number;
    let bersaglio: number;
    if (this.modo === 'tempo') {
      xCella = Math.round(colonne * 0.22) - Math.floor(larghi / 2) + 2;
      const i = this.blocchi.findIndex((_, k) => this.sottoGiova(k));
      bersaglio = this.blocchi[i]?.midi ?? this.blocchi.find((_, k) => (this.tempi[k]?.da ?? 0) > this.ora())?.midi ?? this.basso;
    } else {
      const b = this.blocchi[this.attivo];
      if (!b) return;
      const lw = this.larghezza(b, colonne);
      xCella = this.modo === 'tenuta' ? 9 : xs[this.attivo] + Math.round(lw / 2) - Math.floor(larghi / 2);
      bersaglio = b.midi;
    }
    if (this.tela.dataset.bersaglio !== String(bersaglio)) this.tela.dataset.bersaglio = String(bersaglio);
    // Your voice, folded to the octave of the target (men and women sing the same steps).
    const piedi = this.voceMidi === null ? terra + 1 : y(bersaglio + scartoCent(this.voceMidi, bersaglio, true) / 100);
    const yv = Math.max(4, Math.min(terra + 1, piedi));
    this.yGiova = this.yGiova === null ? yv : this.yGiova + (yv - this.yGiova) * 0.35;
    const px = xCella * P;
    const py = this.yGiova * P - s.h * sp;
    this.ctx.globalAlpha = this.voceMidi === null ? 0.55 : 1;
    this.ctx.drawImage(s.tela, px, py, s.w * sp, s.h * sp);
    this.ctx.globalAlpha = 1;
    // A small pixel note over his head while singing.
    if (this.voceMidi !== null) {
      const nx = px + s.w * sp + sp;
      const ny = py - sp * 2;
      this.ctx.fillStyle = this.colori.testo;
      this.ctx.fillRect(nx, ny, sp, sp * 4);
      this.ctx.fillRect(nx - sp * 2, ny + sp * 3, sp * 2, sp * 2);
      this.ctx.fillRect(nx + sp, ny, sp * 2, sp);
    }
  }

  private disegnaScintille(P: number) {
    const ora = performance.now();
    this.scintille = this.scintille.filter((s) => ora - s.nata < 600);
    for (const s of this.scintille) {
      const t = (ora - s.nata) / 1000;
      const x = s.x + s.vx * t;
      const yy = s.y + s.vy * t + 20 * t * t;
      this.ctx.fillStyle = (Math.floor(ora / 80) + Math.round(s.vx)) % 2 ? TAVOLOZZA.l : TAVOLOZZA.w;
      this.ctx.fillRect(Math.round(x) * P, Math.round(yy) * P, P, P);
    }
  }
}
