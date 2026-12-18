// Internal song model (ChordPro-like) and the parser that reads both formats:
// ChordPro ([C]inline chords, {directives}) and "chords on the line above the lyrics".
import { leggiSimbolo, simboloChordPro, type Simbolo } from './simboli';

/** A piece of lyrics with the chord that starts on it. `grezzo` keeps tokens that aren't chords ("N.C.", "x2"). */
export interface Pezzo {
  accordo: Simbolo | null;
  grezzo?: string;
  testo: string;
}

export type TipoSezione = 'ritornello' | 'strofa' | 'bridge' | 'tab';

export type Riga =
  | { tipo: 'testo'; pezzi: Pezzo[] }
  | { tipo: 'commento'; testo: string }
  | { tipo: 'vuota' }
  | { tipo: 'inizio'; sezione: TipoSezione; etichetta?: string }
  | { tipo: 'fine'; sezione: TipoSezione }
  | { tipo: 'tab'; testo: string };

export interface Canzone {
  titolo: string;
  artista: string;
  tonalita: string | null;
  capo: number;
  bpm: number | null;
  righe: Riga[];
}

export const canzoneVuota = (): Canzone => ({ titolo: '', artista: '', tonalita: null, capo: 0, bpm: null, righe: [] });

/* ---------- Line classification ---------- */

// Tokens allowed in a chord line that aren't chords: bars, repeats, "no chord".
const NEUTRO = /^(\||\|\||\/|-|–|x\d+|\(x\d+\)|\d+x|N\.?C\.?|%|\.{2,}|\(|\))$/i;

interface Token { testo: string; colonna: number }

function tokens(riga: string): Token[] {
  const out: Token[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(riga))) out.push({ testo: m[0], colonna: m.index });
  return out;
}

/** True when every token is a chord (or a bar/repeat mark) and there's at least one chord. */
export function eRigaDiAccordi(riga: string): boolean {
  const t = tokens(riga);
  let accordi = 0;
  for (const { testo } of t) {
    if (leggiSimbolo(testo)) accordi++;
    else if (!NEUTRO.test(testo)) return false;
  }
  return accordi > 0;
}

const ETICHETTA = /^\s*\[?\s*(rit(?:ornello)?\.?|chorus|strofa|verse|intro|bridge|ponte|special|outro|finale|coda|pre-?rit\w*|pre-?chorus|interludio|solo|strumentale)\b[^\]:]*\]?\s*:?\s*$/i;
const ETICHETTA_CON_ACCORDI = /^\s*([A-Za-zÀ-ÿ][\w .'-]{0,24}?)\s*:\s+(.+)$/;

/* ---------- Building pieces ---------- */

function pezzoDaToken(t: string, testo: string): Pezzo {
  const s = leggiSimbolo(t);
  return s ? { accordo: s, testo } : { accordo: null, grezzo: t, testo };
}

/** Chords above a lyric line: each chord anchors at its column in the lyric. */
function unisci(rigaAccordi: string, rigaTesto: string): Pezzo[] {
  const t = tokens(rigaAccordi);
  const lunghezza = Math.max(rigaTesto.length, ...t.map((x) => x.colonna));
  const testo = rigaTesto.padEnd(lunghezza, ' ');
  const pezzi: Pezzo[] = [];
  if (t[0].colonna > 0) pezzi.push({ accordo: null, testo: testo.slice(0, t[0].colonna) });
  t.forEach((tok, i) => {
    const fine = i + 1 < t.length ? t[i + 1].colonna : testo.length;
    pezzi.push(pezzoDaToken(tok.testo, testo.slice(tok.colonna, fine)));
  });
  // Trailing spaces added only for anchoring are not lyrics.
  const ultimo = pezzi[pezzi.length - 1];
  ultimo.testo = ultimo.testo.replace(/\s+$/, '');
  return pezzi;
}

/** A line of chords alone (intro, instrumental): keep the spacing between them. */
function soloAccordi(riga: string): Pezzo[] {
  const t = tokens(riga);
  return t.map((tok, i) => {
    const gap = i + 1 < t.length ? Math.max(1, t[i + 1].colonna - tok.colonna - tok.testo.length) : 0;
    return pezzoDaToken(tok.testo, ' '.repeat(gap));
  });
}

/** ChordPro inline chords: "[Am]Quando [F]arriva" */
function inline(riga: string): Pezzo[] {
  const pezzi: Pezzo[] = [];
  const re = /\[([^\]]*)\]/g;
  let ultimo = 0;
  let corrente: Pezzo | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(riga))) {
    const prima = riga.slice(ultimo, m.index);
    if (corrente) corrente.testo += prima;
    else if (prima) pezzi.push({ accordo: null, testo: prima });
    corrente = pezzoDaToken(m[1].trim(), '');
    pezzi.push(corrente);
    ultimo = re.lastIndex;
  }
  const resto = riga.slice(ultimo);
  if (corrente) corrente.testo += resto;
  else pezzi.push({ accordo: null, testo: resto });
  return pezzi;
}

const RE_DIRETTIVA = /^\s*\{\s*([a-z_]+)\s*(?:[:\s]\s*(.*?))?\s*\}\s*$/i;
const SEZIONI: Record<string, [TipoSezione, 'inizio' | 'fine']> = {
  soc: ['ritornello', 'inizio'], start_of_chorus: ['ritornello', 'inizio'], eoc: ['ritornello', 'fine'], end_of_chorus: ['ritornello', 'fine'],
  sov: ['strofa', 'inizio'], start_of_verse: ['strofa', 'inizio'], eov: ['strofa', 'fine'], end_of_verse: ['strofa', 'fine'],
  sob: ['bridge', 'inizio'], start_of_bridge: ['bridge', 'inizio'], eob: ['bridge', 'fine'], end_of_bridge: ['bridge', 'fine'],
  sot: ['tab', 'inizio'], start_of_tab: ['tab', 'inizio'], eot: ['tab', 'fine'], end_of_tab: ['tab', 'fine'],
};

/**
 * Read a song from text. Accepts ChordPro, "chords above lyrics", or a mix of the two.
 * Metadata directives fill title, artist, key, capo and tempo.
 */
export function leggiCanzone(testo: string): Canzone {
  const c = canzoneVuota();
  const righe = testo.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  let inTab = false;
  for (let i = 0; i < righe.length; i++) {
    const riga = righe[i].replace(/\s+$/, '');
    const d = RE_DIRETTIVA.exec(riga);
    if (d) {
      const nome = d[1].toLowerCase();
      const valore = (d[2] ?? '').trim();
      const sez = SEZIONI[nome];
      if (sez) {
        inTab = sez[0] === 'tab' && sez[1] === 'inizio';
        c.righe.push(sez[1] === 'inizio' ? { tipo: 'inizio', sezione: sez[0], ...(valore ? { etichetta: valore } : {}) } : { tipo: 'fine', sezione: sez[0] });
      } else if (nome === 'title' || nome === 't') c.titolo = valore;
      else if (nome === 'artist' || nome === 'subtitle' || nome === 'st') c.artista ||= valore;
      else if (nome === 'key') c.tonalita = valore || null;
      else if (nome === 'capo') c.capo = Math.max(0, Math.min(11, parseInt(valore, 10) || 0));
      else if (nome === 'tempo') c.bpm = parseInt(valore, 10) || null;
      else if (['comment', 'c', 'ci', 'comment_italic', 'cb', 'comment_box', 'highlight'].includes(nome)) c.righe.push({ tipo: 'commento', testo: valore });
      else if (nome === 'chorus') c.righe.push({ tipo: 'commento', testo: valore || 'Ritornello' });
      // Other directives (time, duration, define…) are ignored.
      continue;
    }
    if (inTab) {
      c.righe.push({ tipo: 'tab', testo: righe[i] });
      continue;
    }
    if (!riga.trim()) {
      c.righe.push({ tipo: 'vuota' });
      continue;
    }
    if (/\[[^\]]*\]/.test(riga)) {
      const solo = /^\s*\[([^\]]+)\]\s*$/.exec(riga);
      if (solo && !leggiSimbolo(solo[1].trim())) {
        c.righe.push({ tipo: 'commento', testo: solo[1].trim() });
        continue;
      }
      c.righe.push({ tipo: 'testo', pezzi: inline(riga) });
      continue;
    }
    if (ETICHETTA.test(riga)) {
      c.righe.push({ tipo: 'commento', testo: riga.trim().replace(/^\[|\]$/g, '').replace(/:$/, '') });
      continue;
    }
    if (eRigaDiAccordi(riga)) {
      const succ = righe[i + 1]?.replace(/\s+$/, '');
      if (succ && succ.trim() && !eRigaDiAccordi(succ) && !RE_DIRETTIVA.test(succ) && !/\[[^\]]*\]/.test(succ) && !ETICHETTA.test(succ)) {
        c.righe.push({ tipo: 'testo', pezzi: unisci(riga, succ) });
        i++;
      } else c.righe.push({ tipo: 'testo', pezzi: soloAccordi(riga) });
      continue;
    }
    const lab = ETICHETTA_CON_ACCORDI.exec(riga);
    if (lab && eRigaDiAccordi(lab[2])) {
      c.righe.push({ tipo: 'commento', testo: lab[1] });
      c.righe.push({ tipo: 'testo', pezzi: soloAccordi(lab[2]) });
      continue;
    }
    c.righe.push({ tipo: 'testo', pezzi: [{ accordo: null, testo: riga }] });
  }
  // Trim blank lines at both ends.
  while (c.righe[0]?.tipo === 'vuota') c.righe.shift();
  while (c.righe[c.righe.length - 1]?.tipo === 'vuota') c.righe.pop();
  return c;
}

/** True when the text looks like ChordPro (directives or inline [chords]). */
export function sembraChordPro(testo: string): boolean {
  return /^\s*\{\s*(title|t|artist|key|soc|start_of_chorus|c|comment|capo)\b/im.test(testo) || /\[[A-G][#b]?[^\]\s]{0,8}\]\S/.test(testo);
}

/* ---------- Writing ---------- */

const NOMI_SEZIONE: Record<TipoSezione, [string, string]> = {
  ritornello: ['start_of_chorus', 'end_of_chorus'], strofa: ['start_of_verse', 'end_of_verse'],
  bridge: ['start_of_bridge', 'end_of_bridge'], tab: ['start_of_tab', 'end_of_tab'],
};

const testoAccordo = (p: Pezzo) => (p.accordo ? simboloChordPro(p.accordo) : p.grezzo ?? '');

/** Standard ChordPro, with metadata directives at the top. */
export function scriviChordPro(c: Canzone): string {
  const out: string[] = [];
  if (c.titolo) out.push(`{title: ${c.titolo}}`);
  if (c.artista) out.push(`{artist: ${c.artista}}`);
  if (c.tonalita) out.push(`{key: ${c.tonalita}}`);
  if (c.capo) out.push(`{capo: ${c.capo}}`);
  if (c.bpm) out.push(`{tempo: ${c.bpm}}`);
  if (out.length) out.push('');
  for (const r of c.righe) out.push(rigaChordPro(r));
  return out.join('\n') + '\n';
}

function rigaChordPro(r: Riga): string {
  switch (r.tipo) {
    case 'vuota': return '';
    case 'commento': return `{comment: ${r.testo}}`;
    case 'tab': return r.testo;
    case 'inizio': return `{${NOMI_SEZIONE[r.sezione][0]}${r.etichetta ? `: ${r.etichetta}` : ''}}`;
    case 'fine': return `{${NOMI_SEZIONE[r.sezione][1]}}`;
    case 'testo': return r.pezzi.map((p) => (p.accordo || p.grezzo ? `[${testoAccordo(p)}]` : '') + p.testo).join('');
  }
}

/**
 * "Chords above lyrics" text for the editor, readable by anyone; sections stay as ChordPro directives.
 * `nome` writes a chord (so the editor can follow the chosen notation).
 */
export function scriviTestoConAccordi(c: Canzone, nome: (p: Pezzo) => string = testoAccordo): string {
  const out: string[] = [];
  for (const r of c.righe) {
    if (r.tipo !== 'testo') {
      out.push(r.tipo === 'commento' && ETICHETTA.test(`${r.testo}:`) ? `${r.testo}:` : rigaChordPro(r));
      continue;
    }
    if (!r.pezzi.some((p) => p.accordo || p.grezzo)) {
      out.push(r.pezzi.map((p) => p.testo).join(''));
      continue;
    }
    let sopra = '';
    let sotto = '';
    for (const p of r.pezzi) {
      if (p.accordo || p.grezzo) {
        // A chord never touches the previous one: push it right, and the lyrics with it.
        if (sopra.length > sotto.length) sotto = sotto.padEnd(sopra.length, ' ');
        sopra = sopra.padEnd(sotto.length, ' ') + nome(p) + ' ';
      }
      sotto += p.testo;
    }
    out.push(sopra.replace(/\s+$/, ''));
    if (sotto.trim()) out.push(sotto.replace(/\s+$/, ''));
  }
  return out.join('\n');
}
