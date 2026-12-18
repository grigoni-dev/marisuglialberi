// A setlist as a stage sheet: an A4 PDF written by hand, no library.
// Standard PDF fonts (Helvetica and Helvetica-Bold, WinAnsi encoding), so nothing is embedded.
// Big titles sized to the number of songs, the capo in a black box, key/BPM/stage note underneath.

export interface RigaPdf {
  titolo: string;
  /** Capo fret; 0 = no capo (printed as such, so the capo from the song before comes off). */
  capo: number;
  /** Small line under the title: key, BPM, stage note. */
  dettagli: string;
}

export interface OpzioniPdf {
  titolo: string;
  sottotitolo?: string;
  /** Text width in points. The browser passes a canvas measure; the default is an estimate. */
  misura?: (testo: string, grassetto: boolean, corpo: number) => number;
}

const L = 595.28;
const H = 841.89;
const M = 36;
const TESTA = 54;
const PIEDE = 22;
/** Tallest row in points (the title is half of it: 48 pt). */
const RIGA_MAX = 96;
/** One page only while rows stay this tall (titles from 32 pt); past that, front and back. */
const RIGA_UNA_PAGINA = 64;

// Helvetica averages ~0.52 em (regular) and ~0.58 em (bold) on mixed text; upper case is wider.
const stima = (t: string, grassetto: boolean, corpo: number) => {
  let em = 0;
  for (const c of t) em += c === ' ' ? 0.28 : /[A-Z0-9]/.test(c) ? (grassetto ? 0.72 : 0.67) : grassetto ? 0.58 : 0.52;
  return em * corpo;
};

const WIN: Record<string, number> = {
  '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
};

/** Text for a PDF string in WinAnsi: Latin-1 passes, a few typographic marks map, sharps and flats spell out. */
export function winAnsi(s: string): string {
  let out = '';
  for (const c of s.replace(/♯/g, '#').replace(/♭/g, 'b')) {
    const n = c.codePointAt(0)!;
    const v = n < 0x80 || (n >= 0xa0 && n <= 0xff) ? n : WIN[c] ?? 0x3f;
    const ch = String.fromCharCode(v);
    out += ch === '\\' || ch === '(' || ch === ')' ? `\\${ch}` : v < 0x20 ? ' ' : ch;
  }
  return out;
}

const n2 = (x: number) => (Math.round(x * 100) / 100).toString();

/** Shrink to fit (down to `minimo` of the size), then cut with an ellipsis. */
function adatta(t: string, grassetto: boolean, corpo: number, spazio: number, misura: NonNullable<OpzioniPdf['misura']>, minimo = 0.6) {
  const w = misura(t, grassetto, corpo);
  if (w <= spazio) return { testo: t, corpo };
  const c = Math.max(corpo * minimo, (corpo * spazio) / w);
  if (misura(t, grassetto, c) <= spazio) return { testo: t, corpo: c };
  let s = t;
  while (s.length > 1 && misura(`${s}…`, grassetto, c) > spazio) s = s.slice(0, -1);
  return { testo: `${s.trimEnd()}…`, corpo: c };
}

function testo(x: number, y: number, t: string, corpo: number, grassetto: boolean) {
  return `BT /${grassetto ? 'F1' : 'F2'} ${n2(corpo)} Tf ${n2(x)} ${n2(y)} Td (${winAnsi(t)}) Tj ET\n`;
}

/**
 * Layout shared by the PDF and the tests: never more than two pages (one A4 sheet, front and
 * back). Up to 10 songs go on one page; more are split evenly over two, and the rows shrink
 * only as much as needed to fit.
 */
export function impagina(n: number) {
  const utile = H - 2 * M - TESTA - PIEDE;
  const pagine = Math.max(1, n) * RIGA_UNA_PAGINA <= utile ? 1 : 2;
  const perPagina = Math.max(1, Math.ceil(n / pagine));
  const riga = Math.min(RIGA_MAX, utile / perPagina);
  // Details stay at 11 pt while there's room, then shrink with the row (never below 7 pt).
  const dettagli = Math.max(7, Math.min(11, riga * 0.26), riga * 0.19);
  return { riga, perPagina, pagine, corpo: riga * 0.5, dettagli };
}

export function pdfScaletta(righe: RigaPdf[], o: OpzioniPdf): Uint8Array {
  const misura = o.misura ?? stima;
  const { riga, perPagina, pagine, corpo, dettagli } = impagina(righe.length);
  // Number and capo box stop growing past 34 pt, so big titles keep their room.
  const lato = Math.min(corpo, 34);
  const colN = misura(String(righe.length), true, lato * 0.8) + lato * 0.45;
  const capoL = lato * 2.9;
  const SENZA = 'senza capo';
  const x = M + colN;
  const spazioDi = (r: RigaPdf) => (r.capo > 0 ? L - M - capoL : L - M - misura(SENZA, false, dettagli)) - 12 - x;
  const maiuscolo = (r: RigaPdf) => r.titolo.toLocaleUpperCase('it');
  // One title size for the whole sheet: the largest that fits every title, but never below 24 pt
  // (or the row's own size, when rows are smaller); the few that still don't fit are cut.
  // Rounded down to 0.1 pt, so the title that sets the size isn't cut by a rounding error.
  const corpoTitoli = Math.floor(10 * Math.max(Math.min(corpo, 24), Math.min(corpo, ...righe.map((r) => (corpo * spazioDi(r)) / misura(maiuscolo(r), true, corpo))))) / 10;
  const flussi: string[] = [];
  for (let p = 0; p < pagine; p++) {
    let s = '0 g 0 G\n';
    // Header: setlist name, subtitle, a thick rule.
    const nome = adatta(o.titolo, true, 22, L - 2 * M, misura);
    s += testo(M, H - M - 22, nome.testo, nome.corpo, true);
    if (o.sottotitolo) s += testo(M, H - M - 40, o.sottotitolo, 11, false);
    s += `3 w ${n2(M)} ${n2(H - M - TESTA + 4)} m ${n2(L - M)} ${n2(H - M - TESTA + 4)} l S\n`;
    let y = H - M - TESTA;
    for (let i = p * perPagina; i < Math.min(righe.length, (p + 1) * perPagina); i++) {
      const r = righe[i];
      const fondo = y - riga;
      // Number
      s += testo(M, fondo + riga / 2 - lato * 0.28, String(i + 1), lato * 0.8, true);
      // Capo: black box with white text, or a plain "senza capo".
      const xCapo = L - M - capoL;
      if (r.capo > 0) {
        const hb = lato * 1.05;
        s += `${n2(xCapo)} ${n2(fondo + (riga - hb) / 2)} ${n2(capoL)} ${n2(hb)} re f\n1 g\n`;
        const t = `CAPO ${r.capo}`;
        const c = Math.min(lato * 0.62, (lato * 0.62 * (capoL - 12)) / misura(t, true, lato * 0.62));
        s += testo(xCapo + (capoL - misura(t, true, c)) / 2, fondo + riga / 2 - c * 0.36, t, c, true);
        s += '0 g\n';
      } else {
        s += testo(L - M - misura(SENZA, false, dettagli), fondo + riga / 2 - dettagli * 0.36, SENZA, dettagli, false);
      }
      // Title and details
      const spazio = spazioDi(r);
      const tit = adatta(maiuscolo(r), true, corpoTitoli, spazio, misura, 1);
      if (r.dettagli) {
        // Centre the block: title cap height (~0.72 em) down to the details' descenders.
        const yTit = fondo + riga / 2 - tit.corpo * 0.36 + dettagli * 0.825;
        s += testo(x, yTit, tit.testo, tit.corpo, true);
        const det = adatta(r.dettagli, false, dettagli, spazio, misura);
        s += testo(x, yTit - dettagli * 1.45, det.testo, det.corpo, false);
      } else {
        s += testo(x, fondo + riga / 2 - tit.corpo * 0.36, tit.testo, tit.corpo, true);
      }
      s += `1 w ${n2(M)} ${n2(fondo)} m ${n2(L - M)} ${n2(fondo)} l S\n`;
      y = fondo;
    }
    if (pagine > 1) {
      const t = `pagina ${p + 1} di ${pagine}`;
      s += testo(L - M - misura(t, false, 10), M - 4, t, 10, false);
    }
    flussi.push(s);
  }

  // Objects: 1 catalog, 2 page tree, 3 bold font, 4 regular font, then page + content per page.
  const oggetti: string[] = [];
  const kids = flussi.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
  oggetti.push('<< /Type /Catalog /Pages 2 0 R >>');
  oggetti.push(`<< /Type /Pages /Kids [${kids}] /Count ${flussi.length} >>`);
  oggetti.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  oggetti.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  flussi.forEach((f, i) => {
    oggetti.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    oggetti.push(`<< /Length ${f.length} >>\nstream\n${f}endstream`);
  });
  // Every char is a single byte (WinAnsi), so string length = byte offset.
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const pos: number[] = [];
  oggetti.forEach((x, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${x}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${oggetti.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const byte = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) byte[i] = out.charCodeAt(i) & 0xff;
  return byte;
}
