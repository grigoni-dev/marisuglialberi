import { describe, expect, it } from 'vitest';
import { impagina, pdfScaletta, winAnsi, type RigaPdf } from '../songs/pdf';

const testo = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');
const righe = (n: number): RigaPdf[] => Array.from({ length: n }, (_, i) => ({ titolo: `Canzone ${i + 1}`, capo: i % 3, dettagli: i % 2 ? 'Sol · 100 BPM' : '' }));

describe('PDF della scaletta', () => {
  it('è un PDF valido: intestazione, xref con offset giusti, fine', () => {
    const s = testo(pdfScaletta(righe(5), { titolo: 'Osteria', sottotitolo: '5 canzoni' }));
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    const start = Number(s.match(/startxref\n(\d+)/)![1]);
    expect(s.slice(start, start + 4)).toBe('xref');
    const voci = s.slice(start).split('\n').filter((r) => / 00000 n $/.test(r));
    voci.forEach((v, i) => expect(s.slice(Number(v.slice(0, 10))).startsWith(`${i + 1} 0 obj`)).toBe(true));
    // Stream lengths match their content
    for (const m of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
      const da = m.index! + m[0].length;
      expect(s.slice(da + Number(m[1]), da + Number(m[1]) + 9)).toBe('endstream');
    }
  });

  it('caratteri grandi, al massimo due pagine (fronte e retro)', () => {
    expect(impagina(7)).toMatchObject({ pagine: 1, corpo: 48 });
    expect(impagina(10).pagine).toBe(1);
    expect(impagina(10).corpo).toBeGreaterThanOrEqual(32);
    // 11 songs: two pages with big titles beat one cramped page.
    expect(impagina(11)).toMatchObject({ pagine: 2, perPagina: 6, corpo: 48 });
    const venti = impagina(20);
    expect(venti).toMatchObject({ pagine: 2, perPagina: 10 });
    expect(venti.corpo).toBeGreaterThan(30);
    // The whole repertoire still fits on one sheet.
    const tutte = impagina(43);
    expect(tutte).toMatchObject({ pagine: 2, perPagina: 22 });
    expect(tutte.corpo).toBeGreaterThan(15);
    expect(impagina(120).pagine).toBe(2);
    expect(testo(pdfScaletta(righe(20), { titolo: 'x' }))).toContain('/Count 2');
    expect(testo(pdfScaletta(righe(43), { titolo: 'x' }))).toContain('/Count 2');
  });

  it('capotasto: riquadro con "CAPO n", e "senza capo" quando non c’è', () => {
    const s = testo(pdfScaletta([{ titolo: 'A', capo: 3, dettagli: '' }, { titolo: 'B', capo: 0, dettagli: '' }], { titolo: 'x' }));
    expect(s).toContain('(CAPO 3)');
    expect(s).toContain('(senza capo)');
    expect(s).toMatch(/ re f\n1 g\n/);
  });

  it('accenti in WinAnsi, diesis e bemolli scritti, parentesi protette', () => {
    expect(winAnsi('Perché più')).toBe('Perch\xe9 pi\xf9');
    expect(winAnsi('Fa♯ · Si♭')).toBe('Fa# \xb7 Sib');
    expect(winAnsi('Baila (Morena) \\')).toBe('Baila \\(Morena\\) \\\\');
    expect(winAnsi('L’estate…')).toBe('L\x92estate\x85');
  });

  it('un titolo troppo lungo si stringe e poi si taglia', () => {
    const lungo = 'Una canzone con un titolo lunghissimo che non entra mai nella riga del foglio';
    const s = testo(pdfScaletta([{ titolo: lungo, capo: 0, dettagli: '' }], { titolo: 'x' }));
    const corpi = [...s.matchAll(/\/F1 ([\d.]+) Tf [\d.]+ [\d.]+ Td \(UNA/g)].map((m) => Number(m[1]));
    expect(corpi[0]).toBeLessThan(48);
    expect(corpi[0]).toBeGreaterThanOrEqual(24);
    expect(s).toMatch(/\x85\) Tj/);
  });
});
