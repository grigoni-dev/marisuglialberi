// The Voice section: range, pitch exercises, warm-up, harmony exercises, record and compare.
// Routes: #voce (range), #voce/intonazione, #voce/armonia[?brano=<id>].
import type { Suonatore } from '../../../lib/plettro/audio/synth';
import { armonizza, inEstensione, type NotaMelodia, type TipoVoce } from '../../../lib/plettro/theory/harmony';
import { mod, nomeMidi, nomeNota, ottava, radice } from '../../../lib/plettro/theory/notes';
import { NotaStabile, type Estensione } from '../../../lib/plettro/voce/estensione';
import { durataProgramma, noteDaRipetere, noteSchema, NotaTenuta, percentuale, PROGRAMMI_BASE, punteggioNote, radiciSerie, schema, SCHEMI, type Campione, type IdSchema, type Programma } from '../../../lib/plettro/voce/esercizi';
import { accordiFrase, FRASI, frase, leggiMelodia } from '../../../lib/plettro/voce/frasi';
import { gradoDiatonico } from '../../../lib/plettro/theory/harmony';
import { leggiTonalita } from '../../../lib/plettro/songs/simboli';
import { tonalitaDi } from '../../../lib/plettro/songs/trasporto';
import * as A from '../canzoni/archivio';
import { S, salva } from '../stato';
import { Ascolto, MESSAGGIO_MICROFONO } from './ascolto';
import { Rullo, type BarraRullo } from './rullo';
import { Gradini } from './gradini';
import { AIUTO_S, conGiroATempo, giri, giudizioOscillazione, guidato, GUIDATI, preseATempo, SALTA_S, Tenuta, TENUTA_ATTESA, TENUTA_PASSO, tempi, type Giro, type IdGuidato } from '../../../lib/plettro/voce/guidato';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
/** "7,4 s" */
const secondi = (s: number) => `${s.toFixed(1).replace('.', ',')} s`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Note name with octave: Do3, La4. */
export const conOttava = (m: number) => `${nomeMidi(m, S.nota)}${ottava(m)}`;

/** A default range when none is measured yet: an octave and a half around the middle. */
const PROVVISORIA: Estensione = { comodoBasso: 52, comodoAlto: 69, estremoBasso: null, estremoAlto: null, data: 0 };
export const estensioneAttuale = () => S.estensione ?? PROVVISORIA;

const SOTTO = ['estensione', 'intonazione', 'armonia'] as const;
type Sotto = (typeof SOTTO)[number];

const PASSI_MISURA = [
  { campo: 'comodoBasso', titolo: 'La nota più grave, comoda', testo: 'Canta una «a» sulla nota più bassa che ti viene facile, senza forzare. Tienila ferma per un secondo.', facoltativo: false },
  { campo: 'comodoAlto', titolo: 'La nota più acuta, comoda', testo: 'Ora la più alta che canti senza sforzo, con la voce piena. Tienila ferma per un secondo.', facoltativo: false },
  { campo: 'estremoBasso', titolo: 'La più grave in assoluto (facoltativa)', testo: 'La nota più bassa che riesci a emettere, anche se non è bella. Puoi saltare questo passo.', facoltativo: true },
  { campo: 'estremoAlto', titolo: 'La più acuta in assoluto (facoltativa)', testo: 'La più alta che raggiungi, anche in falsetto. Puoi saltare questo passo.', facoltativo: true },
] as const;

const NOMI_TIPO: Record<TipoVoce, string> = { intelligente: 'Seconda voce', 'terza-sopra': 'Terza sopra', 'terza-sotto': 'Terza sotto', 'sesta-sotto': 'Sesta sotto' };
const GRADI_BORDONE = [['R', 'la fondamentale', 0], ['3', 'la terza', -1], ['5', 'la quinta', 7]] as const;

export class VistaVoce {
  private ascolto: Ascolto;
  private corsa = 0;
  private raf = 0;
  private spegniBordone: (() => void) | null = null;
  private registratore: MediaRecorder | null = null;
  /** Your take: the audio, and the melody with its timing (seconds from the start of the recording). */
  private registrazione: { url: string; note: NotaMelodia[]; battito: number; anticipo: number } | null = null;
  private branoMelodia: { titolo: string; melodia: NotaMelodia[]; tonica: number; minore: boolean; bpm: number } | null = null;
  private rulli: Record<string, Rullo> = {};
  private tipoTerze: TipoVoce = 'terza-sopra';
  private grad: Gradini | null = null;
  /** Bumped by «Salta l'esercizio»: the running exercise ends at its next check. */
  private salto = 0;
  /** Exercise to point at when arriving from a lesson. */
  private daLezione: string | null = null;

  constructor(private suono: Suonatore) {
    this.ascolto = new Ascolto(suono);
  }

  /* ---------- Routing ---------- */

  async disegna(percorso: string) {
    const [via, query] = percorso.split('?');
    const sotto: Sotto = (SOTTO as readonly string[]).includes(via) ? (via as Sotto) : 'estensione';
    for (const s of SOTTO) $(`#vp-${s}`).hidden = s !== sotto;
    $('#v-sotto').querySelectorAll<HTMLAnchorElement>('a').forEach((a) => {
      if (a.dataset.s === sotto) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    this.ferma();
    $('#v-msg').hidden = true;
    if (sotto === 'estensione') this.estensione();
    if (sotto === 'intonazione') this.intonazione();
    if (sotto === 'armonia') {
      const id = new URLSearchParams(query ?? '').get('brano');
      this.branoMelodia = null;
      if (id) {
        const b = await A.brano(id);
        if (b?.melodia?.length) {
          const t = tonalitaDi(A.canzoneDi(b)) ?? leggiTonalita('C')!;
          this.branoMelodia = { titolo: b.titolo, melodia: b.melodia, tonica: t.pc, minore: t.minore, bpm: b.bpm ?? 90 };
        }
      }
      this.armonia();
    }
  }

  /** Called by a lesson before opening #voce/armonia. */
  prepara(esercizio: 'bordone' | 'terze' | 'frase', idFrase?: string, tipo?: string) {
    if (esercizio === 'terze' && tipo) this.tipoTerze = tipo as TipoVoce;
    if (esercizio === 'frase') {
      if (idFrase) S.vfrase = idFrase;
      if (tipo) S.vtipo = tipo;
      salva();
    }
    this.daLezione = { bordone: 'h-v-bor', terze: 'h-v-ter', frase: 'h-v-fr' }[esercizio];
  }

  /** Leaving the section: stop sounds and close the microphone. */
  lascia() {
    this.ferma();
    this.ascolto.chiudi();
  }

  /** Stop the running exercise (sounds, listening, timers). */
  private ferma() {
    this.corsa++;
    cancelAnimationFrame(this.raf);
    this.suono.zittisci();
    this.ascolto.pausa();
    this.spegniBordone?.();
    this.spegniBordone = null;
    if (this.registratore?.state === 'recording') this.registratore.stop();
    document.querySelectorAll<HTMLElement>('#v-voce [data-ferma]').forEach((b) => { b.hidden = true; });
    this.grad?.ferma();
    $('#v-risc').hidden = true;
    document.querySelectorAll<HTMLElement>('#v-voce [data-avvia]').forEach((b) => { b.hidden = false; });
  }

  private rullo(id: string) {
    this.rulli[id] ??= new Rullo($<HTMLCanvasElement>(`#${id}`));
    return this.rulli[id];
  }

  private async microfono(): Promise<boolean> {
    const ok = await this.ascolto.apri();
    const msg = $('#v-msg');
    msg.hidden = ok;
    if (!ok) msg.innerHTML = MESSAGGIO_MICROFONO;
    return ok;
  }

  /** Mark an exercise as running: its start button hides, its stop button shows. */
  private inCorso(gruppo: string) {
    document.querySelectorAll<HTMLElement>(`[data-avvia="${gruppo}"]`).forEach((b) => { b.hidden = true; });
    document.querySelectorAll<HTMLElement>(`[data-ferma="${gruppo}"]`).forEach((b) => { b.hidden = false; });
  }

  private aspetta(secondi: number, id: number) {
    return new Promise<boolean>((ok) => setTimeout(() => ok(id === this.corsa), secondi * 1000));
  }

  /** Redraw a roll every frame until the exercise ends. */
  private anima(r: Rullo, id: number) {
    const passo = () => {
      if (id !== this.corsa) return;
      r.disegna(this.suono.ora);
      this.raf = requestAnimationFrame(passo);
    };
    this.raf = requestAnimationFrame(passo);
  }

  /* ---------- Range ---------- */

  private estensione() {
    const e = S.estensione;
    $('#v-est-riassunto').innerHTML = e
      ? `Comoda: <b>${conOttava(e.comodoBasso)}–${conOttava(e.comodoAlto)}</b> (${e.comodoAlto - e.comodoBasso} semitoni)${e.estremoBasso !== null || e.estremoAlto !== null ? ` · estrema: ${conOttava(e.estremoBasso ?? e.comodoBasso)}–${conOttava(e.estremoAlto ?? e.comodoAlto)}` : ''}.`
      : 'Non l\'hai ancora misurata. Ci vuole un minuto: servono il microfono e un posto tranquillo.';
    this.barraEstensione();
    $('#v-est-passo').hidden = true;
    $('#v-est-misura').hidden = false;
    $('#v-est-storico').innerHTML = S.storico.length
      ? S.storico.map((x) => `<li>${new Date(x.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}: ${conOttava(x.comodoBasso)}–${conOttava(x.comodoAlto)}${x.estremoBasso !== null || x.estremoAlto !== null ? ` (estrema ${conOttava(x.estremoBasso ?? x.comodoBasso)}–${conOttava(x.estremoAlto ?? x.comodoAlto)})` : ''}</li>`).join('')
      : '<li class="pl-muto">Nessuna misura salvata.</li>';
    // Manual entry, from Do2 to Do6.
    const opz = (v: number | null, vuota: boolean) => (vuota ? '<option value="">—</option>' : '') + Array.from({ length: 49 }, (_, i) => 36 + i).map((m) => `<option value="${m}"${m === v ? ' selected' : ''}>${conOttava(m)}</option>`).join('');
    const x = estensioneAttuale();
    $('#v-man-cb').innerHTML = opz(x.comodoBasso, false);
    $('#v-man-ca').innerHTML = opz(x.comodoAlto, false);
    $('#v-man-eb').innerHTML = opz(x.estremoBasso, true);
    $('#v-man-ea').innerHTML = opz(x.estremoAlto, true);
  }

  private barraEstensione() {
    const e = S.estensione;
    const el = $('#v-est-barra');
    el.hidden = !e;
    if (!e) return;
    const da = 36;
    const a = 84;
    const pos = (m: number) => `${((m - da) / (a - da)) * 100}%`;
    const larg = (x: number, y: number) => `${((y - x) / (a - da)) * 100}%`;
    let tacche = '';
    for (let m = da; m <= a; m += 12) tacche += `<span class="pl-tacca" style="left:${pos(m)}">${conOttava(m)}</span>`;
    el.innerHTML = `${tacche}<i class="pl-est-estrema" style="left:${pos(e.estremoBasso ?? e.comodoBasso)};width:${larg(e.estremoBasso ?? e.comodoBasso, e.estremoAlto ?? e.comodoAlto)}"></i><i class="pl-est-comoda" style="left:${pos(e.comodoBasso)};width:${larg(e.comodoBasso, e.comodoAlto)}"></i>`;
  }

  private salvaEstensione(e: Estensione) {
    S.estensione = e;
    S.storico = [e, ...S.storico].slice(0, 20);
    salva();
  }

  private async misura() {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    const valori: Record<string, number | null> = { comodoBasso: null, comodoAlto: null, estremoBasso: null, estremoAlto: null };
    $('#v-est-passo').hidden = false;
    $('#v-est-misura').hidden = true;
    let i = 0;
    const stabile = new NotaStabile(1000, 30);
    const mostra = () => {
      const p = PASSI_MISURA[i];
      $('#v-est-titolo').textContent = `${i + 1} di 4 · ${p.titolo}`;
      $('#v-est-istruzioni').textContent = p.testo;
      $('#v-est-salta').hidden = !p.facoltativo;
      $('#v-est-nota').textContent = '–';
      $<HTMLElement>('#v-est-prog i').style.width = '0%';
      stabile.azzera();
    };
    const avanti = () => {
      i++;
      if (i < PASSI_MISURA.length) { mostra(); return; }
      this.ascolto.pausa();
      const cb = valori.comodoBasso!;
      const ca = valori.comodoAlto!;
      this.salvaEstensione({
        comodoBasso: cb,
        comodoAlto: ca,
        estremoBasso: valori.estremoBasso === null ? null : Math.min(cb, valori.estremoBasso),
        estremoAlto: valori.estremoAlto === null ? null : Math.max(ca, valori.estremoAlto),
        data: Date.now(),
      });
      this.estensione();
      $('#v-est-esito').textContent = 'Estensione salvata. Ora le canzoni possono suggerirti la tonalità.';
    };
    this.salta = () => { if (id === this.corsa) avanti(); };
    mostra();
    $('#v-est-esito').textContent = '';
    this.ascolto.ascolta((ora, midi) => {
      if (id !== this.corsa) return;
      const r = stabile.aggiungi(ora * 1000, midi);
      $('#v-est-nota').textContent = midi === null ? '–' : conOttava(Math.round(midi));
      $<HTMLElement>('#v-est-prog i').style.width = `${Math.round(r.progresso * 100)}%`;
      if (r.midi === null) return;
      const n = Math.round(r.midi);
      const campo = PASSI_MISURA[i].campo;
      if (campo === 'comodoAlto' && n <= (valori.comodoBasso ?? 0) + 2) {
        $('#v-est-istruzioni').textContent = `Questa nota (${conOttava(n)}) non è più alta della grave: prova una nota più acuta.`;
        stabile.azzera();
        return;
      }
      valori[campo] = n;
      stabile.azzera();
      avanti();
    });
  }

  private salta: () => void = () => undefined;

  /* ---------- Pitch: repeat the note, patterns, warm-up ---------- */

  private intonazione() {
    $('#v-schemi').innerHTML = SCHEMI.map((s) => `<button type="button" class="pl-chip" data-s="${s.id}" aria-pressed="${s.id === S.vschema}">${s.nome}</button>`).join('');
    $('#v-schema-testo').textContent = schema(S.vschema).descrizione;
    $<HTMLInputElement>('#v-bpm').value = String(S.vbpm);
    $('#v-bpm-v').textContent = String(S.vbpm);
    $('#v-int-nota').textContent = S.estensione ? '' : 'Non hai ancora misurato l\'estensione: uso una via di mezzo (Mi3–La4). Misurala dalla scheda Estensione per esercizi su misura.';
    this.listaProgrammi();
    this.storicoRiscaldamenti();
    $('#v-risc-singoli').innerHTML = GUIDATI.filter((g) => g.id !== 'ripeti').map((g) => `<button type="button" class="pl-chip" data-singolo="${g.id}" data-avvia="programma">${esc(g.nome)}</button>`).join('');
    this.rullo('v-rullo-int').imposta([]);
    this.rullo('v-rullo-int').disegna(0);
  }

  private listaProgrammi() {
    const tutti = [...PROGRAMMI_BASE, ...S.programmi];
    $('#v-prog-lista').innerHTML = tutti.map((p) => {
      const mio = !PROGRAMMI_BASE.includes(p);
      return `<li><span class="pl-prog-testo"><b>${esc(p.nome)}</b><span>${p.passi.map((x) => guidato(x.esercizio).nome).join(' · ')} · ${durataProgramma(p)} min</span></span><span class="pl-mini"><button type="button" class="pl-chip" data-prog="${p.id}">Inizia</button>${mio ? `<button type="button" class="pl-chip" data-elimina-prog="${p.id}" aria-label="Elimina ${esc(p.nome)}">Elimina</button>` : ''}</span></li>`;
    }).join('');
  }

  /** "Repeat the note": n notes, one at a time. Resolves with successes, or null if stopped. */
  private async ripeti(n: number, id: number, finoA = Infinity): Promise<{ riuscite: number; scarti: number[] } | null> {
    const note = noteDaRipetere(estensioneAttuale(), n);
    let riuscite = 0;
    const scarti: number[] = [];
    $('#v-rip-stato').hidden = false;
    for (let k = 0; k < note.length && Date.now() < finoA; k++) {
      const attesa = note[k];
      $('#v-rip-nota').textContent = conOttava(attesa);
      $('#v-rip-conta').textContent = `Nota ${k + 1} di ${note.length}`;
      $('#v-rip-suggerimento').textContent = 'Ascolta…';
      this.ascolto.pausa();
      this.suono.nota(attesa, this.suono.ora + 0.05, 1.2, 0.32);
      if (!(await this.aspetta(1.4, id))) return null;
      $('#v-rip-suggerimento').textContent = 'Ora cantala e tienila ferma.';
      const t = new NotaTenuta(attesa, 1000, 15, true);
      const esito = await new Promise<boolean | null>((ok) => {
        const scade = setTimeout(() => ok(false), 9000);
        this.ascolto.ascolta((ora, midi) => {
          if (id !== this.corsa) { clearTimeout(scade); ok(null); return; }
          const r = t.aggiungi(ora * 1000, midi);
          this.lancetta(r.cent);
          $<HTMLElement>('#v-rip-prog i').style.width = `${Math.round(r.progresso * 100)}%`;
          if (t.riuscita) { clearTimeout(scade); ok(true); }
        });
      });
      if (esito === null || id !== this.corsa) return null;
      if (t.media !== null) scarti.push(t.media);
      if (esito) riuscite++;
      $('#v-rip-suggerimento').textContent = esito ? 'Presa!' : 'Non ancora: passiamo alla prossima.';
      if (!(await this.aspetta(0.8, id))) return null;
    }
    this.ascolto.pausa();
    return { riuscite, scarti };
  }

  private lancetta(cent: number | null) {
    const el = $('#v-rip-lancetta');
    el.hidden = cent === null;
    if (cent === null) { $('#v-rip-cent').textContent = '–'; return; }
    const c = Math.max(-50, Math.min(50, cent));
    el.style.left = `${50 + c}%`;
    $('#v-rip-cent').textContent = `${cent > 0 ? '+' : ''}${Math.round(cent)} cent`;
    el.classList.toggle('ok', Math.abs(cent) <= 15);
  }

  private async avviaRipeti() {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('ripeti');
    $('#v-rip-esito').textContent = '';
    const r = await this.ripeti(8, id);
    if (!r || id !== this.corsa) return;
    const media = r.scarti.length ? Math.round(r.scarti.reduce((a, b) => a + b, 0) / r.scarti.length) : null;
    $('#v-rip-esito').textContent = `Riuscite ${r.riuscite} su 8${media !== null ? ` · scarto medio ${media} cent` : ''}.`;
    this.ferma();
  }

  /**
   * One pattern repetition: the app plays it, then you sing it back on the same beat.
   * Returns the score 0–100 (null for sirens, which have no notes to score) or undefined if stopped.
   */
  private async ripetizione(id: string, s: ReturnType<typeof schema>, radice: number, corsa: number): Promise<number | null | undefined> {
    const r = this.rullo(id);
    const battito = 60 / S.vbpm;
    const note = noteSchema(s, radice);
    const fine = Math.max(...note.map((n) => n.inizio + n.durata));
    const t0 = this.suono.ora + 0.3;
    const t1 = t0 + (fine + 1) * battito;
    const barre: BarraRullo[] = [];
    const attese: { midi: number; da: number; a: number }[] = [];
    note.forEach((n, i) => {
      const da = t0 + n.inizio * battito;
      if (s.scivolato && i < note.length - 1) this.suono.scivolata(n.midi, note[i + 1].midi, da, n.durata * battito);
      else if (!s.scivolato) this.suono.nota(n.midi, da, n.durata * battito * 0.92, 0.3);
      barre.push({ midi: n.midi, da, a: da + n.durata * battito, tipo: 'guida' });
      const da2 = t1 + n.inizio * battito;
      barre.push({ midi: n.midi, da: da2, a: da2 + n.durata * battito, tipo: 'canta' });
      attese.push({ midi: n.midi, da: da2, a: da2 + n.durata * battito });
    });
    // A click on the beat before your turn.
    this.suono.clic(t1 - battito, 'conto');
    r.imposta(barre);
    const traccia: Campione[] = [];
    this.ascolto.ascolta((ora, midi) => {
      r.aggiungi(ora, midi);
      if (ora >= t1) traccia.push({ t: ora, midi });
    });
    this.anima(r, corsa);
    if (!(await this.aspetta(t1 + fine * battito - this.suono.ora + 0.3, corsa))) return undefined;
    if (s.scivolato) return null;
    return percentuale(punteggioNote(attese, traccia, 50, true));
  }

  /** Patterns going up a semitone each time; stops at the top of the range or at `finoA`. */
  private async serie(idSchema: IdSchema, corsa: number, finoA = Infinity): Promise<boolean> {
    const s = schema(idSchema);
    const radici = radiciSerie(s, estensioneAttuale());
    const esiti: string[] = [];
    for (let k = 0; k < radici.length || finoA < Infinity; k++) {
      if (Date.now() >= finoA) break;
      const rad = radici[k % radici.length];
      $('#v-sch-stato').textContent = `${s.nome} da ${conOttava(rad)}: ascolta, poi ripeti.`;
      const p = await this.ripetizione('v-rullo-int', s, rad, corsa);
      if (p === undefined) return false;
      esiti.push(p === null ? `${conOttava(rad)}: fatto` : `${conOttava(rad)}: ${p}%`);
      $('#v-sch-esito').textContent = esiti.slice(-6).join(' · ');
      if (finoA === Infinity && k === radici.length - 1) break;
    }
    return true;
  }

  private async avviaSchema() {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('schema');
    $('#v-sch-esito').textContent = '';
    const ok = await this.serie(S.vschema as IdSchema, id);
    if (ok && id === this.corsa) { $('#v-sch-stato').textContent = 'Serie finita.'; this.ferma(); }
  }

  /* ---------- Guided warm-up ---------- */

  private gradini() {
    this.grad ??= new Gradini($<HTMLCanvasElement>('#v-gradini'));
    return this.grad;
  }

  /** Status line for screen readers and for the eyes: only when it changes. */
  private dici(testo: string) {
    const el = $('#v-risc-stato');
    if (el.textContent !== testo) el.textContent = testo;
  }

  /**
   * Run a programme: every exercise once waiting for each note, then in time, over and over
   * while its minutes last. `unGiro`: a single exercise, one round of each kind.
   */
  private async avviaProgramma(p: Programma, unGiro = false) {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('programma');
    $('#v-risc').hidden = false;
    $('#v-prog-stato').textContent = '';
    $('#v-risc').scrollIntoView({ block: 'start', behavior: 'smooth' });
    const gr = this.gradini();
    gr.avvia();
    let prese = 0;
    let totali = 0;
    let tenuta: number | null = null;
    for (let k = 0; k < p.passi.length; k++) {
      const passo = p.passi[k];
      const es = guidato(passo.esercizio);
      const salto = this.salto;
      $('#v-risc-passo').textContent = unGiro ? es.nome : `${p.nome} · ${k + 1} di ${p.passi.length}: ${es.nome}`;
      $('#v-risc-consiglio').textContent = es.consiglio;
      const lista = giri(passo.esercizio, estensioneAttuale(), conOttava);
      const finoA = Date.now() + passo.minuti * 60000;
      for (let j = 0; j === 0 || (!unGiro && Date.now() < finoA); j++) {
        const giro = lista[j % lista.length];
        $('#v-risc-titolo').textContent = giro.titolo;
        if (passo.esercizio === 'tenuta') {
          const r = await this.giroTenuta(giro, id);
          if (r === undefined) return gr.ferma();
          if (r !== null) tenuta = Math.max(tenuta ?? 0, r);
        } else {
          const r = await this.giroAttesa(giro, id);
          if (r === undefined) return gr.ferma();
          prese += r.prese;
          totali += r.totali;
          if (conGiroATempo(passo.esercizio) && this.salto === salto) {
            const t = await this.giroATempo(giro, id);
            if (t === undefined) return gr.ferma();
            prese += t.prese;
            totali += t.totali;
          }
        }
        if (this.salto !== salto) break;
      }
    }
    if (id !== this.corsa) return;
    gr.ferma();
    $('#v-risc').hidden = true;
    const record = tenuta !== null && tenuta > S.vrecord;
    if (tenuta !== null) S.vrecord = Math.max(S.vrecord, tenuta);
    S.vrisc = [...S.vrisc, { data: Date.now(), nome: unGiro ? p.passi.map((x) => guidato(x.esercizio).nome).join(', ') : p.nome, prese, totali, tenuta }].slice(-20);
    salva();
    const parti = [`${unGiro ? 'Fatto' : `${p.nome}: finito. La voce è pronta`}.`];
    if (totali) parti.push(`Note prese: ${prese} su ${totali}.`);
    if (tenuta !== null) parti.push(`Nota più lunga: ${secondi(tenuta)}${record ? ': nuovo record!' : '.'}`);
    $('#v-prog-stato').textContent = parti.join(' ');
    this.storicoRiscaldamenti();
    this.ferma();
  }

  /**
   * Wait round: one step at a time, the app plays it (unless you have to find it), then waits
   * until you hold it in tune. Help after a while, then it moves on.
   * Returns the steps taken (siren steps don't count) or undefined if stopped.
   */
  private async giroAttesa(giro: Giro, id: number): Promise<{ prese: number; totali: number } | undefined> {
    const gr = this.gradini();
    const salto = this.salto;
    $('#v-risc-giro').textContent = 'Giro 1 · ti aspetto';
    gr.imposta(giro.blocchi, 'attesa', { nomi: conOttava });
    if (giro.scivola) {
      this.ascolto.pausa();
      gr.voce(null);
      this.dici('Ascolta la sirena…');
      let t = this.suono.ora + 0.1;
      for (let v = 0; v < giro.scivola.length - 1; v++) {
        this.suono.scivolata(giro.scivola[v], giro.scivola[v + 1], t, 1.6);
        t += 1.6;
      }
      if (!(await this.aspetta(t - this.suono.ora + 0.2, id))) return undefined;
    }
    let prese = 0;
    let totali = 0;
    let passiPresi = 0;
    for (let i = 0; i < giro.blocchi.length; i++) {
      if (this.salto !== salto) break;
      const b = giro.blocchi[i];
      gr.attiva(i);
      if (b.suona) {
        this.ascolto.pausa();
        gr.voce(null);
        this.dici(`Ascolta: ${conOttava(b.midi)}`);
        this.suono.nota(b.midi, this.suono.ora + 0.05, 0.7, 0.3);
        if (!(await this.aspetta(0.85, id))) return undefined;
      }
      this.dici(b.passo ? 'Segui la sirena con la voce' : b.suona ? `Canta ${conOttava(b.midi)}` : `Trova ${conOttava(b.midi)}`);
      const tol = b.passo ? TENUTA_PASSO : TENUTA_ATTESA;
      const t = new NotaTenuta(b.midi, tol.ms, tol.tolleranza, true);
      const inizio = this.suono.ora;
      const scade = b.passo ? 10 : SALTA_S;
      let aiuto = false;
      let sordoFino = 0;
      const esito = await new Promise<boolean | null>((ok) => {
        this.ascolto.ascolta((ora, midi) => {
          if (id !== this.corsa || this.salto !== salto) { ok(null); return; }
          if (ora < sordoFino) return;
          const r = t.aggiungi(ora * 1000, midi);
          gr.voce(midi);
          gr.progresso(r.progresso);
          if (t.riuscita) { ok(true); return; }
          if (!b.passo && !aiuto && ora - inizio > AIUTO_S) {
            // Still not there: play it again, and don't listen to ourselves meanwhile.
            aiuto = true;
            sordoFino = ora + 0.9;
            gr.voce(null);
            this.dici(`Ascolta di nuovo: ${conOttava(b.midi)}`);
            this.suono.nota(b.midi, this.suono.ora + 0.02, 0.7, 0.3);
          }
          if (ora - inizio > scade) ok(false);
        });
      });
      if (id !== this.corsa) return undefined;
      if (esito === null) break;
      gr.segna(i, esito);
      if (b.passo && esito) passiPresi++;
      if (!b.passo) {
        totali++;
        if (esito) prese++;
        this.dici(esito ? 'Presa!' : 'Non ancora: andiamo avanti.');
      }
    }
    this.ascolto.pausa();
    gr.voce(null);
    // Sirens are not notes: they don't count in "notes taken".
    if (giro.scivola) this.dici(passiPresi >= giro.blocchi.length * 0.6 ? 'Sirena fatta!' : 'Sirena: la prossima volta segui la curva fino in cima.');
    return (await this.aspetta(0.6, id)) ? { prese, totali } : undefined;
  }

  /** Timed round: the app plays (the first note, for intervals), a click, then the steps scroll to Giova on the beat. */
  private async giroATempo(giro: Giro, id: number): Promise<{ prese: number; totali: number } | undefined> {
    const gr = this.gradini();
    const salto = this.salto;
    const battito = 60 / S.vbpm;
    $('#v-risc-giro').textContent = 'Giro 2 · a tempo';
    this.dici('Ascolta, poi canta quando i gradini arrivano a Giova.');
    this.ascolto.pausa();
    const t0 = this.suono.ora + 0.3;
    const ascolta = tempi(giro.blocchi, t0, battito);
    if (giro.scivola) {
      const dur = (ascolta[ascolta.length - 1].a - t0) / (giro.scivola.length - 1);
      giro.scivola.slice(0, -1).forEach((m, v) => this.suono.scivolata(m, giro.scivola![v + 1], t0 + v * dur, dur));
    } else {
      giro.blocchi.forEach((b, i) => { if (b.suona) this.suono.nota(b.midi, ascolta[i].da, (ascolta[i].a - ascolta[i].da) * 0.9, 0.3); });
    }
    const fineAscolto = giro.blocchi.some((b) => !b.suona) && !giro.scivola ? ascolta.find((_, i) => !giro.blocchi[i].suona)!.da : ascolta[ascolta.length - 1].a;
    const t1 = fineAscolto + 2 * battito;
    this.suono.clic(t1 - 2 * battito, 'conto');
    this.suono.clic(t1 - battito, 'conto');
    const attese = tempi(giro.blocchi, t1, battito);
    gr.imposta(giro.blocchi, 'tempo', { nomi: conOttava, tempi: attese, ora: () => this.suono.ora });
    const traccia: Campione[] = [];
    const segnati = new Set<number>();
    const segna = (ora: number) => {
      attese.forEach((n, i) => {
        if (segnati.has(i) || ora < n.a) return;
        segnati.add(i);
        gr.segna(i, preseATempo([n], traccia, giro.blocchi[i].passo)[0]);
      });
    };
    this.ascolto.ascolta((ora, midi) => {
      if (id !== this.corsa) return;
      if (ora < t1 - 0.2) return;
      gr.voce(midi);
      traccia.push({ t: ora, midi });
      segna(ora);
    });
    const fine = attese[attese.length - 1].a;
    // Wait in small slices so "skip" answers quickly.
    while (this.suono.ora < fine + 0.2) {
      if (!(await this.aspetta(0.2, id))) return undefined;
      if (this.salto !== salto) break;
    }
    this.ascolto.pausa();
    gr.voce(null);
    segna(Infinity);
    const esiti = preseATempo(attese, traccia, false);
    if (giro.scivola) {
      const passi = preseATempo(attese, traccia, true);
      this.dici(passi.filter(Boolean).length >= passi.length * 0.6 ? 'Sirena a tempo: fatta!' : 'Sirena a tempo: quasi.');
      return (await this.aspetta(0.8, id)) ? { prese: 0, totali: 0 } : undefined;
    }
    this.dici(`A tempo: ${esiti.filter(Boolean).length} su ${esiti.length}.`);
    return (await this.aspetta(0.8, id)) ? { prese: esiti.filter(Boolean).length, totali: esiti.length } : undefined;
  }

  /** Held note: the app plays it, you hold it as long and as steady as you can. Seconds held, null if never started. */
  private async giroTenuta(giro: Giro, id: number): Promise<number | null | undefined> {
    const gr = this.gradini();
    const salto = this.salto;
    const b = giro.blocchi[0];
    $('#v-risc-giro').textContent = 'Nota tenuta';
    gr.imposta(giro.blocchi, 'tenuta', { nomi: conOttava, record: S.vrecord });
    this.ascolto.pausa();
    gr.voce(null);
    this.dici(`Ascolta: ${conOttava(b.midi)}. Poi prendi fiato.`);
    this.suono.nota(b.midi, this.suono.ora + 0.05, 1.2, 0.3);
    if (!(await this.aspetta(1.5, id))) return undefined;
    this.dici(`Tieni ${conOttava(b.midi)} più che puoi.`);
    const t = new Tenuta(b.midi);
    const inizio = this.suono.ora;
    const esito = await new Promise<boolean | null>((ok) => {
      this.ascolto.ascolta((ora, midi) => {
        if (id !== this.corsa || this.salto !== salto) { ok(null); return; }
        t.aggiungi(ora, midi);
        gr.voce(midi);
        gr.tenuta(t.secondi, t.iniziata && !t.finita);
        if (t.finita || t.secondi > 45) ok(true);
        else if (!t.iniziata && ora - inizio > SALTA_S) ok(false);
      });
    });
    this.ascolto.pausa();
    gr.voce(null);
    if (id !== this.corsa) return undefined;
    if (!esito || !t.iniziata) {
      if (esito === false) this.dici('Non ti ho sentito: riproviamo con la prossima.');
      return (await this.aspetta(0.8, id)) ? null : undefined;
    }
    const g = giudizioOscillazione(t.oscillazione);
    this.dici(`${secondi(t.secondi)}${g ? `, ${g}` : ''}.${t.secondi > S.vrecord ? ' Record!' : ''}`);
    gr.segna(0, t.secondi >= 3);
    return (await this.aspetta(2, id)) ? t.secondi : undefined;
  }

  private storicoRiscaldamenti() {
    const el = $('#v-risc-storico');
    const ultimi = [...S.vrisc].reverse().slice(0, 5);
    $('#v-risc-storico-c').hidden = !ultimi.length;
    el.innerHTML = ultimi.map((e) => {
      const data = new Date(e.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
      const cosa = [e.totali ? `${e.prese} su ${e.totali} note` : '', e.tenuta !== null ? `nota tenuta ${secondi(e.tenuta)}` : ''].filter(Boolean).join(' · ');
      return `<li>${esc(data)}: ${esc(e.nome)}${cosa ? ` · ${cosa}` : ''}</li>`;
    }).join('');
    $('#v-risc-record').textContent = S.vrecord ? `Il tuo record di nota tenuta: ${secondi(S.vrecord)}.` : '';
  }

  /* ---------- Harmony ---------- */

  private armonia() {
    const opzioni = FRASI.map((f) => `<option value="${f.id}"${f.id === S.vfrase ? ' selected' : ''}>${esc(f.nome)} (${esc(f.giro)})</option>`);
    if (this.branoMelodia) opzioni.unshift(`<option value="brano" selected>La tua melodia: ${esc(this.branoMelodia.titolo)}</option>`);
    $('#v-frase').innerHTML = opzioni.join('');
    $('#v-voce-tipo').querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === S.vtipo)));
    $('#v-ter-tipo').querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === this.tipoTerze)));
    $<HTMLInputElement>('#v-vol-mel').value = String(Math.round(S.vvol.melodia * 100));
    $<HTMLInputElement>('#v-vol-acc').value = String(Math.round(S.vvol.accompagnamento * 100));
    this.suono.volume('melodia', S.vvol.melodia);
    this.suono.volume('armonia', S.vvol.melodia);
    this.suono.volume('accompagnamento', S.vvol.accompagnamento);
    $('#v-fr-riascolta').hidden = !this.registrazione;
    $('#v-fr-cancella').hidden = !this.registrazione;
    for (const r of ['v-rullo-ter', 'v-rullo-fr']) { this.rullo(r).imposta([]); this.rullo(r).disegna(0); }
    if (this.daLezione) {
      const h = document.getElementById(this.daLezione);
      this.daLezione = null;
      if (h) requestAnimationFrame(() => h.scrollIntoView({ block: 'start' }));
    }
  }

  /** Drone: the app holds a chord, you sing the root, third or fifth on request. */
  private async avviaBordone() {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('bordone');
    const v = estensioneAttuale();
    const minore = Math.random() < 0.5;
    const rad = v.comodoBasso + Math.floor(Math.random() * Math.max(1, v.comodoAlto - v.comodoBasso - 7));
    const terza = minore ? 3 : 4;
    this.spegniBordone = this.suono.tieni([rad - 12, rad - 5, rad + terza - 12, rad], 0.1, 'accompagnamento');
    const nome = `${nomeNota(radice(mod(rad, 12), minore), S.nota)}${minore ? 'm' : ''}`;
    $('#v-bor-accordo').textContent = nome;
    let riuscite = 0;
    const richieste = [0, 1, 2, 1, 0, 2].sort(() => Math.random() - 0.5);
    $('#v-bor-stato').hidden = false;
    for (let k = 0; k < richieste.length; k++) {
      const [sigla, testo, semi] = GRADI_BORDONE[richieste[k]];
      const attesa = rad + (semi < 0 ? terza : semi);
      $('#v-bor-richiesta').textContent = `Canta ${testo} (${sigla}): ${nomeMidi(attesa, S.nota)}`;
      $('#v-bor-conta').textContent = `${k + 1} di ${richieste.length}`;
      const t = new NotaTenuta(attesa, 1000, 20, true);
      const esito = await new Promise<boolean | null>((ok) => {
        const scade = setTimeout(() => ok(false), 10000);
        this.ascolto.ascolta((ora, midi) => {
          if (id !== this.corsa) { clearTimeout(scade); ok(null); return; }
          const r = t.aggiungi(ora * 1000, midi);
          $<HTMLElement>('#v-bor-prog i').style.width = `${Math.round(r.progresso * 100)}%`;
          if (t.riuscita) { clearTimeout(scade); ok(true); }
        });
      });
      if (esito === null || id !== this.corsa) return;
      if (esito) riuscite++;
      $('#v-bor-esito').textContent = esito ? 'Presa!' : `Non ancora: era ${nomeMidi(attesa, S.nota)}.`;
      if (!(await this.aspetta(0.8, id))) return;
    }
    $('#v-bor-esito').textContent = `Riuscite ${riuscite} su ${richieste.length} sull'accordo di ${nome}.`;
    this.ferma();
  }

  /** The app plays a major scale; you sing the third above (or third/sixth below) of each note. */
  private async avviaTerze() {
    if (!(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('terze');
    const tipo = this.tipoTerze;
    const passi = tipo === 'sesta-sotto' ? -5 : tipo === 'terza-sotto' ? -2 : 2;
    const v = estensioneAttuale();
    // Pick the tonic so that your line sits in the middle of your range.
    let tonica = 60;
    let costo = Infinity;
    for (let t = v.comodoBasso - 14; t <= v.comodoAlto; t++) {
      const linea = [0, 2, 4, 5, 7, 9, 11, 12].map((s) => gradoDiatonico(t + s, passi, mod(t, 12), false));
      const fuori = Math.max(0, v.comodoBasso - Math.min(...linea)) + Math.max(0, Math.max(...linea) - v.comodoAlto);
      const c = fuori * 10 + Math.abs((Math.min(...linea) + Math.max(...linea)) / 2 - (v.comodoBasso + v.comodoAlto) / 2);
      if (c < costo) { costo = c; tonica = t; }
    }
    const battito = 60 / S.vbpm;
    const t0 = this.suono.ora + 0.4 + 4 * battito;
    for (let k = 0; k < 4; k++) this.suono.clic(this.suono.ora + 0.4 + k * battito, 'conto');
    const barre: BarraRullo[] = [];
    const attese: { midi: number; da: number; a: number }[] = [];
    [0, 2, 4, 5, 7, 9, 11, 12].forEach((s, i) => {
      const m = tonica + s;
      const h = gradoDiatonico(m, passi, mod(tonica, 12), false);
      const da = t0 + i * 2 * battito;
      const a = da + 2 * battito;
      this.suono.nota(m, da, 2 * battito * 0.95, 0.26, 'melodia');
      barre.push({ midi: m, da, a, tipo: 'guida' }, { midi: h, da, a, tipo: 'canta' });
      attese.push({ midi: h, da, a });
    });
    const r = this.rullo('v-rullo-ter');
    r.imposta(barre);
    const traccia: Campione[] = [];
    this.ascolto.ascolta((ora, midi) => { r.aggiungi(ora, midi); traccia.push({ t: ora, midi }); });
    this.anima(r, id);
    $('#v-ter-esito').textContent = `Scala di ${nomeNota(radice(mod(tonica, 12)), S.nota)} maggiore: ${NOMI_TIPO[tipo].toLowerCase()} di ogni nota. Quattro clic e si parte.`;
    if (!(await this.aspetta(t0 + 16 * battito - this.suono.ora + 0.3, id))) return;
    const p = punteggioNote(attese, traccia, 50, true);
    $('#v-ter-esito').textContent = `${percentuale(p)}% · nota per nota: ${p.map((x) => `${Math.round(x * 100)}`).join(' · ')}`;
    this.ferma();
  }

  /** Melody, chords and harmony of the chosen phrase, placed in your range. */
  private fraseScelta() {
    const v = estensioneAttuale();
    const tipo = (S.vtipo as TipoVoce) ?? 'intelligente';
    let melodia: NotaMelodia[];
    let accordi: { inizio: number; pcs: readonly number[] }[] = [];
    let tonica: number;
    let minore: boolean;
    let battiti = 4;
    let bpm = S.vbpm;
    if ($<HTMLSelectElement>('#v-frase').value === 'brano' && this.branoMelodia) {
      ({ melodia, tonica, minore, bpm } = this.branoMelodia);
    } else {
      const f = frase(S.vfrase);
      melodia = leggiMelodia(f.melodia);
      accordi = accordiFrase(f);
      ({ tonica, minore, battiti } = f);
    }
    const armonia = armonizza(melodia, { tonica, minore, tipo, accordi, battiti });
    // Move everything by the semitones that put the harmony in your comfortable range.
    let sposta = 0;
    let costo = Infinity;
    for (let t = -12; t <= 12; t++) {
      const m = armonia.map((n) => n.midi + t);
      const fuori = Math.max(0, v.comodoBasso - Math.min(...m)) + Math.max(0, Math.max(...m) - v.comodoAlto);
      const c = fuori * 10 + Math.abs(t) * 0.1;
      if (c < costo) { costo = c; sposta = t; }
    }
    const su = (l: NotaMelodia[]) => l.map((n) => ({ ...n, midi: n.midi + sposta }));
    const arm = inEstensione(su(armonia), v.comodoBasso, v.comodoAlto);
    return { melodia: su(melodia), armonia: arm, accordi: accordi.map((a) => ({ inizio: a.inizio, pcs: a.pcs.map((p) => mod(p + sposta, 12)) })), battiti, bpm, tonica: mod(tonica + sposta, 12), minore };
  }

  /** Schedule a phrase. `canta`: harmony not played, you sing it. Returns the timing. */
  private suonaFrase(canta: boolean, registra: boolean) {
    const f = this.fraseScelta();
    const battito = 60 / f.bpm;
    const conto = f.battiti;
    const ora = this.suono.ora + 0.3;
    const t0 = ora + conto * battito;
    for (let k = 0; k < conto; k++) this.suono.clic(ora + k * battito, 'conto');
    const barre: BarraRullo[] = [];
    f.melodia.forEach((n) => {
      const da = t0 + n.inizio * battito;
      this.suono.nota(n.midi, da, n.durata * battito * 0.95, 0.26, 'melodia');
      barre.push({ midi: n.midi, da, a: da + n.durata * battito, tipo: 'guida' });
    });
    const attese = f.armonia.map((n) => ({ midi: n.midi, da: t0 + n.inizio * battito, a: t0 + (n.inizio + n.durata) * battito }));
    f.armonia.forEach((n, i) => {
      if (!canta) this.suono.nota(n.midi, attese[i].da, n.durata * battito * 0.95, 0.24, 'armonia');
      barre.push({ midi: n.midi, da: attese[i].da, a: attese[i].a, tipo: 'canta' });
    });
    // Chords: a strum on every beat of the bar, voiced low.
    const fine = Math.max(...f.melodia.map((n) => n.inizio + n.durata));
    f.accordi.forEach((a, i) => {
      const finoA = f.accordi[i + 1]?.inizio ?? fine;
      const base = 48 + mod(a.pcs[0] - 0, 12) - (mod(a.pcs[0], 12) > 7 ? 12 : 0);
      const voci = [base - 12, ...a.pcs.map((p) => base + mod(p - a.pcs[0], 12))];
      for (let b = a.inizio; b < finoA; b++) this.suono.pennata(voci, t0 + b * battito, 0.018, 'accompagnamento', true);
    });
    const r = this.rullo('v-rullo-fr');
    r.imposta(barre);
    // The recorder starts now; the melody starts after the count-in.
    if (registra) this.registrazione = { url: '', note: f.melodia, battito, anticipo: t0 - this.suono.ora };
    return { r, attese, fine: t0 + fine * battito };
  }

  private async avviaFrase(modo: 'ascolta' | 'canta' | 'registra') {
    const serveMic = modo !== 'ascolta';
    if (serveMic && !(await this.microfono())) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('frase');
    const f = this.fraseScelta();
    const nomeT = `${nomeNota(radice(f.tonica, f.minore), S.nota)}${f.minore ? ' minore' : ' maggiore'}`;
    if (modo === 'ascolta') {
      $('#v-fr-esito').textContent = `In ${nomeT}: melodia e ${NOMI_TIPO[S.vtipo as TipoVoce].toLowerCase()} insieme. Poi tocca a te.`;
      const { r, fine } = this.suonaFrase(false, false);
      this.anima(r, id);
      if (!(await this.aspetta(fine - this.suono.ora + 0.5, id))) return;
      this.ferma();
      return;
    }
    $('#v-fr-esito').textContent = `In ${nomeT}: l'app suona la melodia, tu canti la linea blu. Conta una battuta e parti.`;
    let pezzi: Blob[] = [];
    if (modo === 'registra' && this.ascolto.flusso && 'MediaRecorder' in window) {
      if (this.registrazione?.url) URL.revokeObjectURL(this.registrazione.url);
      this.registratore = new MediaRecorder(this.ascolto.flusso);
      pezzi = [];
      this.registratore.ondataavailable = (e) => pezzi.push(e.data);
      this.registratore.onstop = () => {
        if (!this.registrazione || !pezzi.length) return;
        this.registrazione.url = URL.createObjectURL(new Blob(pezzi, { type: this.registratore?.mimeType || 'audio/webm' }));
        $('#v-fr-riascolta').hidden = false;
        $('#v-fr-cancella').hidden = false;
      };
      this.registratore.start();
    }
    const { r, attese, fine } = this.suonaFrase(true, modo === 'registra');
    const traccia: Campione[] = [];
    this.ascolto.ascolta((ora, midi) => { r.aggiungi(ora, midi); traccia.push({ t: ora, midi }); });
    this.anima(r, id);
    if (!(await this.aspetta(fine - this.suono.ora + 0.5, id))) return;
    if (this.registratore?.state === 'recording') this.registratore.stop();
    const p = punteggioNote(attese, traccia, 50, true);
    $('#v-fr-esito').textContent = `${percentuale(p)}% · nota per nota: ${p.map((x) => Math.round(x * 100)).join(' · ')}`;
    this.ferma();
  }

  /** Play back your recording with the melody (two voices). */
  private async riascolta() {
    const reg = this.registrazione;
    if (!reg?.url) return;
    this.ferma();
    const id = this.corsa;
    this.inCorso('frase');
    const audio = new Audio(reg.url);
    try { await audio.play(); } catch { this.ferma(); return; }
    // Replay the melody at the same distance from the start as when you sang.
    const t0 = this.suono.ora;
    reg.note.forEach((n) => this.suono.nota(n.midi, t0 + reg.anticipo + n.inizio * reg.battito, n.durata * reg.battito * 0.95, 0.22, 'melodia'));
    audio.onended = () => { if (id === this.corsa) this.ferma(); };
  }

  /* ---------- Events ---------- */

  collega() {
    $('#v-est-misura').addEventListener('click', () => void this.misura());
    $('#v-est-salta').addEventListener('click', () => this.salta());
    $('#v-est-annulla').addEventListener('click', () => { this.ferma(); this.estensione(); });
    $<HTMLFormElement>('#v-man').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = (sel: string) => { const v = $<HTMLSelectElement>(sel).value; return v === '' ? null : Number(v); };
      const cb = n('#v-man-cb')!;
      const ca = n('#v-man-ca')!;
      if (ca <= cb + 2) { $('#v-est-esito').textContent = 'La nota acuta deve essere almeno un tono sopra la grave.'; return; }
      const eb = n('#v-man-eb');
      const ea = n('#v-man-ea');
      this.salvaEstensione({ comodoBasso: cb, comodoAlto: ca, estremoBasso: eb === null ? null : Math.min(eb, cb), estremoAlto: ea === null ? null : Math.max(ea, ca), data: Date.now() });
      this.estensione();
      $('#v-est-esito').textContent = 'Estensione salvata.';
    });

    $('#v-rip-avvia').addEventListener('click', () => void this.avviaRipeti());
    $('#v-schemi').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
      if (!b) return;
      S.vschema = b.dataset.s!;
      salva();
      this.intonazione();
    });
    $('#v-bpm').addEventListener('input', (e) => {
      S.vbpm = Number((e.target as HTMLInputElement).value);
      $('#v-bpm-v').textContent = String(S.vbpm);
      salva();
    });
    $('#v-sch-avvia').addEventListener('click', () => void this.avviaSchema());
    $('#v-risc-singoli').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-singolo]');
      if (!b) return;
      const id = b.dataset.singolo as IdGuidato;
      void this.avviaProgramma({ id: `uno-${id}`, nome: guidato(id).nome, passi: [{ esercizio: id, minuti: 0 }] }, true);
    });
    $('#v-risc-salta').addEventListener('click', () => { this.salto++; });
    $('#v-prog-lista').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.prog) {
        const p = [...PROGRAMMI_BASE, ...S.programmi].find((x) => x.id === b.dataset.prog);
        if (p) void this.avviaProgramma(p);
      } else if (b.dataset.eliminaProg) {
        S.programmi = S.programmi.filter((x) => x.id !== b.dataset.eliminaProg);
        salva();
        this.listaProgrammi();
      }
    });
    $<HTMLFormElement>('#v-prog-nuovo').addEventListener('submit', (e) => {
      e.preventDefault();
      const passi = [...document.querySelectorAll<HTMLSelectElement>('#v-prog-nuovo select')]
        .map((s) => ({ esercizio: s.value as IdGuidato, minuti: Number((s.closest('.pl-riga-form')!.querySelector('input') as HTMLInputElement).value) || 0 }))
        .filter((p) => p.esercizio && p.minuti > 0);
      if (!passi.length) { $('#v-prog-stato').textContent = 'Scegli almeno un esercizio con i minuti.'; return; }
      const nome = $<HTMLInputElement>('#v-prog-nome').value.trim() || `Il mio riscaldamento, ${passi.reduce((k, p) => k + p.minuti, 0)} minuti`;
      S.programmi = [...S.programmi, { id: A.nuovoId(), nome, passi }];
      salva();
      (e.target as HTMLFormElement).reset();
      this.listaProgrammi();
      $('#v-prog-stato').textContent = `Salvato: ${nome}.`;
    });

    $('#v-bor-avvia').addEventListener('click', () => void this.avviaBordone());
    $('#v-ter-tipo').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
      if (!b) return;
      this.tipoTerze = b.dataset.t as TipoVoce;
      $('#v-ter-tipo').querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#v-ter-avvia').addEventListener('click', () => void this.avviaTerze());
    $('#v-frase').addEventListener('change', (e) => {
      const v = (e.target as HTMLSelectElement).value;
      if (v !== 'brano') { S.vfrase = v; salva(); }
    });
    $('#v-voce-tipo').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
      if (!b) return;
      S.vtipo = b.dataset.t!;
      salva();
      $('#v-voce-tipo').querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#v-vol-mel').addEventListener('input', (e) => {
      S.vvol.melodia = Number((e.target as HTMLInputElement).value) / 100;
      this.suono.volume('melodia', S.vvol.melodia);
      this.suono.volume('armonia', S.vvol.melodia);
      salva();
    });
    $('#v-vol-acc').addEventListener('input', (e) => {
      S.vvol.accompagnamento = Number((e.target as HTMLInputElement).value) / 100;
      this.suono.volume('accompagnamento', S.vvol.accompagnamento);
      salva();
    });
    $('#v-fr-ascolta').addEventListener('click', () => void this.avviaFrase('ascolta'));
    $('#v-fr-canta').addEventListener('click', () => void this.avviaFrase('canta'));
    $('#v-fr-registra').addEventListener('click', () => void this.avviaFrase('registra'));
    $('#v-fr-riascolta').addEventListener('click', () => void this.riascolta());
    $('#v-fr-cancella').addEventListener('click', () => {
      if (this.registrazione?.url) URL.revokeObjectURL(this.registrazione.url);
      this.registrazione = null;
      $('#v-fr-riascolta').hidden = true;
      $('#v-fr-cancella').hidden = true;
      $('#v-fr-esito').textContent = 'Registrazione cancellata.';
    });
    document.querySelectorAll<HTMLElement>('#v-voce [data-ferma]').forEach((b) => b.addEventListener('click', () => this.ferma()));
  }
}
