// The Songs section: library, setlists, editor, reader, stage mode.
// Routes: #canzoni, #canzoni/scalette, #canzoni/nuova, #canzoni/<id>, #canzoni/<id>?s=<setlist>,
// #canzoni/<id>/modifica, #canzoni/scaletta/<id>, #canzoni/karaoke/<setlist>.
import type { Suonatore } from '../../../lib/plettro/audio/synth';
import { leggiCanzone, scriviChordPro, scriviTestoConAccordi, sembraChordPro, type Canzone } from '../../../lib/plettro/songs/canzone';
import { ripulisci } from '../../../lib/plettro/songs/pulisci';
import { conParte, nomeSezione, pulisciParti, sezioni, STRUMENTI, type Strumento } from '../../../lib/plettro/songs/parti';
import { leggiSimbolo, scriviSimbolo, tipoPerDiagramma, type LivelloSemplifica, type Simbolo } from '../../../lib/plettro/songs/simboli';
import { BattitoATocco, velocitaDaBpm } from '../../../lib/plettro/songs/tempo';
import { accordiUsati, proponiCapo, tonalitaMostrate, trasformatore } from '../../../lib/plettro/songs/trasporto';
import { tipoAccordo, toni } from '../../../lib/plettro/theory/chords';
import { nomeNota, pc } from '../../../lib/plettro/theory/notes';
import { etichettaPosizione, midiPosizione, posizioni } from '../../../lib/plettro/theory/voicings';
import { diagramma } from '../disegni';
import { S, salva } from '../stato';
import * as A from './archivio';
import { pagina, schermoIntero, SchermoAcceso, Scorrimento } from './palco';
import { rendiCanzone } from './rendi';
import { tempo as tempoDi, TEMPI, type IdTempo } from '../../../lib/plettro/audio/metronomo';
import { nomeTonalita, trasponiTonalita } from '../../../lib/plettro/songs/simboli';
import { tonalitaDi } from '../../../lib/plettro/songs/trasporto';
import { NotaStabile, TESTO_ESITO, tonalitaConsigliate } from '../../../lib/plettro/voce/estensione';
import type { Campione } from '../../../lib/plettro/voce/esercizi';
import type { NotaMelodia } from '../../../lib/plettro/theory/harmony';
import { estremi, trascrivi } from '../../../lib/plettro/voce/trascrivi';
import { lampeggia, type MotoreMetronomo } from '../metronomo';
import { Ascolto, MESSAGGIO_MICROFONO } from '../voce/ascolto';
import { Rullo } from '../voce/rullo';
import { pdfScaletta, type RigaPdf } from '../../../lib/plettro/songs/pdf';
import { bandConfigurata, type Band } from './band';
import { NoteBand } from './noteband';
import { conOttava } from '../voce/vista';
import { eventi, Inseguitore } from '../../../lib/plettro/ascolto/accordi';
import { Orecchio } from './orecchio';
import { DalVivo } from './dalvivo';
import { elencoNomi, type Posto } from './insieme';
import { Karaoke } from './karaoke';
import { applica, CAMPI, cambiataPerLaBand, separa } from './personali';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const piano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** The capo this member plays the song with: their own when signed in, otherwise the song's. */
const capoDi = (b: A.Brano) => (S.band ? S.mie[b.id]?.capo ?? b.capo : b.capo);
/** A web search for the song's lyrics and chords, in the person's own browser (no scraping). */
const ricerca = (titolo: string, artista: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${titolo} ${artista} accordi`.replace(/\s+/g, ' ').trim())}`;
/** Songs still waiting for lyrics and chords, in library order. */
const daCompletare = (brani: A.Brano[]) => brani.filter(A.senzaTesto).sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
const STELLA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z" fill="var(--riempi, none)" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/></svg>';

const SOTTOVISTE = ['c-elenco', 'c-scaletta', 'c-editor', 'c-lettore', 'c-karaoke'] as const;

export class VistaCanzoni {
  private brano: A.Brano | null = null;
  private canzone: Canzone | null = null;
  private accordiMostrati: Simbolo[] = [];
  private scalettaAttiva: A.Scaletta | null = null;
  private scalettaAperta: A.Scaletta | null = null;
  private scorrimento = new Scorrimento(() => this.aggiornaScorri());
  private schermo = new SchermoAcceso();
  private tap = new BattitoATocco();
  private inPalco = false;
  private salvataggio: ReturnType<typeof setTimeout> | undefined;
  private anteprima: ReturnType<typeof setTimeout> | undefined;
  private pressione: ReturnType<typeof setTimeout> | undefined;
  private saltaClick = false;
  private richiesta = 0;

  private ascolto: Ascolto;
  /** Listening mode: the microphone and the chord follower of the open song. */
  private orecchio: Orecchio;
  private inseguitore: Inseguitore | null = null;
  private branoAscolto: string | null = null;
  /** Live setlist with the band's other phones (stage + setlist + signed in). */
  private dalVivo = new DalVivo((p) => this.seguiBand(p), () => this.disegnaDalVivo());
  /** The song we're moving to because the band went there (not a choice of ours). */
  private seguendo: Posto | null = null;
  private karaoke = new Karaoke();
  /** Band notes and previous versions under a band song. */
  private noteBand = new NoteBand(
    (id) => this.band?.nome(id) ?? '',
    (id) => this.ripristinata(id),
    (id) => S.coda.some((x) => x[0] === 'b' && x.slice(x.indexOf(':') + 1) === id),
  );
  /** Library filter: only the songs without lyrics yet. */
  private soloDaFare = false;
  /** Instrument whose part is open in the parts panel, and the redraw after typing in it. */
  private strumentoParti: Strumento = 'chitarra';
  private ridisegnoParti: ReturnType<typeof setTimeout> | undefined;
  /** The editor's text as it would be without the cleaning, to put it back. */
  private senzaPulizia: string | null = null;
  /** Signed in: the song as stored, while the reader shows it with this member's own settings. */
  private originale: A.Brano | null = null;
  /** The reader started the metronome (count-in or clicks): it stops it when leaving. */
  private metroMio = false;
  private inConto = false;
  private bozza: NotaMelodia[] | null = null;
  private rulloMelodia: Rullo | null = null;
  private registra = 0;

  constructor(private suono: Suonatore, private motore: MotoreMetronomo) {
    this.ascolto = new Ascolto(suono);
    this.orecchio = new Orecchio(suono);
  }

  /** Transposition shown: the setlist's "key of the night" wins over the song's own. */
  private get serata() {
    const b = this.brano;
    const v = b && this.scalettaAttiva?.voci?.[b.id];
    return { nota: v?.nota?.trim() || '', trasporto: typeof v?.trasporto === 'number' ? v.trasporto : null };
  }

  private get trasportoMostrato() {
    return this.serata.trasporto ?? this.brano?.trasporto ?? 0;
  }

  /* ---------- Routing ---------- */

  private repertorioPronto: Promise<void> | null = null;
  /** The band's shared songbook (set by app.ts); null when Supabase isn't configured. */
  band: Band | null = null;
  /** The last route drawn, to draw it again after signing in. */
  private percorso = '';

  /** Without Supabase, the band's setlist goes into the local library once, before the first
   *  list is drawn. With Supabase the songbook already starts from the same list. */
  private repertorio() {
    if (S.band || bandConfigurata) return Promise.resolve();
    this.repertorioPronto ??= A.caricaRepertorio(S.repertorio).then((r) => {
      if (!A.soloMemoria) { S.repertorio = r; salva(); }
    }).catch(() => undefined);
    return this.repertorioPronto;
  }

  /** With Supabase configured, songs belong to the band: no account, no songs. */
  private get chiusa() { return bandConfigurata && !S.band; }

  async disegna(percorso: string) {
    const n = ++this.richiesta;
    this.percorso = percorso;
    $('#c-accesso').hidden = !this.chiusa;
    if (this.chiusa) {
      this.lascia();
      this.karaoke.chiudi();
      for (const v of SOTTOVISTE) $(`#${v}`).hidden = true;
      // Leave no lyrics behind in the page after signing out.
      for (const id of ['#c-lista', '#c-scalette', '#c-sc-lista', '#c-ed-anteprima', '#c-testo']) $(id).innerHTML = '';
      $<HTMLTextAreaElement>('#c-ed-testo').value = '';
      this.scalettaAperta = null;
      return;
    }
    await this.repertorio();
    const [via, query] = percorso.split('?');
    const parti = via.split('/').filter(Boolean);
    const scalettaId = new URLSearchParams(query ?? '').get('s');
    // Moving between songs keeps scrolling state and the stage; any other page leaves them.
    const lettura = parti.length === 1 && parti[0] !== 'nuova' && parti[0] !== 'scalette';
    if (!lettura) this.lascia();
    if (parti[0] !== 'karaoke') this.karaoke.chiudi();
    let vista: (typeof SOTTOVISTE)[number] = 'c-elenco';
    if (parti[0] === 'karaoke' && parti[1]) { vista = 'c-karaoke'; $('#c-karaoke').hidden = false; await this.karaoke.apri(parti[1]); }
    else if (parti[0] === 'nuova') { vista = 'c-editor'; await this.editor(null); }
    else if (parti[0] === 'scaletta' && parti[1]) { vista = 'c-scaletta'; await this.scaletta(parti[1]); }
    else if (parti[0] && parti[0] !== 'scalette') {
      const b = await A.brano(parti[0]);
      if (n !== this.richiesta) return;
      if (!b) { location.hash = 'canzoni'; return; }
      if (parti[1] === 'modifica') { vista = 'c-editor'; this.lascia(); await this.editor(b); }
      else { vista = 'c-lettore'; await this.lettore(b, scalettaId); }
    } else {
      if (parti[0] === 'scalette') S.cschede = 'scalette';
      await this.elenco();
    }
    if (n !== this.richiesta) return;
    for (const v of SOTTOVISTE) $(`#${v}`).hidden = v !== vista;
  }

  /**
   * Songs came in from the band: redraw the library or the open setlist, unless the person is
   * typing in it (their field would lose focus). The open reader is left alone.
   */
  async ridisegna() {
    // Signing in or out opens or closes the whole section.
    if ($('#c-accesso').hidden === this.chiusa) {
      if (!$('#v-canzoni').hidden) await this.disegna(this.percorso);
      else $('#c-accesso').hidden = !this.chiusa;
      return;
    }
    if (!S.band) this.repertorioPronto = null;
    const attivo = document.activeElement;
    const scrive = attivo instanceof HTMLInputElement || attivo instanceof HTMLTextAreaElement || attivo instanceof HTMLSelectElement;
    await this.repertorio();
    if (!$('#c-elenco').hidden) { if (!scrive || !$('#c-elenco').contains(attivo)) await this.elenco(); }
    else if (!$('#c-scaletta').hidden && this.scalettaAperta && !(scrive && $('#c-scaletta').contains(attivo))) {
      if (await A.scaletta(this.scalettaAperta.id)) await this.scaletta(this.scalettaAperta.id);
      else location.hash = 'canzoni/scalette';
    }
  }

  /** Called when leaving the reader: stop scrolling, leave the stage. */
  lascia() {
    this.fermaScorri();
    if (this.inPalco) this.esciPalco();
    this.fermaVoce();
    this.ascolto.chiudi();
    this.fermaAscolto();
  }

  /** Leaving the Songs tab: the reader and the karaoke screen too. */
  esci() {
    this.lascia();
    this.karaoke.chiudi();
  }

  /* ---------- Library ---------- */

  private async elenco() {
    $('#c-memoria').hidden = !A.soloMemoria;
    const scheda = S.cschede === 'scalette' ? 'scalette' : 'brani';
    $('#c-schede').querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === scheda)));
    $('#c-pannello-brani').hidden = scheda !== 'brani';
    $('#c-pannello-scalette').hidden = scheda !== 'scalette';
    $<HTMLInputElement>('#c-preferite').checked = S.csolopref;
    $<HTMLInputElement>('#c-dafare').checked = this.soloDaFare;
    await Promise.all([this.listaBrani(), this.listaScalette()]);
  }

  private async listaBrani() {
    const tutti = await A.elencoBrani();
    const q = piano($<HTMLInputElement>('#c-cerca').value.trim());
    const brani = tutti
      .filter((b) => !S.csolopref || b.preferita)
      .filter((b) => !this.soloDaFare || A.senzaTesto(b))
      .filter((b) => !q || piano(`${b.titolo} ${b.artista} ${b.chordpro.replace(/\[[^\]]*\]|\{[^}]*\}/g, '')}`).includes(q))
      .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
    $('#c-lista').innerHTML = brani.map((b) => {
      const c = A.canzoneDi(b);
      const t = tonalitaMostrate(c, b, S.nota);
      return `<li><a href="#canzoni/${b.id}"><b>${esc(b.titolo)}</b><span>${esc([b.artista, t ? `in ${t.suona}` : '', capoDi(b) ? `capo ${capoDi(b)}` : '', A.senzaTesto(b) ? 'testo da aggiungere' : '', S.band && !b.remota ? 'solo su questo dispositivo' : ''].filter(Boolean).join(' · '))}</span></a><button type="button" class="pl-stella" data-pref="${b.id}" aria-pressed="${b.preferita}" aria-label="Preferita: ${esc(b.titolo)}">${STELLA}</button></li>`;
    }).join('');
    const n = daCompletare(tutti).length;
    $('#c-dafare-campo').hidden = n === 0;
    $('#c-dafare-t').textContent = `Solo da completare (${n})`;
    if (!n) this.soloDaFare = false;
    const vuoto = $('#c-vuoto');
    vuoto.hidden = brani.length > 0;
    vuoto.textContent = tutti.length
      ? 'Nessuna canzone corrisponde alla ricerca.'
      : 'Nessuna canzone, per ora. Tocca «Nuova canzone» e incolla il testo con gli accordi, oppure importa un file ChordPro.';
  }

  private async listaScalette() {
    const sc = (await A.elencoScalette()).sort((a, b) => b.aggiornata - a.aggiornata);
    $('#c-scalette').innerHTML = sc.map((s) => `<li><a href="#canzoni/scaletta/${s.id}"><b>${esc(s.nome)}</b><span>${s.brani.length} ${s.brani.length === 1 ? 'canzone' : 'canzoni'}</span></a></li>`).join('');
    $('#c-scalette-vuoto').hidden = sc.length > 0;
  }

  /* ---------- Setlist ---------- */

  private async scaletta(id: string) {
    const s = await A.scaletta(id);
    if (!s) { location.hash = 'canzoni/scalette'; return; }
    this.scalettaAperta = s;
    $<HTMLInputElement>('#c-sc-nome').value = s.nome;
    const brani = new Map((await A.elencoBrani()).map((b) => [b.id, b]));
    s.brani = s.brani.filter((x) => brani.has(x));
    $('#c-sc-lista').innerHTML = s.brani.map((id, i) => {
      const b = brani.get(id)!;
      const v = s.voci?.[id] ?? {};
      const c = A.canzoneDi(b);
      const t = tonalitaDi(c);
      const ton = (k: number) => (t ? nomeTonalita(trasponiTonalita(t, k), S.nota) : '');
      const opz = [`<option value="">Come la canzone${t ? ` (${ton(b.trasporto)})` : ''}</option>`]
        .concat(Array.from({ length: 13 }, (_, k) => k - 6).map((k) => `<option value="${k}"${v.trasporto === k ? ' selected' : ''}>${k > 0 ? '+' : ''}${k}${t ? ` · ${ton(k)}` : ''}</option>`));
      const info = [b.artista, v.trasporto != null && t ? `in ${ton(v.trasporto)}` : '', capoDi(b) ? `capo ${capoDi(b)}` : '', v.nota ?? ''].filter(Boolean).join(' · ');
      return `<li class="pl-traccia-ricca"><a href="#canzoni/${id}?s=${s.id}"><b>${esc(b.titolo)}</b><span>${esc(info)}</span></a><span class="pl-mini"><button type="button" class="pl-chip" data-su="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Sposta su ${esc(b.titolo)}">Su</button><button type="button" class="pl-chip" data-giu="${i}" ${i === s.brani.length - 1 ? 'disabled' : ''} aria-label="Sposta giù ${esc(b.titolo)}">Giù</button><button type="button" class="pl-chip" data-togli="${i}" aria-label="Togli ${esc(b.titolo)}">Togli</button></span>`
        + `<details class="pl-serata"><summary>Per questa serata</summary><div class="pl-griglia-campi"><div class="pl-campo"><label class="pl-lbl" for="sc-n-${i}">Nota da palco</label><input id="sc-n-${i}" data-nota="${id}" maxlength="80" value="${esc(v.nota ?? '')}" placeholder="Es. attacca la chitarra" /></div><div class="pl-campo"><label class="pl-lbl" for="sc-t-${i}">Tonalità della serata</label><select id="sc-t-${i}" data-ton="${id}">${opz.join('')}</select></div></div></details></li>`;
    }).join('');
    $('#c-sc-vuota').hidden = s.brani.length > 0;
    $<HTMLButtonElement>('#c-sc-palco').disabled = s.brani.length === 0;
    $<HTMLButtonElement>('#c-sc-pdf').disabled = s.brani.length === 0;
    $<HTMLAnchorElement>('#c-sc-karaoke').href = `#canzoni/karaoke/${s.id}`;
    $('#c-sc-karaoke').hidden = s.brani.length === 0;
    // Songs already in the setlist are left out, so the list shrinks as the setlist grows.
    const dentro = new Set(s.brani);
    const opzioni = [...brani.values()].filter((b) => !dentro.has(b.id)).sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
    $('#c-sc-brano').innerHTML = opzioni.length
      ? opzioni.map((b) => `<option value="${b.id}">${esc(b.titolo)}${b.artista ? ` · ${esc(b.artista)}` : ''}</option>`).join('')
      : `<option value="">${brani.size ? 'Ci sono già tutte le canzoni' : 'Nessuna canzone nella libreria'}</option>`;
    $<HTMLButtonElement>('#c-sc-aggiungi button[type=submit]').disabled = opzioni.length === 0;
  }

  /** The stage sheet: one row per song, with the key of the night, capo, BPM and stage note. */
  private async scaricaPdf() {
    const s = this.scalettaAperta;
    if (!s?.brani.length) return;
    const brani = new Map((await A.elencoBrani()).map((b) => [b.id, b]));
    const righe: RigaPdf[] = s.brani.flatMap((id) => {
      const b = brani.get(id);
      if (!b) return [];
      const v = s.voci?.[id] ?? {};
      const trasporto = typeof v.trasporto === 'number' ? v.trasporto : b.trasporto;
      const t = tonalitaMostrate(A.canzoneDi(b), { trasporto, capo: b.capo, semplifica: b.semplifica }, S.nota);
      const tempo = b.bpm ? `${b.bpm} BPM${b.tempo && b.tempo !== '4/4' ? ` in ${b.tempo}` : ''}` : '';
      const dettagli = [t ? (t.forme ? `in ${t.suona}, forme di ${t.forme}` : `in ${t.suona}`) : '', tempo, v.nota?.trim() ?? ''].filter(Boolean).join(' · ');
      return [{ titolo: b.titolo, capo: b.capo, dettagli }];
    });
    // Helvetica is what the PDF uses; Arial (or Liberation Sans) has the same widths.
    const g = document.createElement('canvas').getContext('2d');
    const misura = g ? (t: string, grassetto: boolean, corpo: number) => {
      g.font = `${grassetto ? 'bold ' : ''}${corpo}px Helvetica, Arial, 'Liberation Sans', sans-serif`;
      return g.measureText(t).width * 1.03;
    } : undefined;
    const data = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    const dati = pdfScaletta(righe, { titolo: s.nome, sottotitolo: `${righe.length} ${righe.length === 1 ? 'canzone' : 'canzoni'} · ${data}`, misura });
    A.scarica(`${A.nomeFile(s.nome)}.pdf`, dati, 'application/pdf');
  }

  /* ---------- Editor ---------- */

  private async editor(b: A.Brano | null) {
    this.brano = b;
    this.originale = null;
    const c = b ? A.canzoneDi(b) : null;
    $('#c-ed-titolo').textContent = b ? 'Modifica la canzone' : 'Nuova canzone';
    $<HTMLInputElement>('#c-ed-nome').value = b?.titolo ?? '';
    $<HTMLInputElement>('#c-ed-artista').value = b?.artista ?? '';
    $<HTMLInputElement>('#c-ed-tonalita').value = c?.tonalita ?? '';
    $<HTMLInputElement>('#c-ed-capo').value = String(b?.capo ?? 0);
    $<HTMLTextAreaElement>('#c-ed-testo').value = c ? scriviTestoConAccordi(c, (p) => (p.accordo ? scriviSimbolo(p.accordo, S.nota) : p.grezzo ?? '')) : '';
    const torna = b ? `#canzoni/${b.id}` : '#canzoni';
    $<HTMLAnchorElement>('#c-ed-indietro').href = torna;
    $<HTMLAnchorElement>('#c-ed-annulla').href = torna;
    $('#c-ed-elimina').hidden = !b;
    $('#c-ed-incolla').hidden = !navigator.clipboard?.readText;
    $('#c-ed-pulito').textContent = '';
    this.senzaPulizia = null;
    // Filling the songs one after the other: offered while editing one that has no lyrics yet.
    const altre = b && A.senzaTesto(b) ? daCompletare(await A.elencoBrani()).filter((x) => x.id !== b.id).length : 0;
    $('#c-ed-prossima').hidden = !altre;
    $('#c-ed-prossima').textContent = `Salva e passa alla prossima da completare (${altre})`;
    this.aggiornaAnteprima();
  }

  private aggiornaAnteprima() {
    const testo = $<HTMLTextAreaElement>('#c-ed-testo').value;
    const c = leggiCanzone(testo);
    const n = accordiUsati(c).length;
    const totale = c.righe.reduce((k, r) => k + (r.tipo === 'testo' ? r.pezzi.filter((p) => p.accordo).length : 0), 0);
    $('#c-ed-conta').textContent = testo.trim() ? `${totale} accordi riconosciuti (${n} diversi). Se un accordo non è colorato qui sotto, controlla come è scritto.` : '';
    $('#c-ed-anteprima').innerHTML = rendiCanzone(c, (s) => s, S.nota, false).html;
    // Fill empty fields from ChordPro directives.
    const nome = $<HTMLInputElement>('#c-ed-nome');
    const artista = $<HTMLInputElement>('#c-ed-artista');
    const ton = $<HTMLInputElement>('#c-ed-tonalita');
    if (!nome.value && c.titolo) nome.value = c.titolo;
    if (!artista.value && c.artista) artista.value = c.artista;
    if (!ton.value && c.tonalita) ton.value = c.tonalita;
  }

  /**
   * Put text copied from a web page into the editor, cleaned: what the site added goes, capo and
   * key fill the empty fields. ChordPro is left as it is. «Rimetti com'era» brings the copy back.
   */
  private incollaPulito(grezzo: string) {
    const area = $<HTMLTextAreaElement>('#c-ed-testo');
    const { selectionStart: da, selectionEnd: a, value } = area;
    if (sembraChordPro(grezzo)) { area.setRangeText(grezzo, da, a, 'end'); this.aggiornaAnteprima(); return; }
    const p = ripulisci(grezzo, { titolo: $<HTMLInputElement>('#c-ed-nome').value, artista: $<HTMLInputElement>('#c-ed-artista').value });
    area.setRangeText(p.testo, da, a, 'end');
    const capo = $<HTMLInputElement>('#c-ed-capo');
    const ton = $<HTMLInputElement>('#c-ed-tonalita');
    const trovati: string[] = [];
    if (p.capo !== null && (!capo.value || capo.value === '0')) { capo.value = String(p.capo); if (p.capo) trovati.push(`capotasto al ${p.capo}° tasto`); }
    if (p.tonalita && !ton.value) { ton.value = p.tonalita; trovati.push(`tonalità ${p.tonalita}`); }
    this.senzaPulizia = p.tolte ? value.slice(0, da) + grezzo + value.slice(a) : null;
    const msg = $('#c-ed-pulito');
    msg.innerHTML = p.tolte || trovati.length
      ? `${p.tolte ? `Ho tolto ${p.tolte === 1 ? '1 riga aggiunta' : `${p.tolte} righe aggiunte`} dal sito.` : ''}${trovati.length ? ` Ho trovato ${trovati.join(' e ')}.` : ''} Controlla l'anteprima.${this.senzaPulizia !== null ? ' <button type="button" class="pl-link" id="c-ed-ripristina">Rimetti com\'era</button>' : ''}`
      : '';
    this.aggiornaAnteprima();
  }

  private async salvaEditor(prossima = false) {
    const c = leggiCanzone($<HTMLTextAreaElement>('#c-ed-testo').value);
    c.titolo = $<HTMLInputElement>('#c-ed-nome').value.trim() || c.titolo || 'Senza titolo';
    c.artista = $<HTMLInputElement>('#c-ed-artista').value.trim() || c.artista;
    const ton = $<HTMLInputElement>('#c-ed-tonalita').value.trim();
    c.tonalita = ton && leggiSimbolo(ton) ? ton : null;
    c.capo = Math.max(0, Math.min(11, parseInt($<HTMLInputElement>('#c-ed-capo').value, 10) || 0));
    const b = this.brano ? { ...this.brano } : A.branoDa(c);
    b.titolo = c.titolo;
    b.artista = c.artista;
    b.capo = c.capo;
    if (c.bpm && !b.bpm) b.bpm = c.bpm;
    b.chordpro = scriviChordPro(c);
    await A.salvaBrano(b);
    if (prossima) {
      // The next song without lyrics in library order, starting over from the top at the end.
      const lista = daCompletare(await A.elencoBrani());
      const dopo = lista.find((x) => x.titolo.localeCompare(b.titolo, 'it') > 0) ?? lista[0];
      if (dopo) { location.hash = `canzoni/${dopo.id}/modifica`; scrollTo({ top: 0 }); return; }
    }
    location.hash = `canzoni/${b.id}`;
  }

  /* ---------- Reader ---------- */

  private async lettore(b: A.Brano, scalettaId: string | null) {
    clearTimeout(this.salvataggio);
    this.originale = S.band ? { ...b } : null;
    // Notes and versions compare with the band's song, not with this member's own capo and speed.
    this.noteBand.apri(b);
    if (S.band) b = applica(b, S.mie[b.id]);
    this.brano = b;
    this.canzone = A.canzoneDi(b);
    this.scalettaAttiva = scalettaId ? await A.scaletta(scalettaId) : null;
    $<HTMLAnchorElement>('#c-indietro').href = this.scalettaAttiva ? `#canzoni/scaletta/${this.scalettaAttiva.id}` : '#canzoni';
    $('#c-indietro').textContent = this.scalettaAttiva ? this.scalettaAttiva.nome : 'Canzoni';
    $('#c-titolo').textContent = b.titolo;
    $('#c-artista').textContent = b.artista;
    $<HTMLAnchorElement>('#c-modifica').href = `#canzoni/${b.id}/modifica`;
    $('#c-preferita').setAttribute('aria-pressed', String(b.preferita));
    $('#c-preferita').textContent = b.preferita ? 'Preferita' : 'Segna come preferita';
    $<HTMLInputElement>('#c-velocita').value = String(b.velocita);
    $('#c-velocita-v').textContent = `${b.velocita} px al secondo`;
    $<HTMLInputElement>('#c-bpm').value = b.bpm ? String(b.bpm) : '';
    $<HTMLInputElement>('#c-battute').value = String(b.battute);
    $<HTMLInputElement>('#c-battiti').value = String(b.battiti);
    $('#c-tempo').innerHTML = TEMPI.map((t) => `<option value="${t.id}"${t.id === (b.tempo ?? '4/4') ? ' selected' : ''}>${t.id}</option>`).join('');
    $<HTMLSelectElement>('#c-conto').value = String(b.conto ?? 0);
    $<HTMLInputElement>('#c-clic').checked = S.cclic;
    this.scorrimento.velocita = b.velocita;
    const sc = await A.elencoScalette();
    $('#c-scaletta-sel').innerHTML = sc.length
      ? sc.map((s) => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')
      : '<option value="">Crea prima una scaletta</option>';
    const chi = b.remota ? this.band?.nome(b.modificataDa) : '';
    $('#c-modifica-info').hidden = !b.remota;
    $('#c-modifica-info').textContent = b.remota
      ? `Nel canzoniere della band · ultima modifica${chi ? ` di ${chi}` : ''} il ${new Date(b.aggiornata).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} alle ${new Date(b.aggiornata).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
      : '';
    const serata = this.serata;
    $('#c-nota-palco').hidden = !serata.nota;
    $('#c-nota-palco').textContent = serata.nota;
    this.fermaVoce();
    this.bozza = null;
    this.pannelloVoce();
    this.strumentoParti = S.strumento || 'chitarra';
    this.pannelloParti();
    this.barraPalco();
    this.testo();
    void this.aggiornaDalVivo();
    if (this.inPalco) { scrollTo({ top: 0 }); (document.activeElement as HTMLElement | null)?.blur(); }
  }

  /** Redraw the lyrics and everything that depends on transposition, capo, simplification. */
  private testo() {
    const b = this.brano!;
    const c = this.canzone!;
    const vista = { trasporto: this.trasportoMostrato, capo: b.capo, semplifica: b.semplifica };
    // The player's own part under each section; the voice reads the lyrics without chords.
    const mio = S.strumento;
    const parti = mio ? pulisciParti(b.parti)[mio] : undefined;
    const parte = mio && parti ? { nome: STRUMENTI.find((x) => x.id === mio)!.nome, testo: (k: string) => parti[k] ?? null } : undefined;
    const { html, accordi } = rendiCanzone(c, trasformatore(c, vista), S.nota, true, parte);
    this.accordiMostrati = accordi;
    const testo = $('#c-testo');
    testo.innerHTML = html || `<div class="pl-nota"><p>Questa canzone non ha ancora testo e accordi.${b.repertorio ? ' Viene dalla scaletta della band: ci sono solo titolo e artista.' : ''} Capotasto, BPM e conto iniziale si possono già impostare qui, e finiscono nel PDF della scaletta.</p><p class="pl-bottoni"><a class="pl-link" href="#canzoni/${b.id}/modifica">Aggiungi testo e accordi<span class="pl-freccia" aria-hidden="true"></span></a><a class="pl-link" href="${esc(ricerca(b.titolo, b.artista))}" target="_blank" rel="noopener noreferrer">Cerca in rete<span class="pl-freccia" aria-hidden="true"></span></a></p></div>`;
    testo.style.setProperty('--dim', `${this.dim}px`);
    testo.classList.toggle('pl-senza-accordi', mio === 'voce' && !S.accordiVoce);
    $<HTMLSelectElement>('#c-strumento').value = mio;
    $('#c-accordi-voce-c').hidden = mio !== 'voce';
    $('#c-accordi-voce').setAttribute('aria-pressed', String(S.accordiVoce));
    $('#c-accordi-voce').textContent = S.accordiVoce ? 'Nascondi' : 'Mostra';
    if (this.orecchio.attivo) this.seguiBrano();
    const tr = vista.trasporto;
    $('#c-trasporto').textContent = tr > 0 ? `+${tr}` : String(tr);
    $('#c-capo').textContent = String(b.capo);
    $('#c-dim').textContent = String(this.dim);
    // Signed in: say what is personal, and offer the song's own values once one differs.
    const o = this.originale;
    $('#c-personali').hidden = !o;
    $('#c-personali-reset').hidden = !o || !CAMPI.some((k) => b[k] !== o[k] || S.mie[b.id]?.[k] !== undefined);
    $('#c-semplifica').querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.s) === b.semplifica)));
    const t = tonalitaMostrate(c, vista, S.nota);
    const serata = this.serata.trasporto !== null ? ' · tonalità della serata' : '';
    $('#c-tonalita').textContent = !t ? '' : (t.forme ? `Suona in ${t.suona} · capotasto al ${b.capo}° tasto, forme di ${t.forme}` : `Tonalità: ${t.suona}`) + serata;
    const proposte = proponiCapo(c, tr, S.nota);
    const ora = proposte.find((p) => p.capo === b.capo);
    const meglio = proposte[0];
    const consiglio = $('#c-capo-consiglio');
    if (meglio && ora && meglio.capo !== b.capo && meglio.barre < ora.barre) {
      consiglio.innerHTML = `Consiglio: <button type="button" class="pl-link" data-capo-a="${meglio.capo}">${meglio.capo ? `capotasto al ${meglio.capo}° tasto, forme di ${esc(meglio.forme)}` : `senza capotasto, forme di ${esc(meglio.forme)}`}</button> (${ora.barre - meglio.barre} barrè in meno).`;
    } else consiglio.textContent = '';
  }

  /** One box per section of the song (and the parts left over from sections no longer there). */
  private pannelloParti() {
    const b = this.brano;
    const c = this.canzone;
    if (!b || !c) return;
    $<HTMLSelectElement>('#c-parti-strumento').value = this.strumentoParti;
    const mie = pulisciParti(b.parti)[this.strumentoParti] ?? {};
    const chiavi = sezioni(c);
    const orfane = Object.keys(mie).filter((k) => !chiavi.includes(k));
    $('#c-parti-campi').innerHTML = [...chiavi, ...orfane].map((k, i) => {
      const nome = `${nomeSezione(k)}${orfane.includes(k) ? ' (non c’è più nel testo)' : ''}`;
      return `<div class="pl-campo"><label class="pl-lbl" for="c-parte-${i}">${esc(nome)}</label><textarea id="c-parte-${i}" class="pl-parte-campo" rows="${(mie[k] ?? '').split('\n').length + 1}" spellcheck="false" autocapitalize="off" data-sez="${esc(k)}">${esc(mie[k] ?? '')}</textarea></div>`;
    }).join('') + (chiavi.length === 1 ? '<p class="pl-muto pl-piccolo">Il testo non ha etichette di sezione: c’è solo il riquadro per tutta la canzone. Per scrivere la parte del ritornello, aggiungi «Rit.» o «Ritornello» sopra il ritornello nell’editor.</p>' : '');
  }

  private salvaPresto() {
    clearTimeout(this.salvataggio);
    const b = this.brano;
    if (b) this.salvataggio = setTimeout(() => void this.conserva(b), 400);
  }

  /**
   * Save the song open in the reader. Signed in, capo, simplification and speed are this member's
   * own: they go to their settings, and the song is saved only if something the band shares changed.
   */
  private async conserva(b: A.Brano, soloQui = false) {
    const o = this.originale;
    if (!o || b !== this.brano || o.id !== b.id) return A.salvaBrano(b, soloQui);
    const s = separa(b, o, S.mie[b.id]);
    if (s.cambiate) {
      S.mie[b.id] = { ...S.mie[b.id], ...s.personali };
      salva();
      this.band?.personali(b.id);
    }
    if (!soloQui && !cambiataPerLaBand(s.brano, o)) return;
    await A.salvaBrano(s.brano, soloQui);
    b.aggiornata = s.brano.aggiornata;
    this.originale = { ...s.brano };
  }

  /** Text size: per song, and the last one chosen is the starting size for the others. */
  private get dim() {
    const b = this.brano;
    return (b && S.mie[b.id]?.dim) || S.dim;
  }

  private cambiaDim(passo: number) {
    const b = this.brano;
    if (!b) return;
    const v = Math.max(14, Math.min(40, this.dim + passo));
    S.mie[b.id] = { ...S.mie[b.id], dim: v };
    S.dim = v;
    salva();
    this.band?.personali(b.id);
  }

  /** Back to the song's own capo, simplification and speed (the text size stays). */
  private usaQuelliDellaCanzone() {
    const b = this.brano;
    const o = this.originale;
    if (!b || !o) return;
    const dim = S.mie[b.id]?.dim;
    S.mie[b.id] = dim ? { dim } : {};
    salva();
    this.band?.personali(b.id);
    b.capo = o.capo; b.semplifica = o.semplifica; b.velocita = o.velocita;
    this.scorrimento.velocita = b.velocita;
    $<HTMLInputElement>('#c-velocita').value = String(b.velocita);
    $('#c-velocita-v').textContent = `${b.velocita} px al secondo`;
    this.testo();
  }

  /** Start or stop scrolling. With BPM and a count-in, the metronome counts first. */
  private scorri() {
    const b = this.brano;
    if (this.scorrimento.attivo || this.inConto) { this.fermaScorri(); return; }
    if (!b) return;
    this.fermaAscolto();
    const conto = b.conto ?? 0;
    const conMetro = !!b.bpm && (conto > 0 || S.cclic);
    if (!conMetro) { this.scorrimento.avvia(); this.aggiornaScorri(); return; }
    this.metroMio = true;
    this.inConto = conto > 0;
    this.motore.avvia(
      { bpm: b.bpm!, tempo: b.tempo ?? '4/4', accento: true, suddivisione: 1, conto: conto as 0 | 1 | 2 },
      { voce: S.metro.voce, soloConto: !S.cclic, quandoMusica: () => { this.inConto = false; this.scorrimento.avvia(); this.aggiornaScorri(); } },
    );
    if (!this.inConto) this.scorrimento.avvia();
    this.aggiornaScorri();
  }

  private fermaScorri() {
    this.scorrimento.ferma();
    this.inConto = false;
    if (this.metroMio) { this.metroMio = false; this.motore.ferma(); }
    this.aggiornaScorri();
  }

  private aggiornaScorri() {
    if (!this.scorrimento.attivo && !this.inConto && this.metroMio && !this.motore.attivo) this.metroMio = false;
    const attivo = this.scorrimento.attivo || this.inConto;
    for (const id of ['#c-scorri', '#c-palco-scorri']) {
      const el = $(id);
      el.setAttribute('aria-pressed', String(attivo));
    }
    const testo = this.inConto ? 'Conto…' : attivo ? 'Ferma' : 'Scorri';
    $('#c-scorri').lastElementChild!.textContent = testo;
    $('#c-scorri').firstElementChild!.className = attivo ? 'pl-pausa' : 'pl-triangolo';
    $('#c-palco-scorri').textContent = testo;
    if (attivo) void this.schermo.accendi();
    else if (!this.inPalco) void this.schermo.rilascia();
  }

  /* ---------- Listening mode ---------- */

  /** Start or stop following the song by ear. */
  private async ascolta() {
    if (this.orecchio.attivo) { this.fermaAscolto(); return; }
    const c = this.canzone;
    if (!c || !eventi(c).length) {
      this.statoAscolto('Questa canzone non ha accordi: l’ascolto segue gli accordi che suoni. Usa «Scorri».');
      return;
    }
    if (this.scorrimento.attivo || this.inConto) this.fermaScorri();
    this.statoAscolto('Chiedo il microfono…');
    if (!(await this.orecchio.apri())) {
      this.statoAscolto('<b>Il microfono non è disponibile.</b> Consenti il microfono nelle impostazioni del browser e riprova, oppure usa «Scorri».');
      return;
    }
    this.branoAscolto = null;
    this.seguiBrano();
    this.orecchio.avvia(() => this.inseguitore, (r) => { this.evidenzia(r, true); this.dalVivo.segnaRiga(r); });
    this.aggiornaAscolta();
    void this.schermo.accendi();
  }

  private fermaAscolto() {
    if (!this.orecchio.attivo && !this.inseguitore) return;
    this.orecchio.chiudi();
    this.inseguitore = null;
    this.branoAscolto = null;
    $('#c-testo').querySelector('.pl-r-qui')?.classList.remove('pl-r-qui');
    this.statoAscolto('');
    this.aggiornaAscolta();
    if (!this.inPalco && !this.scorrimento.attivo) void this.schermo.rilascia();
  }

  /**
   * A new follower for the song on screen (after a redraw, a transposition, the next song of the
   * setlist). The same song keeps its place; another one starts from the top.
   */
  private seguiBrano() {
    const b = this.brano;
    const c = this.canzone;
    if (!b || !c) return;
    const ev = eventi(c, this.trasportoMostrato);
    if (!ev.length) {
      this.orecchio.chiudi();
      this.inseguitore = null;
      this.aggiornaAscolta();
      this.statoAscolto('Questa canzone non ha accordi: l’ascolto si è fermato. Usa «Scorri».');
      return;
    }
    const prima = this.branoAscolto === b.id && this.inseguitore && this.inseguitore.pos >= 0 ? this.inseguitore.riga : null;
    this.inseguitore = new Inseguitore(ev);
    if (prima !== null) this.inseguitore.imposta(prima);
    this.branoAscolto = b.id;
    this.evidenzia(this.inseguitore.riga, false);
    this.statoAscolto('<b>In ascolto.</b> Il testo segue gli accordi che suoni. Se perde il punto, tocca la riga giusta.');
  }

  /** Mark the line being played and bring it to the upper third of the screen. */
  private evidenzia(riga: number, scorri: boolean) {
    const righe = $('#c-testo').querySelectorAll<HTMLElement>('.pl-r');
    $('#c-testo').querySelector('.pl-r-qui')?.classList.remove('pl-r-qui');
    const el = righe[riga];
    if (!el) return;
    el.classList.add('pl-r-qui');
    if (!scorri) return;
    const alto = el.getBoundingClientRect().top;
    const meta = innerHeight * (this.inPalco ? 0.3 : 0.35);
    if (Math.abs(alto - meta) > innerHeight * 0.1) scrollBy({ top: alto - meta, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  private statoAscolto(html: string) {
    $('#c-ascolto-stato').innerHTML = html;
  }

  private aggiornaAscolta() {
    const attivo = this.orecchio.attivo;
    for (const id of ['#c-ascolta', '#c-palco-ascolta']) {
      $(id).setAttribute('aria-pressed', String(attivo));
      $(id).textContent = attivo ? 'Smetti di ascoltare' : 'Ascolta';
    }
    $('#c-palco-ascolta').textContent = attivo ? 'Ascolto' : 'Ascolta';
  }

  private apriAccordo(i: number) {
    const s = this.accordiMostrati[i];
    if (!s) return;
    const { id, esatto } = tipoPerDiagramma(s);
    const r = pc(s.radice);
    const T = toni(r, tipoAccordo(id).intervalli);
    const nome = scriviSimbolo(s, S.nota);
    const forme = posizioni(r, id);
    $('#c-dlg-nome').textContent = nome;
    const note: string[] = [];
    if (!esatto) note.push(`Per ${nome} ti mostro la forma di ${nomeNota(s.radice, S.nota)}${tipoAccordo(id).suffisso}, la più vicina.`);
    if (s.basso) note.push(`Il ${nomeNota(s.basso, S.nota)} dopo la barra è il basso: se ci arrivi, suonalo sulla corda più grave.`);
    note.push('Tocca una forma per ascoltarla.');
    $('#c-dlg-nota').textContent = note.join(' ');
    $('#c-dlg-forme').innerHTML = forme.length
      ? forme.map((v, k) => `<button type="button" class="pl-forma" data-f="${k}">${diagramma(v, T, S.nota, `${nome}, ${etichettaPosizione(v)}`)}<small>${etichettaPosizione(v)}</small></button>`).join('')
      : '<p class="pl-muto">Nessuna forma comoda trovata.</p>';
    $('#c-dlg-forme').onclick = (e) => {
      const f = (e.target as HTMLElement).closest<HTMLElement>('[data-f]');
      if (f) this.suono.pennata(midiPosizione(forme[Number(f.dataset.f)].tasti));
    };
    $<HTMLDialogElement>('#c-dialogo').showModal();
  }

  /* ---------- Your voice: melody range, suggested key, transcription ---------- */

  private pannelloVoce() {
    const b = this.brano!;
    const c = this.canzone!;
    const haRange = b.melodiaBasso != null && b.melodiaAlto != null;
    $('#c-voce-melodia').innerHTML = haRange
      ? `Melodia nella tonalità originale: <b>${conOttava(b.melodiaBasso!)}–${conOttava(b.melodiaAlto!)}</b>${b.melodia?.length ? ` · trascritta, ${b.melodia.length} note` : ''}.`
      : 'Per consigliarti la tonalità mi servono la nota più grave e la più acuta della melodia.';
    const opz = (v: number | null | undefined, d: number) => Array.from({ length: 49 }, (_, i) => 36 + i).map((m) => `<option value="${m}"${m === (v ?? d) ? ' selected' : ''}>${conOttava(m)}</option>`).join('');
    $('#c-mel-basso').innerHTML = opz(b.melodiaBasso, 55);
    $('#c-mel-alto').innerHTML = opz(b.melodiaAlto, 67);
    const link = $<HTMLAnchorElement>('#c-mel-armonia');
    link.hidden = !b.melodia?.length;
    link.href = `#voce/armonia?brano=${b.id}`;
    $('#c-mel-editor').hidden = !this.bozza;
    const out = $('#c-consigli');
    const v = S.estensione;
    if (!v) { out.innerHTML = '<p class="pl-muto">Misura prima la tua estensione: <a class="pl-link" href="#voce">vai alla sezione Voce</a>.</p>'; return; }
    if (!haRange) { out.innerHTML = '<p class="pl-muto">Indica le note della melodia qui sopra.</p>'; return; }
    const t = tonalitaDi(c);
    const proposte = tonalitaConsigliate({ basso: b.melodiaBasso!, alto: b.melodiaAlto! }, v, (k) => {
      const p = proponiCapo(c, k, S.nota)[0];
      return p ? { capo: p.capo, forme: p.forme, barre: p.barre, costo: p.costo } : { capo: 0, forme: '', barre: 0, costo: 0 };
    });
    out.innerHTML = `<ul class="pl-consigli">${proposte.map((p) => {
      const suona = t ? nomeTonalita(trasponiTonalita(t, p.trasporto), S.nota) : `${p.trasporto > 0 ? '+' : ''}${p.trasporto}`;
      const chit = p.chitarra.capo ? `capo ${p.chitarra.capo}, forme di ${p.chitarra.forme}` : p.chitarra.forme ? `senza capo` : '';
      const ora = p.trasporto === b.trasporto && p.chitarra.capo === b.capo;
      return `<li><button type="button" class="pl-chip" data-consiglio="${p.trasporto}" data-capo-c="${p.chitarra.capo}" aria-pressed="${ora}">In ${esc(suona)}${chit ? ` · ${esc(chit)}` : ''}</button><span>${TESTO_ESITO[p.esito]}${p.chitarra.barre ? ` · ${p.chitarra.barre} barrè` : ' · nessun barrè'}</span></li>`;
    }).join('')}</ul><p class="pl-muto pl-piccolo">Tocca una tonalità per applicarla alla canzone: trasporto e capotasto si salvano.</p>`;
  }

  private fermaVoce() {
    this.registra++;
    this.ascolto.pausa();
    if (this.metroMio && !this.scorrimento.attivo && !this.inConto) { this.metroMio = false; this.motore.ferma(); }
    $('#c-mel-ferma').hidden = true;
    $('#c-mel-canta').hidden = false;
    $('#c-mel-trascrivi').hidden = false;
  }

  private async micVoce(): Promise<boolean> {
    const ok = await this.ascolto.apri();
    if (!ok) $('#c-mel-stato').innerHTML = MESSAGGIO_MICROFONO;
    return ok;
  }

  /** Mode 2: sing the lowest and highest notes of the melody. */
  private async cantaEstremi() {
    if (!(await this.micVoce())) return;
    this.fermaVoce();
    const id = this.registra;
    $('#c-mel-ferma').hidden = false;
    $('#c-mel-canta').hidden = true;
    $('#c-mel-trascrivi').hidden = true;
    const stabile = new NotaStabile(500, 35);
    let basso: number | null = null;
    let alto: number | null = null;
    const stato = $('#c-mel-stato');
    stato.textContent = 'Canta la melodia nella tonalità originale, o solo le sue note più basse e più alte. Poi tocca «Ferma».';
    this.ascolto.ascolta((ora, midi) => {
      if (id !== this.registra) return;
      const r = stabile.aggiungi(ora * 1000, midi);
      if (r.midi === null) return;
      const n = Math.round(r.midi);
      basso = basso === null ? n : Math.min(basso, n);
      alto = alto === null ? n : Math.max(alto, n);
      stabile.azzera();
      stato.textContent = `Più grave: ${conOttava(basso)} · più acuta: ${conOttava(alto)}. Tocca «Ferma» quando hai finito.`;
    });
    this.dopoFerma = async () => {
      const b = this.brano;
      if (!b || basso === null || alto === null || alto <= basso) { stato.textContent = 'Non ho sentito abbastanza note: riprova, o scegli le note a mano.'; return; }
      b.melodiaBasso = basso;
      b.melodiaAlto = alto;
      await this.conserva(b);
      stato.textContent = 'Note della melodia salvate.';
      this.pannelloVoce();
    };
  }

  /** Mode 3: sing the whole melody on the click, then fix it on the roll. */
  private async trascriviMelodia() {
    const b = this.brano;
    if (!b || !(await this.micVoce())) return;
    this.fermaVoce();
    const id = this.registra;
    $('#c-mel-ferma').hidden = false;
    $('#c-mel-canta').hidden = true;
    $('#c-mel-trascrivi').hidden = true;
    const bpm = b.bpm ?? 90;
    const stato = $('#c-mel-stato');
    stato.textContent = `Una battuta di conto a ${bpm} BPM${b.bpm ? '' : ' (scrivi i BPM della canzone per cambiarli)'}, poi canta la melodia sul clic. Tocca «Ferma» alla fine.`;
    const traccia: Campione[] = [];
    let inizio = Infinity;
    this.metroMio = true;
    this.motore.avvia({ bpm, tempo: b.tempo ?? '4/4', accento: true, suddivisione: 1, conto: 1 }, { voce: S.metro.voce, quandoMusica: () => { inizio = this.suono.ora; stato.textContent = 'Canta!'; } });
    this.ascolto.ascolta((ora, midi) => { if (id === this.registra && ora >= inizio) traccia.push({ t: ora - inizio, midi }); });
    this.dopoFerma = async () => {
      const note = trascrivi(traccia, { bpm });
      if (note.length < 2) { stato.textContent = 'Non ho sentito una melodia: riprova più vicino al microfono, o con le cuffie.'; return; }
      this.bozza = note;
      stato.textContent = `Ho trascritto ${note.length} note. Tocca una nota sul rullo per correggerla, poi «Salva la melodia».`;
      this.mostraBozza();
    };
  }

  private dopoFerma: (() => Promise<void>) | null = null;

  private mostraBozza() {
    const n = this.bozza ?? [];
    $('#c-mel-editor').hidden = !this.bozza;
    if (!this.bozza) return;
    this.rulloMelodia ??= new Rullo($<HTMLCanvasElement>('#c-mel-rullo'));
    const r = this.rulloMelodia;
    r.imposta(n.map((x) => ({ midi: x.midi, da: x.inizio, a: x.inizio + x.durata, tipo: 'canta' as const })));
    const fine = Math.max(4, ...n.map((x) => x.inizio + x.durata));
    r.mostraTutto(0, fine);
  }

  private correggi(fn: (n: NotaMelodia[], i: number) => void) {
    const r = this.rulloMelodia;
    if (!this.bozza || !r || r.selezionata < 0) { $('#c-mel-stato').textContent = 'Tocca prima una nota sul rullo.'; return; }
    fn(this.bozza, r.selezionata);
    this.mostraBozza();
  }

  /* ---------- Stage ---------- */

  private barraPalco() {
    const b = this.brano!;
    $('#c-palco-titolo').textContent = b.titolo;
    $('#c-palco-nota').textContent = this.serata.nota;
    const s = this.scalettaAttiva;
    const i = s ? s.brani.indexOf(b.id) : -1;
    const prossima = s && i >= 0 ? s.brani[i + 1] : undefined;
    $<HTMLButtonElement>('#c-palco-prec').hidden = !s;
    $<HTMLButtonElement>('#c-palco-succ').hidden = !s;
    $<HTMLButtonElement>('#c-palco-prec').disabled = !s || i <= 0;
    $<HTMLButtonElement>('#c-palco-succ').disabled = !prossima;
    $('#c-palco-prossima').textContent = '';
    if (prossima) void A.brano(prossima).then((p) => { if (p) $('#c-palco-prossima').textContent = `Poi: ${p.titolo}`; });
    else if (s) $('#c-palco-prossima').textContent = 'Ultima della scaletta';
  }

  private async entraPalco() {
    this.inPalco = true;
    document.documentElement.classList.add('pl-palco');
    (document.activeElement as HTMLElement | null)?.blur();
    await schermoIntero(true);
    void this.schermo.accendi();
    void this.aggiornaDalVivo();
    scrollTo({ top: 0 });
  }

  private esciPalco() {
    this.inPalco = false;
    document.documentElement.classList.remove('pl-palco');
    void this.dalVivo.esci();
    void schermoIntero(false);
    if (!this.scorrimento.attivo) void this.schermo.rilascia();
  }

  /* ---------- Live setlist ---------- */

  /** In or out of the live setlist, and tell the others which song we're on. */
  private async aggiornaDalVivo() {
    const s = this.scalettaAttiva;
    const b = this.brano;
    if (!this.inPalco || !s || !b || !S.band || !bandConfigurata) { await this.dalVivo.esci(); return; }
    if (this.dalVivo.attivo && this.dalVivo.brano !== b.id) {
      const seguito = this.seguendo?.brano === b.id ? this.seguendo : null;
      this.dalVivo.sono(b.id, seguito?.dal);
    }
    this.seguendo = null;
    await this.dalVivo.entra(s.id, s.brani, b.id);
  }

  /** Another phone chose a song: go there (the setlist, the stage and listening carry on). */
  private seguiBand(p: Posto) {
    const s = this.scalettaAttiva;
    if (!s || !this.inPalco || this.brano?.id === p.brano) return;
    this.seguendo = p;
    this.fermaScorri();
    location.hash = `canzoni/${p.brano}?s=${s.id}`;
  }

  private disegnaDalVivo() {
    const bt = $<HTMLButtonElement>('#c-palco-band');
    bt.hidden = !this.dalVivo.attivo;
    bt.setAttribute('aria-pressed', String(this.dalVivo.segui));
    const con = this.dalVivo.compagni.length ? `con ${elencoNomi(this.dalVivo.compagni)}` : 'nessun altro collegato';
    const schermo = this.dalVivo.schermo ? ' · karaoke collegato' : '';
    bt.textContent = this.dalVivo.segui ? `Dal vivo ${con}${schermo} · segui` : 'Sganciato dalla band · riaggancia';
  }

  private vaiInScaletta(passo: 1 | -1) {
    const s = this.scalettaAttiva;
    if (!s || !this.brano) return;
    const id = s.brani[s.brani.indexOf(this.brano.id) + passo];
    if (!id) return;
    this.fermaScorri();
    location.hash = `canzoni/${id}?s=${s.id}`;
  }

  /* ---------- Events ---------- */

  /** A version was restored on the database: fetch it and reopen the song as it is now. */
  private async ripristinata(id: string) {
    await this.band?.sincronizza(true);
    const b = await A.brano(id);
    if (b && this.brano?.id === id) await this.lettore(b, this.scalettaAttiva?.id ?? null);
  }

  collega() {
    this.noteBand.collega();
    // Library
    $('#c-schede').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
      if (!b) return;
      S.cschede = b.dataset.c as 'brani' | 'scalette';
      salva();
      location.hash = S.cschede === 'scalette' ? 'canzoni/scalette' : 'canzoni';
      void this.elenco();
    });
    $('#c-cerca').addEventListener('input', () => void this.listaBrani());
    $('#c-preferite').addEventListener('change', (e) => { S.csolopref = (e.target as HTMLInputElement).checked; salva(); void this.listaBrani(); });
    $('#c-dafare').addEventListener('change', (e) => { this.soloDaFare = (e.target as HTMLInputElement).checked; void this.listaBrani(); });
    $('#c-lista').addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pref]');
      if (!b) return;
      const br = await A.brano(b.dataset.pref!);
      if (!br) return;
      br.preferita = !br.preferita;
      // Favourites are personal: they don't go to the band.
      await A.salvaBrano(br, true);
      await this.listaBrani();
      document.querySelector<HTMLElement>(`[data-pref="${br.id}"]`)?.focus();
    });
    $('#c-importa').addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const msg = $('#c-msg');
      let n = 0;
      try {
        for (const f of input.files ?? []) n += await A.importaFile(f);
        msg.textContent = n === 1 ? 'Importata 1 canzone.' : `Importate ${n} canzoni.`;
      } catch (err) {
        msg.textContent = `Non riesco a leggere il file. ${err instanceof Error ? err.message : ''}`;
      }
      input.value = '';
      await this.elenco();
    });
    $('#c-esporta').addEventListener('click', async () => {
      A.scarica(`plettro-backup-${new Date().toISOString().slice(0, 10)}.json`, await A.esportaTutto(), 'application/json');
      $('#c-msg').textContent = 'Backup scaricato: tienilo da parte, ti serve per spostare le canzoni su un altro dispositivo.';
    });
    $<HTMLFormElement>('#c-nuova-scaletta').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = $<HTMLInputElement>('#c-nome-scaletta');
      const s: A.Scaletta = { id: A.nuovoId(), nome: nome.value.trim() || 'Scaletta', brani: [], aggiornata: 0 };
      await A.salvaScaletta(s);
      nome.value = '';
      location.hash = `canzoni/scaletta/${s.id}`;
    });

    // Setlist
    $('#c-sc-nome').addEventListener('change', async (e) => {
      const s = this.scalettaAperta;
      if (!s) return;
      s.nome = (e.target as HTMLInputElement).value.trim() || s.nome;
      await A.salvaScaletta(s);
    });
    $('#c-sc-lista').addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      const s = this.scalettaAperta;
      if (!b || !s) return;
      const l = s.brani;
      let fuoco = '';
      if (b.dataset.su) { const i = Number(b.dataset.su); [l[i - 1], l[i]] = [l[i], l[i - 1]]; fuoco = `[data-su="${i - 1}"]`; }
      else if (b.dataset.giu) { const i = Number(b.dataset.giu); [l[i + 1], l[i]] = [l[i], l[i + 1]]; fuoco = `[data-giu="${i + 1}"]`; }
      else if (b.dataset.togli) l.splice(Number(b.dataset.togli), 1);
      await A.salvaScaletta(s);
      await this.scaletta(s.id);
      if (fuoco) document.querySelector<HTMLElement>(`#c-sc-lista ${fuoco}:not(:disabled)`)?.focus();
    });
    $<HTMLFormElement>('#c-sc-aggiungi').addEventListener('submit', async (e) => {
      e.preventDefault();
      const s = this.scalettaAperta;
      const id = $<HTMLSelectElement>('#c-sc-brano').value;
      if (!s || !id || s.brani.includes(id)) return;
      s.brani.push(id);
      await A.salvaScaletta(s);
      await this.scaletta(s.id);
      $<HTMLSelectElement>('#c-sc-brano').focus();
    });
    $('#c-sc-palco').addEventListener('click', async () => {
      const s = this.scalettaAperta;
      if (!s?.brani.length) return;
      await this.entraPalco();
      location.hash = `canzoni/${s.brani[0]}?s=${s.id}`;
    });
    $('#c-sc-pdf').addEventListener('click', () => void this.scaricaPdf());
    this.karaoke.collega();
    $('#c-sc-elimina').addEventListener('click', async () => {
      const s = this.scalettaAperta;
      if (!s || !confirm(`Eliminare la scaletta «${s.nome}»? Le canzoni restano nella libreria.`)) return;
      await A.eliminaScaletta(s.id);
      location.hash = 'canzoni/scalette';
    });

    // Editor
    $('#c-ed-testo').addEventListener('input', () => {
      clearTimeout(this.anteprima);
      this.anteprima = setTimeout(() => this.aggiornaAnteprima(), 250);
    });
    $('#c-ed-file').addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const f = input.files?.[0];
      if (!f) return;
      $<HTMLTextAreaElement>('#c-ed-testo').value = await f.text();
      if (!$<HTMLInputElement>('#c-ed-nome').value && !leggiCanzone(await f.text()).titolo) $<HTMLInputElement>('#c-ed-nome').value = f.name.replace(/\.[^.]+$/, '');
      input.value = '';
      this.aggiornaAnteprima();
    });
    $<HTMLFormElement>('#c-editor').addEventListener('submit', (e) => { e.preventDefault(); void this.salvaEditor(); });
    $('#c-ed-prossima').addEventListener('click', () => void this.salvaEditor(true));
    $('#c-ed-cerca').addEventListener('click', () => {
      const titolo = $<HTMLInputElement>('#c-ed-nome').value.trim();
      if (!titolo) { $('#c-ed-pulito').textContent = 'Scrivi prima il titolo della canzone.'; $('#c-ed-nome').focus(); return; }
      open(ricerca(titolo, $<HTMLInputElement>('#c-ed-artista').value), '_blank', 'noopener');
    });
    $('#c-ed-incolla').addEventListener('click', async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (!t.trim()) { $('#c-ed-pulito').textContent = 'Negli appunti non c’è testo: copia prima la canzone dalla pagina.'; return; }
        const area = $<HTMLTextAreaElement>('#c-ed-testo');
        if (!area.value.trim()) area.setSelectionRange(0, area.value.length);
        this.incollaPulito(t);
      } catch {
        $('#c-ed-pulito').textContent = 'Il browser non mi lascia leggere gli appunti: tieni premuto nel riquadro del testo e scegli Incolla.';
      }
    });
    // A normal paste of more than a line is cleaned too.
    $('#c-ed-testo').addEventListener('paste', (e) => {
      const t = (e as ClipboardEvent).clipboardData?.getData('text/plain') ?? '';
      if (!t.includes('\n')) return;
      e.preventDefault();
      this.incollaPulito(t);
    });
    $('#c-ed-pulito').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id !== 'c-ed-ripristina' || this.senzaPulizia === null) return;
      $<HTMLTextAreaElement>('#c-ed-testo').value = this.senzaPulizia;
      this.senzaPulizia = null;
      $('#c-ed-pulito').textContent = 'Ho rimesso il testo com’era quando l’hai copiato.';
      this.aggiornaAnteprima();
    });
    $('#c-ed-elimina').addEventListener('click', async () => {
      const b = this.brano;
      if (!b || !confirm(`Eliminare «${b.titolo}»? Non si torna indietro.`)) return;
      await A.eliminaBrano(b.id);
      location.hash = 'canzoni';
    });

    // Reader
    $('#c-comandi').addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('button');
      const b = this.brano;
      if (!el || !b) return;
      if (el.dataset.tr) {
        const nuovo = Math.max(-11, Math.min(11, this.trasportoMostrato + Number(el.dataset.tr)));
        const sc = this.scalettaAttiva;
        if (sc && this.serata.trasporto !== null) {
          sc.voci = { ...sc.voci, [b.id]: { ...sc.voci?.[b.id], trasporto: nuovo } };
          void A.salvaScaletta(sc);
          this.testo();
          return;
        }
        b.trasporto = nuovo;
      }
      else if (el.dataset.capo) b.capo = Math.max(0, Math.min(11, b.capo + Number(el.dataset.capo)));
      else if (el.dataset.dim) { this.cambiaDim(Number(el.dataset.dim)); this.testo(); return; }
      else if (el.dataset.s) b.semplifica = Number(el.dataset.s) as LivelloSemplifica;
      else return;
      this.testo();
      this.salvaPresto();
    });
    $('#c-personali-reset').addEventListener('click', () => this.usaQuelliDellaCanzone());
    // Instrument parts.
    const opzioni = STRUMENTI.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('');
    $('#c-strumento').innerHTML = `<option value="">Nessuno: tutto il testo</option>${opzioni}`;
    $('#c-parti-strumento').innerHTML = opzioni;
    $('#c-strumento').addEventListener('change', (e) => {
      S.strumento = (e.target as HTMLSelectElement).value as Strumento | '';
      salva();
      if (S.strumento) { this.strumentoParti = S.strumento; this.pannelloParti(); }
      this.testo();
    });
    $('#c-accordi-voce').addEventListener('click', () => { S.accordiVoce = !S.accordiVoce; salva(); this.testo(); });
    $('#c-parti-strumento').addEventListener('change', (e) => {
      this.strumentoParti = (e.target as HTMLSelectElement).value as Strumento;
      this.pannelloParti();
    });
    $('#c-parti-campi').addEventListener('input', (e) => {
      const el = e.target as HTMLTextAreaElement;
      const b = this.brano;
      if (!b || el.dataset.sez === undefined) return;
      b.parti = conParte(b.parti, this.strumentoParti, el.dataset.sez, el.value);
      el.rows = Math.max(2, el.value.split('\n').length + 1);
      this.salvaPresto();
      clearTimeout(this.ridisegnoParti);
      if (this.strumentoParti === S.strumento) this.ridisegnoParti = setTimeout(() => this.testo(), 500);
    });
    $('#c-capo-consiglio').addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-capo-a]');
      if (!el || !this.brano) return;
      this.brano.capo = Number(el.dataset.capoA);
      this.testo();
      this.salvaPresto();
    });
    $('#c-testo').addEventListener('click', (e) => {
      if (this.saltaClick) { this.saltaClick = false; return; }
      const ch = (e.target as HTMLElement).closest<HTMLElement>('[data-ch]');
      if (ch) { this.apriAccordo(Number(ch.dataset.ch)); return; }
      // Listening, or a karaoke screen following: a tap on a line says "we're here".
      const riga = (e.target as HTMLElement).closest<HTMLElement>('.pl-r');
      if (riga && (this.inseguitore || (this.inPalco && this.dalVivo.schermo))) {
        let i = [...$('#c-testo').querySelectorAll('.pl-r')].indexOf(riga);
        if (this.inseguitore) { this.inseguitore.imposta(i); i = this.inseguitore.riga; }
        this.evidenzia(i, false);
        this.dalVivo.segnaRiga(i);
        return;
      }
      if (this.inPalco) pagina((e as MouseEvent).clientY < innerHeight / 3 ? -1 : 1);
    });
    // Long press on stage: next song of the setlist.
    $('#c-testo').addEventListener('pointerdown', () => {
      if (!this.inPalco || !this.scalettaAttiva) return;
      clearTimeout(this.pressione);
      this.pressione = setTimeout(() => { this.saltaClick = true; this.vaiInScaletta(1); }, 700);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#c-testo').addEventListener(ev, () => clearTimeout(this.pressione));
    $('#c-dlg-chiudi').addEventListener('click', () => $<HTMLDialogElement>('#c-dialogo').close());
    $('#c-dialogo').addEventListener('click', (e) => { if (e.target === e.currentTarget) $<HTMLDialogElement>('#c-dialogo').close(); });

    $('#c-scorri').addEventListener('click', () => this.scorri());
    $('#c-palco-scorri').addEventListener('click', () => this.scorri());
    $('#c-ascolta').addEventListener('click', () => void this.ascolta());
    $('#c-palco-ascolta').addEventListener('click', () => void this.ascolta());
    this.motore.colpo((c) => { if (!$('#c-lettore').hidden && this.metroMio) lampeggia($('#c-palco-luce'), c); });
    this.motore.fine(() => { if (this.metroMio && !this.scorrimento.attivo) { this.metroMio = false; this.inConto = false; this.aggiornaScorri(); } });
    $<HTMLSelectElement>('#c-tempo').addEventListener('change', (e) => {
      if (!this.brano) return;
      this.brano.tempo = (e.target as HTMLSelectElement).value as IdTempo;
      // Beats per bar follow the meter (in x/8 the BPM counts eighths).
      this.brano.battiti = tempoDi(this.brano.tempo).pulsazioni;
      $<HTMLInputElement>('#c-battiti').value = String(this.brano.battiti);
      this.salvaPresto();
    });
    $<HTMLSelectElement>('#c-conto').addEventListener('change', (e) => {
      if (!this.brano) return;
      this.brano.conto = Number((e.target as HTMLSelectElement).value) as 0 | 1 | 2;
      this.salvaPresto();
    });
    $<HTMLInputElement>('#c-clic').addEventListener('change', (e) => { S.cclic = (e.target as HTMLInputElement).checked; salva(); });

    // Your voice
    $<HTMLFormElement>('#c-mel-mano').addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = this.brano;
      if (!b) return;
      const basso = Number($<HTMLSelectElement>('#c-mel-basso').value);
      const alto = Number($<HTMLSelectElement>('#c-mel-alto').value);
      if (alto <= basso) { $('#c-mel-stato').textContent = 'La nota acuta deve essere più alta della grave.'; return; }
      b.melodiaBasso = basso;
      b.melodiaAlto = alto;
      await this.conserva(b);
      $('#c-mel-stato').textContent = 'Note della melodia salvate.';
      this.pannelloVoce();
    });
    $('#c-mel-canta').addEventListener('click', () => void this.cantaEstremi());
    $('#c-mel-trascrivi').addEventListener('click', () => void this.trascriviMelodia());
    $('#c-mel-ferma').addEventListener('click', async () => {
      const dopo = this.dopoFerma;
      this.dopoFerma = null;
      this.fermaVoce();
      if (this.metroMio) { this.metroMio = false; this.motore.ferma(); }
      await dopo?.();
    });
    $('#c-mel-rullo').addEventListener('click', (e) => {
      const r = this.rulloMelodia;
      if (!r || !this.bozza) return;
      const fine = Math.max(4, ...this.bozza.map((x) => x.inizio + x.durata));
      r.selezionata = r.notaA(e.clientX, e.clientY, 0, fine);
      this.mostraBozza();
      if (r.selezionata >= 0) $('#c-mel-stato').textContent = `Nota ${r.selezionata + 1}: ${conOttava(this.bozza[r.selezionata].midi)}. Usa Su, Giù o Togli.`;
    });
    $('#c-mel-su').addEventListener('click', () => this.correggi((n, i) => { n[i].midi++; }));
    $('#c-mel-giu').addEventListener('click', () => this.correggi((n, i) => { n[i].midi--; }));
    $('#c-mel-togli').addEventListener('click', () => this.correggi((n, i) => { n.splice(i, 1); this.rulloMelodia!.selezionata = -1; }));
    $('#c-mel-salva').addEventListener('click', async () => {
      const b = this.brano;
      const e = this.bozza && estremi(this.bozza);
      if (!b || !this.bozza || !e) return;
      b.melodia = this.bozza;
      b.melodiaBasso = e.basso;
      b.melodiaAlto = e.alto;
      await this.conserva(b);
      this.bozza = null;
      $('#c-mel-stato').textContent = 'Melodia salvata: ora la tonalità consigliata usa le sue note, e puoi cantarci sopra una seconda voce.';
      this.pannelloVoce();
    });
    $('#c-consigli').addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-consiglio]');
      const b = this.brano;
      if (!el || !b) return;
      b.trasporto = Number(el.dataset.consiglio);
      b.capo = Number(el.dataset.capoC);
      this.testo();
      this.pannelloVoce();
      this.salvaPresto();
    });

    // Setlist: stage note and key of the night
    $('#c-sc-lista').addEventListener('change', async (e) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      const s = this.scalettaAperta;
      if (!s) return;
      const id = el.dataset.nota ?? el.dataset.ton;
      if (!id) return;
      const v = { ...s.voci?.[id] };
      if (el.dataset.nota) v.nota = el.value.trim();
      else v.trasporto = el.value === '' ? null : Number(el.value);
      s.voci = { ...s.voci, [id]: v };
      await A.salvaScaletta(s);
      const aperto = el.closest('li')?.querySelector('details')?.open;
      const i = s.brani.indexOf(id);
      await this.scaletta(s.id);
      if (aperto) { const d = $('#c-sc-lista').children[i]?.querySelector('details'); if (d) d.open = true; }
    });
    $('#c-palco').addEventListener('click', () => void this.entraPalco());
    $('#c-palco-esci').addEventListener('click', () => this.esciPalco());
    $('#c-palco-band').addEventListener('click', () => this.dalVivo.cambiaSegui());
    // The stage bar can be one row or two (phones): the lyrics start right under it.
    new ResizeObserver(([e]) => {
      document.documentElement.style.setProperty('--palco-alto', `${Math.ceil(e.target.getBoundingClientRect().height)}px`);
    }).observe($('#c-palco-barra'));
    $('#c-palco-prec').addEventListener('click', () => this.vaiInScaletta(-1));
    $('#c-palco-succ').addEventListener('click', () => this.vaiInScaletta(1));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && this.inPalco && innerWidth > 0) this.esciPalco(); });
    $('#c-preferita').addEventListener('click', () => {
      const b = this.brano;
      if (!b) return;
      b.preferita = !b.preferita;
      $('#c-preferita').setAttribute('aria-pressed', String(b.preferita));
      $('#c-preferita').textContent = b.preferita ? 'Preferita' : 'Segna come preferita';
      void this.conserva(b, true);
    });
    $('#c-velocita').addEventListener('input', (e) => {
      const b = this.brano;
      if (!b) return;
      b.velocita = Number((e.target as HTMLInputElement).value);
      this.scorrimento.velocita = b.velocita;
      $('#c-velocita-v').textContent = `${b.velocita} px al secondo`;
      this.salvaPresto();
    });
    const numero = (sel: string, campo: 'bpm' | 'battute' | 'battiti', min: number, max: number) =>
      $(sel).addEventListener('change', (e) => {
        const b = this.brano;
        if (!b) return;
        const v = parseInt((e.target as HTMLInputElement).value, 10);
        if (campo === 'bpm') b.bpm = Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null;
        else b[campo] = Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : b[campo];
        this.salvaPresto();
      });
    numero('#c-bpm', 'bpm', 30, 250);
    numero('#c-battute', 'battute', 1, 16);
    numero('#c-battiti', 'battiti', 2, 12);
    $('#c-tap').addEventListener('click', () => {
      const bpm = this.tap.tocca(performance.now());
      if (bpm && this.brano) {
        this.brano.bpm = bpm;
        $<HTMLInputElement>('#c-bpm').value = String(bpm);
        this.salvaPresto();
      }
      $('#c-tap').textContent = bpm ? `Batti il tempo · ${bpm} BPM` : 'Batti il tempo · continua…';
    });
    $('#c-da-bpm').addEventListener('click', () => {
      const b = this.brano;
      const msg = $('#c-lettore-msg');
      if (!b?.bpm) { msg.textContent = 'Scrivi i BPM o batti il tempo, poi riprova.'; return; }
      const righe = [...$('#c-testo').querySelectorAll<HTMLElement>('.pl-r')];
      const altezza = righe.length ? righe.reduce((k, r) => k + r.offsetHeight, 0) / righe.length : this.dim * 2;
      b.velocita = Math.max(4, Math.min(120, Math.round(velocitaDaBpm(b.bpm, b.battute, b.battiti, altezza))));
      this.scorrimento.velocita = b.velocita;
      $<HTMLInputElement>('#c-velocita').value = String(b.velocita);
      $('#c-velocita-v').textContent = `${b.velocita} px al secondo`;
      msg.textContent = `Velocità impostata: una riga ogni ${b.battute} ${b.battute === 1 ? 'battuta' : 'battute'} a ${b.bpm} BPM.`;
      this.salvaPresto();
    });
    $<HTMLFormElement>('#c-in-scaletta').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $<HTMLSelectElement>('#c-scaletta-sel').value;
      const s = id ? await A.scaletta(id) : null;
      const b = this.brano;
      const msg = $('#c-lettore-msg');
      if (!s || !b) { msg.textContent = 'Crea prima una scaletta, dalla libreria.'; return; }
      if (s.brani.includes(b.id)) { msg.textContent = `È già in «${s.nome}».`; return; }
      s.brani.push(b.id);
      await A.salvaScaletta(s);
      msg.textContent = `Aggiunta a «${s.nome}».`;
    });
    $('#c-scarica').addEventListener('click', () => {
      const b = this.brano;
      if (b) A.scarica(`${A.nomeFile(b.titolo)}.cho`, b.chordpro, 'text/plain');
    });
    $('#c-stampa').addEventListener('click', () => print());

    // Pedal and keyboard: page forward and back while reading.
    document.addEventListener('keydown', (e) => {
      if ($('#c-lettore').hidden || $('#v-canzoni').hidden || $<HTMLDialogElement>('#c-dialogo').open) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'Escape' && this.inPalco) { this.esciPalco(); return; }
      // Outside the stage, Space on a focused button keeps its normal meaning.
      if (e.key === ' ' && !this.inPalco && t.closest('button, a, summary')) return;
      const avanti = ['PageDown', 'ArrowDown', 'ArrowRight', ' '].includes(e.key);
      const indietro = ['PageUp', 'ArrowUp', 'ArrowLeft'].includes(e.key);
      if (!avanti && !indietro) return;
      if (!this.inPalco && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) return; // normal scrolling
      e.preventDefault();
      pagina(avanti ? 1 : -1);
    }, true);
  }
}
