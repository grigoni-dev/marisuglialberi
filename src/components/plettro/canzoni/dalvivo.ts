// Live setlist on stage: the phones of the band on the same setlist follow the song chosen last.
// Presence only (Supabase Realtime), nothing is written to the database. Ids, first names and
// line numbers travel, never lyrics. A karaoke screen joins the same channel and only follows.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { S } from '../stato';
import { canale, chiudiCanale } from './band';
import { branoPerSchermo, compagni, conSchermo, daSeguire, type Posto } from './insieme';

export class DalVivo {
  private ch: RealtimeChannel | null = null;
  private io: Posto | null = null;
  private scaletta = '';
  private brani: readonly string[] = [];
  /** Highest choice time seen, so a new choice is always the newest even with clocks out of step. */
  private massimo = 0;
  /** Following the band; off = this device goes its own way and nobody follows it. */
  segui = true;
  compagni: string[] = [];
  /** A karaoke screen is following this setlist. */
  schermo = false;
  /** Everyone on the setlist, as last seen. */
  posti: Posto[] = [];
  /** Highest line time seen, for the same reason as `massimo`. */
  private massimoRiga = 0;

  constructor(
    private vai: (p: Posto) => void,
    private cambiato: () => void,
    private comeSchermo = false,
  ) {}

  get attivo() { return this.ch !== null; }
  get brano() { return this.io?.brano ?? ''; }

  /** Join (or stay in) the live setlist `id`, on song `brano`. Opening the stage chooses nothing. */
  async entra(id: string, brani: readonly string[], brano: string) {
    this.brani = brani;
    if (this.ch && this.scaletta === id) return;
    await this.esci();
    if (!S.band) return;
    this.scaletta = id;
    this.io = { chi: crypto.randomUUID(), utente: S.band.userId, nome: this.comeSchermo ? 'Schermo' : S.band.nome, brano, dal: 0 };
    if (this.comeSchermo) this.io.schermo = true;
    const ch = await canale(`plettro:scaletta:${id}`, this.io.chi);
    if (this.scaletta !== id) { void chiudiCanale(ch); return; }
    this.ch = ch;
    ch.on('presence', { event: 'sync' }, () => this.guarda());
    ch.subscribe((stato) => { if (stato === 'SUBSCRIBED' && this.io) void ch.track(this.io); });
    this.cambiato();
  }

  /** This device is now on `brano`: chosen by hand (`dal` omitted) or following someone (their time). */
  sono(brano: string, dal?: number) {
    if (!this.io) return;
    if (this.io.brano !== brano) { delete this.io.riga; delete this.io.rigaDal; }
    this.io.brano = brano;
    this.io.dal = !this.segui ? 0 : dal ?? Math.max(Date.now(), this.massimo + 1);
    this.massimo = Math.max(this.massimo, this.io.dal);
    void this.ch?.track(this.io);
  }

  /** The band is playing line `riga` of this device's song (heard or tapped). */
  segnaRiga(riga: number) {
    if (!this.io || this.comeSchermo || riga < 0 || !this.segui) return;
    if (this.io.riga === riga) return;
    this.io.riga = riga;
    this.io.rigaDal = Math.max(Date.now(), this.massimoRiga + 1);
    this.massimoRiga = this.io.rigaDal;
    void this.ch?.track(this.io);
  }

  /** Hook or unhook this device. Hooking again catches up with the band. */
  cambiaSegui() {
    this.segui = !this.segui;
    if (this.io) {
      this.io.dal = 0;
      void this.ch?.track(this.io);
    }
    this.cambiato();
    if (this.segui) this.guarda();
  }

  async esci() {
    const ch = this.ch;
    this.ch = null;
    this.io = null;
    this.scaletta = '';
    this.compagni = [];
    this.posti = [];
    this.schermo = false;
    if (ch) { void ch.untrack(); await chiudiCanale(ch); }
    this.cambiato();
  }

  private guarda() {
    if (!this.ch || !this.io) return;
    const posti = Object.values(this.ch.presenceState<Posto>()).flat();
    for (const p of posti) {
      this.massimo = Math.max(this.massimo, p.dal || 0);
      this.massimoRiga = Math.max(this.massimoRiga, p.rigaDal || 0);
    }
    this.posti = posti;
    this.compagni = compagni(posti, this.io);
    this.schermo = conSchermo(posti);
    if (this.comeSchermo) {
      const brano = branoPerSchermo(posti, this.io, this.brani);
      if (brano) {
        // Only when something changed: tracking triggers another sync.
        const t = daSeguire(posti, this.io, this.brani);
        if (brano !== this.io.brano || (t && t.dal !== this.io.dal)) this.sono(brano, t?.dal ?? 0);
      }
      if (this.io.brano) this.vai({ ...this.io });
      this.cambiato();
      return;
    }
    this.cambiato();
    if (!this.segui) return;
    const t = daSeguire(posti, this.io, this.brani);
    if (t) this.vai(t);
  }
}
