// Live setlist on stage: the phones of the band on the same setlist follow the song chosen last.
// Presence only (Supabase Realtime), nothing is written to the database. Ids and first names
// travel, never lyrics.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { S } from '../stato';
import { canale, chiudiCanale } from './band';
import { compagni, daSeguire, type Posto } from './insieme';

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

  constructor(private vai: (p: Posto) => void, private cambiato: () => void) {}

  get attivo() { return this.ch !== null; }
  get brano() { return this.io?.brano ?? ''; }

  /** Join (or stay in) the live setlist `id`, on song `brano`. Opening the stage chooses nothing. */
  async entra(id: string, brani: readonly string[], brano: string) {
    this.brani = brani;
    if (this.ch && this.scaletta === id) return;
    await this.esci();
    if (!S.band) return;
    this.scaletta = id;
    this.io = { chi: crypto.randomUUID(), utente: S.band.userId, nome: S.band.nome, brano, dal: 0 };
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
    this.io.brano = brano;
    this.io.dal = !this.segui ? 0 : dal ?? Math.max(Date.now(), this.massimo + 1);
    this.massimo = Math.max(this.massimo, this.io.dal);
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
    if (ch) { void ch.untrack(); await chiudiCanale(ch); }
    this.cambiato();
  }

  private guarda() {
    if (!this.ch || !this.io) return;
    const posti = Object.values(this.ch.presenceState<Posto>()).flat();
    for (const p of posti) this.massimo = Math.max(this.massimo, p.dal || 0);
    this.compagni = compagni(posti, this.io);
    this.cambiato();
    if (!this.segui) return;
    const t = daSeguire(posti, this.io, this.brani);
    if (t) this.vai(t);
  }
}
