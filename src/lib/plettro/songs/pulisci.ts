// Tidy up lyrics and chords copied from a web page before the parser reads them: the band searches
// and copies by hand (no scraping: see PLETTRO.md, section 7), this only removes what the page
// added around the song (tablature, chord diagrams, buttons, credits) and reads capo and key.
import { eRigaDiAccordi } from './canzone';
import { leggiSimbolo } from './simboli';

export interface Pulito {
  testo: string;
  /** Capo read from the page ("Capo 2", "Capotasto al 3° tasto"), null if not said. */
  capo: number | null;
  tonalita: string | null;
  /** How many lines were removed. */
  tolte: number;
}

const piano = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Words that pages put next to the title ("Titolo accordi", "Title chords by Artist").
const CONTORNO_TITOLO = new Set(['accordi', 'chords', 'chord', 'testo', 'tab', 'tabs', 'by', 'di', 'e', 'and', 'lyrics', 'official', 'ver', 'version', 'versione']);

function eTitolo(riga: string, titolo: string, artista: string) {
  if (!titolo) return false;
  const essenziale = (s: string) => piano(s).split(' ').filter((p) => p && !CONTORNO_TITOLO.has(p) && !/^\d+$/.test(p)).join(' ');
  const resto = essenziale(riga);
  const t = essenziale(titolo);
  const a = essenziale(artista);
  return !!resto && (resto === t || (!!a && (resto === a || resto === `${t} ${a}` || resto === `${a} ${t}`)));
}

const RIGA_CAPO = /^\s*capo(?:tasto)?\b\s*[:\-–]?\s*(?:al\s+|on\s+|at\s+)?(\d{1,2})/i;
const SENZA_CAPO = /^\s*(?:no\s+capo|senza\s+capo(?:tasto)?|capo(?:tasto)?\s*[:\-–]?\s*(?:no|none|nessuno|0))\b/i;
const RIGA_TONO = /^\s*(?:key|tonalit[aà]|tono)\s*[:\-–]\s*(\S+)/i;
const ACCORDATURA = /^\s*(?:tuning|accordatura)\b/i;
// Tablature: a string name and a bar, or a run of dashes with fret numbers.
const TAB = /^\s*(?:[A-Ga-g][#b]?\s*[|:]\s*[-–0-9hpbrsvx/\\~|*().^ ]*-{2,}[-–0-9hpbrsvx/\\~|*().^ ]*|\|?-{3,}[-–0-9hpbrsvx/\\~|*().^ ]*)$/;
// Buttons, credits and boilerplate of chord sites (short lines only: never a lyric).
const SITO = /^\s*(?:accordi e spartiti|testo e accordi|ultimate[- ]?guitar|chords? by|tabbed by|tab by|transcribed by|trascritt[oa] da|difficulty|difficolt[aà]|strumming|ritmo\s*:|rate this|report bad|print|stampa|autoscroll|scorrimento automatico|transpose|trasponi|font size|aggiungi a|add to playlist|condividi|share|pubblicit[aà]|advertisement|sponsor|commenti|comments|last edit|ultima modifica|\d[\d.,]*\s+(?:views|visualizzazioni)|www\.|https?:\/\/|©|copyright|tutti i diritti|all rights reserved|[a-z]+ tab$|official|preferiti|favorites|mostra (?:accordi|diagrammi)|show chords|hide chords)/i;
const RITORNELLO = /^\s*\[?\s*(?:rit(?:ornello)?|chorus|refrain)\.?\s*\d*\s*\]?\s*:?\s*$/i;
const ALTRA_ETICHETTA = /^\s*\[?\s*(?:strofa|verse|intro|bridge|ponte|special|outro|finale|coda|pre-?rit\w*|pre-?chorus|interludio|solo|strumentale)\b[^\]:]*\]?\s*:?\s*$/i;

/** "Am x02210", "C: x32010", "x02210": a line of chord diagrams. */
function eDiagrammi(riga: string) {
  const t = riga.trim().split(/\s+/).map((x) => x.replace(/:$/, ''));
  let diteggiature = 0;
  for (const x of t) {
    if (/^[x0-9]{4,6}$/i.test(x) && /\d/.test(x)) diteggiature++;
    else if (!x || !leggiSimbolo(x)) return false;
  }
  return diteggiature > 0;
}

export function ripulisci(grezzo: string, opz: { titolo?: string; artista?: string } = {}): Pulito {
  let capo: number | null = null;
  let tonalita: string | null = null;
  let tolte = 0;
  const righe = grezzo
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    // Ultimate Guitar's raw markup: [ch]G[/ch] and [tab]…[/tab] (alignment ignores the tags).
    .replace(/\[\/?(?:ch|tab)\]/gi, '')
    .split('\n');

  const tenute: string[] = [];
  // The title is looked for only above the song: a chorus line may well be the title.
  let inTesta = true;
  for (const r of righe) {
    if (inTesta && (eRigaDiAccordi(r) || /\[[^\]]+\]/.test(r) || RITORNELLO.test(r) || ALTRA_ETICHETTA.test(r))) inTesta = false;
    const corta = r.trim().length <= 80;
    const c = RIGA_CAPO.exec(r);
    if (corta && c) { capo = Math.min(11, Number(c[1])); tolte++; continue; }
    if (corta && SENZA_CAPO.test(r)) { capo = 0; tolte++; continue; }
    const k = RIGA_TONO.exec(r);
    if (corta && k) {
      const v = k[1].replace(/[.,;]$/, '');
      if (leggiSimbolo(v)) tonalita = v;
      tolte++;
      continue;
    }
    if (r.trim() && ((corta && ACCORDATURA.test(r)) || (r.trim().length <= 60 && SITO.test(r)) || TAB.test(r) || eDiagrammi(r) || (inTesta && eTitolo(r, opz.titolo ?? '', opz.artista ?? '')))) {
      tolte++;
      continue;
    }
    tenute.push(r.replace(/\s+$/, ''));
  }

  // Choruses become {soc}/{eoc}, so the reader and the karaoke know them: from the label to the
  // next blank line or label. A label with nothing after it ("Rit. x2") stays a label.
  const out: string[] = [];
  let aperto = false;
  const chiudi = () => { if (aperto) { out.push('{eoc}'); aperto = false; } };
  for (let i = 0; i < tenute.length; i++) {
    const r = tenute[i];
    if (RITORNELLO.test(r) && tenute[i + 1]?.trim()) {
      chiudi();
      out.push('{soc}');
      aperto = true;
      continue;
    }
    if (!r.trim() || ALTRA_ETICHETTA.test(r) || RITORNELLO.test(r)) chiudi();
    out.push(r);
  }
  chiudi();

  // At most one blank line in a row, none at the ends.
  const testo = out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
  return { testo, capo, tonalita, tolte };
}
