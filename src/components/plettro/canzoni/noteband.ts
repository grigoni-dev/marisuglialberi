// Under a band song in the reader: the members' notes, and the previous versions of the song.
// Both live only on the database (no copy on the phone): without network they say so.
import { differenze } from '../../../lib/plettro/songs/versioni';
import { S } from '../stato';
import type * as A from './archivio';
import { discussione, type Assenza, type Nota, type VersioneSalvata } from './band';
import { rigaDaBrano } from './sincronia';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const quando = (t: string) => {
  const d = new Date(t);
  return `${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
};
const ASSENZA: Record<Assenza, string> = {
  rete: 'Servono la rete e l’accesso al canzoniere: riprova quando sei online.',
  mancano: 'Non ancora disponibili: il database della band va aggiornato.',
};

export class NoteBand {
  private brano: A.Brano | null = null;
  private note: Nota[] = [];
  private versioni: VersioneSalvata[] | null = null;
  /** Bumped at each song opened: late answers for the previous song are dropped. */
  private giro = 0;
  private modifica: string | null = null;
  /** Shown once the versions are loaded again after a restore. */
  private avviso = '';
  private api = discussione();

  /**
   * `nome`: member name from an id. `ripristinata`: after a restore, sync and reopen the song.
   * `inCoda`: the song has changes not sent yet (a restore would be overwritten by them).
   */
  constructor(private nome: (id: string | null) => string, private ripristinata: (id: string) => Promise<void>, private inCoda: (id: string) => boolean) {}

  /** A song opened in the reader: band songs only, signed in. */
  apri(b: A.Brano) {
    this.giro++;
    this.brano = b.remota && S.band ? b : null;
    this.note = [];
    this.versioni = null;
    this.modifica = null;
    $('#c-note').hidden = !this.brano;
    $('#c-versioni').hidden = !this.brano;
    ($('#c-versioni') as HTMLDetailsElement).open = false;
    $('#c-versioni-lista').innerHTML = '';
    $('#c-versioni-stato').textContent = '';
    $('#c-versioni-aiuto').textContent = `Il canzoniere tiene le ultime 5 versioni di ogni canzone: una per ogni volta che qualcuno la modifica (le modifiche della stessa persona nel giro di 10 minuti valgono come una). ${S.bandAdmin ? 'Sei l’admin della band: puoi rimettere una versione, e quella di adesso finisce nello storico.' : 'Solo l’admin della band può rimetterne una.'}`;
    $('#c-note-lista').innerHTML = '';
    $('#c-note-stato').textContent = '';
    if (this.brano) void this.caricaNote();
  }

  private async caricaNote() {
    const g = this.giro;
    const b = this.brano!;
    $('#c-note-stato').textContent = 'Carico le note…';
    let r: Nota[] | Assenza;
    try { r = await this.api.note(b.id); } catch { r = 'rete'; }
    if (g !== this.giro) return;
    if (typeof r === 'string') {
      // Before migration 0021 the whole section stays out of the way.
      if (r === 'mancano') { $('#c-note').hidden = true; $('#c-versioni').hidden = true; return; }
      $('#c-note-stato').textContent = ASSENZA[r];
      $('#c-note-form').hidden = true;
      return;
    }
    $('#c-note-form').hidden = false;
    this.note = r;
    this.disegnaNote();
  }

  private disegnaNote() {
    const io = S.band?.userId ?? null;
    $('#c-note-stato').textContent = this.note.length ? '' : 'Ancora nessuna nota: scrivi la prima, la vedrà tutta la band.';
    $('#c-note-lista').innerHTML = this.note.map((n) => {
      const mia = n.autore !== null && n.autore === io;
      const chi = mia ? 'Tu' : this.nome(n.autore) || 'Un ex membro';
      const intestazione = `<p class="pl-nota-chi"><b>${esc(chi)}</b> · ${esc(quando(n.creato))}${n.modificato ? ' · modificata' : ''}</p>`;
      if (this.modifica === n.id) {
        return `<li data-id="${n.id}">${intestazione}<label class="pl-lbl" for="c-nota-mod">Modifica la nota</label><textarea id="c-nota-mod" rows="2" maxlength="500">${esc(n.testo)}</textarea><span class="pl-mini"><button type="button" class="pl-chip" data-azione="salva">Salva</button><button type="button" class="pl-chip" data-azione="annulla">Annulla</button></span></li>`;
      }
      const azioni = [mia ? '<button type="button" class="pl-link" data-azione="modifica">Modifica</button>' : '', mia || S.bandAdmin ? `<button type="button" class="pl-link" data-azione="elimina">Elimina${mia ? '' : ' (admin)'}</button>` : ''].filter(Boolean).join('');
      return `<li data-id="${n.id}">${intestazione}<p class="pl-nota-testo">${esc(n.testo)}</p>${azioni ? `<span class="pl-mini">${azioni}</span>` : ''}</li>`;
    }).join('');
    if (this.modifica) ($('#c-nota-mod') as HTMLTextAreaElement | null)?.focus();
  }

  private async caricaVersioni() {
    const g = this.giro;
    const b = this.brano;
    if (!b || this.versioni) return;
    $('#c-versioni-stato').textContent = 'Carico le versioni…';
    let r: VersioneSalvata[] | Assenza;
    try { r = await this.api.versioni(b.id); } catch { r = 'rete'; }
    if (g !== this.giro) return;
    if (typeof r === 'string') { $('#c-versioni-stato').textContent = ASSENZA[r]; return; }
    this.versioni = r;
    this.disegnaVersioni();
  }

  private disegnaVersioni() {
    const b = this.brano!;
    const v = this.versioni ?? [];
    $('#c-versioni-stato').textContent = this.avviso || (v.length ? '' : 'Ancora nessuna versione precedente: compare alla prima modifica.');
    this.avviso = '';
    const ora = rigaDaBrano(b);
    $('#c-versioni-lista').innerHTML = v.map((x) => {
      const cambi = differenze({ titolo: x.titolo, artista: x.artista, dati: x.dati }, { titolo: ora.titolo, artista: ora.artista, dati: ora.dati });
      const chi = (x.autore && x.autore === S.band?.userId ? 'te' : this.nome(x.autore)) || 'qualcuno';
      const testo = typeof x.dati.chordpro === 'string' ? x.dati.chordpro : '';
      return `<li data-id="${x.id}">
        <p class="pl-nota-chi"><b>${esc(quando(x.salvata))}</b> · salvata da ${esc(chi)}</p>
        <p class="pl-piccolo">${cambi.length ? `Da questa ad adesso è cambiato: ${esc(cambi.join('; '))}.` : 'Uguale a quella di adesso.'}</p>
        <details class="pl-versione-testo"><summary>Guarda il testo</summary><pre>${esc(testo) || '(vuoto)'}</pre></details>
        ${S.bandAdmin && cambi.length ? '<button type="button" class="pl-chip" data-azione="ripristina">Rimetti questa versione</button>' : ''}
      </li>`;
    }).join('');
  }

  private async scrivi(testo: string) {
    const b = this.brano;
    if (!b || !testo.trim()) return;
    const bt = $<HTMLButtonElement>('#c-note-form button');
    bt.disabled = true;
    try {
      const r = await this.api.scrivi(b.id, testo.trim());
      if (typeof r === 'string') { $('#c-note-stato').textContent = ASSENZA[r]; return; }
      ($('#c-note-testo') as HTMLTextAreaElement).value = '';
      this.note = [...this.note, ...r];
      this.disegnaNote();
      $('#c-note-stato').textContent = 'Nota aggiunta.';
    } catch {
      $('#c-note-stato').textContent = 'Non sono riuscito a salvare la nota: riprova.';
    } finally {
      bt.disabled = false;
    }
  }

  private async azioneNota(id: string, azione: string) {
    const n = this.note.find((x) => x.id === id);
    if (!n) return;
    if (azione === 'modifica') { this.modifica = id; this.disegnaNote(); return; }
    if (azione === 'annulla') { this.modifica = null; this.disegnaNote(); return; }
    try {
      if (azione === 'salva') {
        const testo = ($('#c-nota-mod') as HTMLTextAreaElement).value.trim();
        if (!testo) return;
        const r = await this.api.correggi(id, testo);
        if (typeof r === 'string') { $('#c-note-stato').textContent = ASSENZA[r]; return; }
        if (!r.length) { $('#c-note-stato').textContent = 'Questa nota non si può modificare.'; return; }
        this.modifica = null;
        await this.caricaNote();
        $('#c-note-stato').textContent = 'Nota modificata.';
      }
      if (azione === 'elimina') {
        const mia = n.autore === S.band?.userId;
        if (!confirm(mia ? 'Eliminare la tua nota?' : `Eliminare la nota di ${this.nome(n.autore) || 'questo membro'}?`)) return;
        const r = await this.api.elimina(id);
        if (typeof r === 'string') { $('#c-note-stato').textContent = ASSENZA[r]; return; }
        if (!r.length) { $('#c-note-stato').textContent = 'Questa nota non si può eliminare.'; return; }
        this.note = this.note.filter((x) => x.id !== id);
        this.disegnaNote();
        $('#c-note-stato').textContent = 'Nota eliminata.';
      }
    } catch {
      $('#c-note-stato').textContent = 'Non ci sono riuscito: riprova.';
    }
  }

  private async ripristina(id: number) {
    const b = this.brano;
    const v = this.versioni?.find((x) => x.id === id);
    if (!b || !v) return;
    if (this.inCoda(b.id)) { $('#c-versioni-stato').textContent = 'Su questo telefono ci sono modifiche alla canzone non ancora inviate: aspetta che partano (serve la rete), poi riprova.'; return; }
    if (!confirm(`Rimettere la versione del ${quando(v.salvata)}? Quella di adesso finisce nello storico.`)) return;
    $('#c-versioni-stato').textContent = 'Rimetto la versione…';
    try {
      const r = await this.api.ripristina(id);
      if (r === 'rete' || r === 'mancano') { $('#c-versioni-stato').textContent = ASSENZA[r]; return; }
      this.avviso = 'Versione rimessa: la canzone è tornata com’era, e la band la riceve al prossimo aggiornamento.';
      await this.ripristinata(b.id);
      // Reopening the song closed the list: open it again, with the versions as they are now.
      ($('#c-versioni') as HTMLDetailsElement).open = true;
    } catch (e) {
      this.avviso = '';
      $('#c-versioni-stato').textContent = /admin/i.test(String(e)) ? 'Solo l’admin della band può rimettere una versione.' : 'Non ci sono riuscito: riprova.';
    }
  }

  collega() {
    $<HTMLFormElement>('#c-note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      void this.scrivi(($('#c-note-testo') as HTMLTextAreaElement).value);
    });
    $('#c-note-lista').addEventListener('click', (e) => {
      const bt = (e.target as HTMLElement).closest<HTMLElement>('[data-azione]');
      const li = bt?.closest<HTMLElement>('li[data-id]');
      if (bt && li) void this.azioneNota(li.dataset.id!, bt.dataset.azione!);
    });
    $('#c-versioni').addEventListener('toggle', () => { if (($('#c-versioni') as HTMLDetailsElement).open) void this.caricaVersioni(); });
    $('#c-versioni-lista').addEventListener('click', (e) => {
      const bt = (e.target as HTMLElement).closest<HTMLElement>('[data-azione="ripristina"]');
      const li = bt?.closest<HTMLElement>('li[data-id]');
      if (li) void this.ripristina(Number(li.dataset.id));
    });
  }
}
