// Piano roll on a canvas: expected notes as bars, the voice as a line, scrolling in time.
import { nomeMidi } from '../../../lib/plettro/theory/notes';
import { scartoCent } from '../../../lib/plettro/voce/esercizi';
import { S } from '../stato';

export interface BarraRullo {
  midi: number;
  /** Seconds on the audio clock (or beats, with `mostraTutto`). */
  da: number;
  a: number;
  /** "canta": what you sing; "guida": what the app plays (melody under your harmony). */
  tipo: 'canta' | 'guida';
}

export class Rullo {
  private note: BarraRullo[] = [];
  private voce: { t: number; midi: number | null }[] = [];
  private basso = 48;
  private alto = 72;
  private finestra = { prima: 2, dopo: 4 };
  private colori = { testo: '#111', tenue: '#777', canta: '#2f63c4', ok: '#1d7a46', fondo: '#f3eee4', righe: '#0002' };
  selezionata = -1;
  /** Octave errors don't count (men and women singing the same line). */
  ottava = true;

  constructor(private tela: HTMLCanvasElement) {}

  imposta(note: BarraRullo[], margine = 3) {
    this.note = note;
    this.voce = [];
    const m = note.map((n) => n.midi);
    if (m.length) {
      this.basso = Math.min(...m) - margine;
      this.alto = Math.max(...m) + margine;
      if (this.alto - this.basso < 12) { const c = (this.alto + this.basso) / 2; this.basso = Math.floor(c - 6); this.alto = Math.ceil(c + 6); }
    }
    const cs = getComputedStyle(this.tela);
    const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    this.colori = { testo: v('--p-testo', '#111'), tenue: v('--p-tenue', '#777'), canta: v('--g-terza', '#2f63c4'), ok: v('--p-ok', '#1d7a46'), fondo: v('--p-fondo', '#f3eee4'), righe: v('--p-carta2', '#e8e1d3') };
  }

  aggiungi(t: number, midi: number | null) {
    this.voce.push({ t, midi });
    if (this.voce.length > 4000) this.voce.splice(0, 1000);
  }

  azzera() {
    this.note = [];
    this.voce = [];
  }

  /** Index of the bar under a click (for editing), in the "whole" view. */
  notaA(x: number, y: number, da: number, a: number): number {
    const r = this.tela.getBoundingClientRect();
    const t = da + ((x - r.left - 44) / (r.width - 44)) * (a - da);
    const midi = this.alto - ((y - r.top) / r.height) * (this.alto - this.basso + 1) + 0.5;
    return this.note.findIndex((n) => t >= n.da && t <= n.a && Math.abs(n.midi - midi) < 1.2);
  }

  /** Draw the window around `ora` (seconds). */
  disegna(ora: number) {
    this.ridisegna(ora - this.finestra.prima, ora + this.finestra.dopo, ora);
  }

  /** Draw a fixed span, e.g. a whole transcribed melody. */
  mostraTutto(da: number, a: number) {
    this.ridisegna(da, a, null);
  }

  private ridisegna(da: number, a: number, ora: number | null) {
    const tela = this.tela;
    const dpr = devicePixelRatio || 1;
    const w = tela.clientWidth;
    const h = tela.clientHeight;
    if (tela.width !== Math.round(w * dpr) || tela.height !== Math.round(h * dpr)) {
      tela.width = Math.round(w * dpr);
      tela.height = Math.round(h * dpr);
    }
    const g = tela.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const sx = 44;
    const righe = this.alto - this.basso + 1;
    const hr = h / righe;
    const X = (t: number) => sx + ((t - da) / (a - da)) * (w - sx);
    const Y = (m: number) => (this.alto - m) * hr + hr / 2;
    // Rows: a line on every C, labels on C, E, G.
    g.font = '600 11px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (let m = this.basso; m <= this.alto; m++) {
      const pc = ((m % 12) + 12) % 12;
      if ([1, 3, 6, 8, 10].includes(pc)) { g.fillStyle = this.colori.righe; g.fillRect(sx, Y(m) - hr / 2, w - sx, hr); }
      if (pc === 0 || pc === 4 || pc === 7) { g.fillStyle = this.colori.tenue; g.fillText(nomeMidi(m, S.nota) + (pc === 0 ? String(Math.floor(m / 12) - 1) : ''), 4, Math.min(h - 8, Math.max(8, Y(m)))); }
    }
    // Expected notes.
    this.note.forEach((n, i) => {
      if (n.a < da || n.da > a) return;
      const x1 = X(n.da);
      const x2 = X(n.a);
      g.fillStyle = n.tipo === 'canta' ? this.colori.canta : this.colori.tenue;
      g.globalAlpha = n.tipo === 'canta' ? 0.85 : 0.45;
      g.fillRect(x1 + 1, Y(n.midi) - hr * 0.42, Math.max(3, x2 - x1 - 2), hr * 0.84);
      g.globalAlpha = 1;
      if (i === this.selezionata) { g.strokeStyle = this.colori.testo; g.lineWidth = 2; g.strokeRect(x1 + 1, Y(n.midi) - hr * 0.5, Math.max(3, x2 - x1 - 2), hr); }
    });
    // Voice line: green where it matches the note to sing.
    g.lineWidth = 3;
    g.lineCap = 'butt';
    let prec: { x: number; y: number } | null = null;
    for (const c of this.voce) {
      if (c.t < da || c.t > a || c.midi === null) { prec = null; continue; }
      let midi = c.midi;
      const attesa = this.note.find((n) => n.tipo === 'canta' && c.t >= n.da && c.t < n.a);
      // Draw an octave-off voice on the expected octave, so the line stays in view.
      if (attesa && this.ottava) midi = attesa.midi + scartoCent(c.midi, attesa.midi, true) / 100;
      const p = { x: X(c.t), y: Y(midi) };
      const buona = attesa && Math.abs(scartoCent(c.midi, attesa.midi, this.ottava)) <= 50;
      if (prec) {
        g.strokeStyle = buona ? this.colori.ok : this.colori.testo;
        g.beginPath();
        g.moveTo(prec.x, prec.y);
        g.lineTo(p.x, p.y);
        g.stroke();
      }
      prec = p;
    }
    if (ora !== null) {
      g.fillStyle = this.colori.testo;
      g.fillRect(X(ora) - 1, 0, 2, h);
    }
  }
}
