// The Songs section: library, setlists, editor, reader, stage mode.
// Routes: #canzoni, #canzoni/scalette, #canzoni/nuova, #canzoni/<id>, #canzoni/<id>?s=<setlist>,
// #canzoni/<id>/modifica, #canzoni/scaletta/<id>.
import type { Suonatore } from '../../../lib/plettro/audio/synth';
import { leggiCanzone, scriviChordPro, scriviTestoConAccordi, type Canzone } from '../../../lib/plettro/songs/canzone';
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

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const piano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STELLA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z" fill="var(--riempi, none)" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/></svg>';

const SOTTOVISTE = ['c-elenco', 'c-scaletta', 'c-editor', 'c-lettore'] as const;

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

  constructor(private suono: Suonatore) {}

  /* ---------- Routing ---------- */

  async disegna(percorso: string) {
    const n = ++this.richiesta;
    const [via, query] = percorso.split('?');
    const parti = via.split('/').filter(Boolean);
    const scalettaId = new URLSearchParams(query ?? '').get('s');
    // Moving between songs keeps scrolling state and the stage; any other page leaves them.
    const lettura = parti.length === 1 && parti[0] !== 'nuova' && parti[0] !== 'scalette';
    if (!lettura) this.lascia();
    let vista: (typeof SOTTOVISTE)[number] = 'c-elenco';
    if (parti[0] === 'nuova') { vista = 'c-editor'; await this.editor(null); }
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

  /** Called when leaving the reader: stop scrolling, leave the stage. */
  lascia() {
    this.scorrimento.ferma();
    this.aggiornaScorri();
    if (this.inPalco) this.esciPalco();
  }

  /* ---------- Library ---------- */

  private async elenco() {
    $('#c-memoria').hidden = !A.soloMemoria;
    const scheda = S.cschede === 'scalette' ? 'scalette' : 'brani';
    $('#c-schede').querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === scheda)));
    $('#c-pannello-brani').hidden = scheda !== 'brani';
    $('#c-pannello-scalette').hidden = scheda !== 'scalette';
    $<HTMLInputElement>('#c-preferite').checked = S.csolopref;
    await Promise.all([this.listaBrani(), this.listaScalette()]);
  }

  private async listaBrani() {
    const tutti = await A.elencoBrani();
    const q = piano($<HTMLInputElement>('#c-cerca').value.trim());
    const brani = tutti
      .filter((b) => !S.csolopref || b.preferita)
      .filter((b) => !q || piano(`${b.titolo} ${b.artista} ${b.chordpro.replace(/\[[^\]]*\]|\{[^}]*\}/g, '')}`).includes(q))
      .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
    $('#c-lista').innerHTML = brani.map((b) => {
      const c = A.canzoneDi(b);
      const t = tonalitaMostrate(c, b, S.nota);
      return `<li><a href="#canzoni/${b.id}"><b>${esc(b.titolo)}</b><span>${esc([b.artista, t ? `in ${t.suona}` : '', b.capo ? `capo ${b.capo}` : ''].filter(Boolean).join(' · '))}</span></a><button type="button" class="pl-stella" data-pref="${b.id}" aria-pressed="${b.preferita}" aria-label="Preferita: ${esc(b.titolo)}">${STELLA}</button></li>`;
    }).join('');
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
      return `<li><a href="#canzoni/${id}?s=${s.id}"><b>${esc(b.titolo)}</b><span>${esc(b.artista)}</span></a><span class="pl-mini"><button type="button" class="pl-chip" data-su="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Sposta su ${esc(b.titolo)}">Su</button><button type="button" class="pl-chip" data-giu="${i}" ${i === s.brani.length - 1 ? 'disabled' : ''} aria-label="Sposta giù ${esc(b.titolo)}">Giù</button><button type="button" class="pl-chip" data-togli="${i}" aria-label="Togli ${esc(b.titolo)}">Togli</button></span></li>`;
    }).join('');
    $('#c-sc-vuota').hidden = s.brani.length > 0;
    $<HTMLButtonElement>('#c-sc-palco').disabled = s.brani.length === 0;
    const opzioni = [...brani.values()].sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
    $('#c-sc-brano').innerHTML = opzioni.length
      ? opzioni.map((b) => `<option value="${b.id}">${esc(b.titolo)}${b.artista ? ` · ${esc(b.artista)}` : ''}</option>`).join('')
      : '<option value="">Nessuna canzone nella libreria</option>';
  }

  /* ---------- Editor ---------- */

  private async editor(b: A.Brano | null) {
    this.brano = b;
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

  private async salvaEditor() {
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
    location.hash = `canzoni/${b.id}`;
  }

  /* ---------- Reader ---------- */

  private async lettore(b: A.Brano, scalettaId: string | null) {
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
    this.scorrimento.velocita = b.velocita;
    const sc = await A.elencoScalette();
    $('#c-scaletta-sel').innerHTML = sc.length
      ? sc.map((s) => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')
      : '<option value="">Crea prima una scaletta</option>';
    this.barraPalco();
    this.testo();
    if (this.inPalco) { scrollTo({ top: 0 }); (document.activeElement as HTMLElement | null)?.blur(); }
  }

  /** Redraw the lyrics and everything that depends on transposition, capo, simplification. */
  private testo() {
    const b = this.brano!;
    const c = this.canzone!;
    const vista = { trasporto: b.trasporto, capo: b.capo, semplifica: b.semplifica };
    const { html, accordi } = rendiCanzone(c, trasformatore(c, vista), S.nota);
    this.accordiMostrati = accordi;
    const testo = $('#c-testo');
    testo.innerHTML = html || '<p class="pl-muto">Questa canzone non ha ancora un testo.</p>';
    testo.style.setProperty('--dim', `${S.dim}px`);
    $('#c-trasporto').textContent = b.trasporto > 0 ? `+${b.trasporto}` : String(b.trasporto);
    $('#c-capo').textContent = String(b.capo);
    $('#c-dim').textContent = String(S.dim);
    $('#c-semplifica').querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.s) === b.semplifica)));
    const t = tonalitaMostrate(c, vista, S.nota);
    $('#c-tonalita').textContent = !t ? '' : t.forme ? `Suona in ${t.suona} · capotasto al ${b.capo}° tasto, forme di ${t.forme}` : `Tonalità: ${t.suona}`;
    const proposte = proponiCapo(c, b.trasporto, S.nota);
    const ora = proposte.find((p) => p.capo === b.capo);
    const meglio = proposte[0];
    const consiglio = $('#c-capo-consiglio');
    if (meglio && ora && meglio.capo !== b.capo && meglio.barre < ora.barre) {
      consiglio.innerHTML = `Consiglio: <button type="button" class="pl-link" data-capo-a="${meglio.capo}">${meglio.capo ? `capotasto al ${meglio.capo}° tasto, forme di ${esc(meglio.forme)}` : `senza capotasto, forme di ${esc(meglio.forme)}`}</button> (${ora.barre - meglio.barre} barrè in meno).`;
    } else consiglio.textContent = '';
  }

  private salvaPresto() {
    clearTimeout(this.salvataggio);
    const b = this.brano;
    if (b) this.salvataggio = setTimeout(() => void A.salvaBrano(b), 400);
  }

  private aggiornaScorri() {
    const attivo = this.scorrimento.attivo;
    for (const id of ['#c-scorri', '#c-palco-scorri']) {
      const el = $(id);
      el.setAttribute('aria-pressed', String(attivo));
    }
    $('#c-scorri').lastElementChild!.textContent = attivo ? 'Ferma' : 'Scorri';
    $('#c-scorri').firstElementChild!.className = attivo ? 'pl-pausa' : 'pl-triangolo';
    $('#c-palco-scorri').textContent = attivo ? 'Ferma' : 'Scorri';
    if (attivo) void this.schermo.accendi();
    else if (!this.inPalco) void this.schermo.rilascia();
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

  /* ---------- Stage ---------- */

  private barraPalco() {
    const b = this.brano!;
    $('#c-palco-titolo').textContent = b.titolo;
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
    scrollTo({ top: 0 });
  }

  private esciPalco() {
    this.inPalco = false;
    document.documentElement.classList.remove('pl-palco');
    void schermoIntero(false);
    if (!this.scorrimento.attivo) void this.schermo.rilascia();
  }

  private vaiInScaletta(passo: 1 | -1) {
    const s = this.scalettaAttiva;
    if (!s || !this.brano) return;
    const id = s.brani[s.brani.indexOf(this.brano.id) + passo];
    if (!id) return;
    this.scorrimento.ferma();
    this.aggiornaScorri();
    location.hash = `canzoni/${id}?s=${s.id}`;
  }

  /* ---------- Events ---------- */

  collega() {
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
    $('#c-lista').addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pref]');
      if (!b) return;
      const br = await A.brano(b.dataset.pref!);
      if (!br) return;
      br.preferita = !br.preferita;
      await A.salvaBrano(br);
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
      if (!s || !id) return;
      s.brani.push(id);
      await A.salvaScaletta(s);
      await this.scaletta(s.id);
    });
    $('#c-sc-palco').addEventListener('click', async () => {
      const s = this.scalettaAperta;
      if (!s?.brani.length) return;
      await this.entraPalco();
      location.hash = `canzoni/${s.brani[0]}?s=${s.id}`;
    });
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
      if (el.dataset.tr) b.trasporto = Math.max(-11, Math.min(11, b.trasporto + Number(el.dataset.tr)));
      else if (el.dataset.capo) b.capo = Math.max(0, Math.min(11, b.capo + Number(el.dataset.capo)));
      else if (el.dataset.dim) { S.dim = Math.max(14, Math.min(40, S.dim + Number(el.dataset.dim))); salva(); }
      else if (el.dataset.s) b.semplifica = Number(el.dataset.s) as LivelloSemplifica;
      else return;
      this.testo();
      this.salvaPresto();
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

    const scorri = () => {
      if (this.scorrimento.attivo) this.scorrimento.ferma();
      else this.scorrimento.avvia();
      this.aggiornaScorri();
    };
    $('#c-scorri').addEventListener('click', scorri);
    $('#c-palco-scorri').addEventListener('click', scorri);
    $('#c-palco').addEventListener('click', () => void this.entraPalco());
    $('#c-palco-esci').addEventListener('click', () => this.esciPalco());
    $('#c-palco-prec').addEventListener('click', () => this.vaiInScaletta(-1));
    $('#c-palco-succ').addEventListener('click', () => this.vaiInScaletta(1));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && this.inPalco && innerWidth > 0) this.esciPalco(); });
    $('#c-preferita').addEventListener('click', () => {
      const b = this.brano;
      if (!b) return;
      b.preferita = !b.preferita;
      $('#c-preferita').setAttribute('aria-pressed', String(b.preferita));
      $('#c-preferita').textContent = b.preferita ? 'Preferita' : 'Segna come preferita';
      void A.salvaBrano(b);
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
      const altezza = righe.length ? righe.reduce((k, r) => k + r.offsetHeight, 0) / righe.length : S.dim * 2;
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
