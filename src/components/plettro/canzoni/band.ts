// Sign-in to the band's shared songbook and the sync loop around it.
// supabase-js is loaded only when needed (signing in, or a session already on this device):
// visitors who never sign in don't download it.
import type { SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from 'astro:env/client';
import { S, salva } from '../stato';
import * as A from './archivio';
import { sincronizzaPersonali, type RemotoPersonali } from './personali';
import { accoda, sincronizza, type Remoto } from './sincronia';

const CHIAVE_AUTH = 'plettro-auth';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

export const bandConfigurata = Boolean(PUBLIC_SUPABASE_URL && PUBLIC_SUPABASE_ANON_KEY);

let cliente: Promise<SupabaseClient> | null = null;
function client() {
  cliente ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(PUBLIC_SUPABASE_URL!, PUBLIC_SUPABASE_ANON_KEY!, {
    // Its own key, so the admin panel's session on the same browser is a separate thing.
    auth: { storageKey: CHIAVE_AUTH, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }));
  return cliente;
}
/** A Realtime channel on the band's project, with this device's presence key. */
export async function canale(nome: string, chiave: string) {
  return (await client()).channel(nome, { config: { presence: { key: chiave } } });
}
export async function chiudiCanale(c: import('@supabase/supabase-js').RealtimeChannel) {
  await (await client()).removeChannel(c);
}

const sessioneSalvata = () => { try { return Boolean(localStorage.getItem(CHIAVE_AUTH)); } catch { return false; } };

function remoto(c: SupabaseClient): Remoto {
  const ok = <T>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return (r.data ?? []) as T; };
  return {
    brani: async () => ok(await c.from('plettro_brani').select('id,titolo,artista,dati,creata,aggiornata,aggiornata_da')),
    scalette: async () => ok(await c.from('plettro_scalette').select('id,nome,brani,voci,creata,aggiornata,aggiornata_da')),
    salvaBrano: async (r) => { ok(await c.from('plettro_brani').upsert(r)); },
    salvaScaletta: async (r) => { ok(await c.from('plettro_scalette').upsert(r)); },
    eliminaBrano: async (id) => { ok(await c.from('plettro_brani').delete().eq('id', id)); },
    eliminaScaletta: async (id) => { ok(await c.from('plettro_scalette').delete().eq('id', id)); },
  };
}

function remotoPersonali(c: SupabaseClient, userId: string): RemotoPersonali {
  const ok = <T>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return (r.data ?? []) as T; };
  return {
    tutte: async () => ok(await c.from('plettro_impostazioni').select('brano_id,dati')),
    salva: async (righe) => { ok(await c.from('plettro_impostazioni').upsert(righe.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,brano_id' })); },
  };
}

export interface Nota {
  id: string;
  autore: string | null;
  testo: string;
  creato: string;
  modificato: string | null;
}
export interface VersioneSalvata {
  id: number;
  titolo: string;
  artista: string;
  dati: Record<string, unknown>;
  salvata: string;
  autore: string | null;
}
/** Why notes or versions can't be shown: no network, or the database is not updated yet (0021). */
export type Assenza = 'rete' | 'mancano';

/** A missing table or function (migration 0021 not run yet) reads as "not there", not as an error. */
const mancante = (e: { code?: string; message?: string }) => ['42P01', 'PGRST205', 'PGRST202', '42883'].includes(e.code ?? '') || /does not exist|schema cache/i.test(e.message ?? '');

/** Band notes and song versions: online only, read and written straight on the database. */
export function discussione() {
  const chiama = async <T>(fn: (c: SupabaseClient) => PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>): Promise<T | Assenza> => {
    if (!navigator.onLine) return 'rete';
    try {
      const r = await fn(await client());
      if (r.error) {
        if (mancante(r.error)) return 'mancano';
        throw new Error(r.error.message);
      }
      return (r.data ?? []) as T;
    } catch (e) {
      if (e instanceof TypeError) return 'rete';
      throw e;
    }
  };
  return {
    note: (brano: string) => chiama<Nota[]>((c) => c.from('plettro_commenti').select('id,autore,testo,creato,modificato').eq('brano_id', brano).order('creato')),
    scrivi: (brano: string, testo: string) => chiama<Nota[]>((c) => c.from('plettro_commenti').insert({ brano_id: brano, testo }).select('id,autore,testo,creato,modificato')),
    correggi: (id: string, testo: string) => chiama<Nota[]>((c) => c.from('plettro_commenti').update({ testo }).eq('id', id).select('id')),
    elimina: (id: string) => chiama<Nota[]>((c) => c.from('plettro_commenti').delete().eq('id', id).select('id')),
    versioni: (brano: string) => chiama<VersioneSalvata[]>((c) => c.from('plettro_versioni').select('id,titolo,artista,dati,salvata,autore').eq('brano_id', brano).order('id', { ascending: false })),
    ripristina: (id: number) => chiama<null>((c) => c.rpc('plettro_ripristina', { versione: id })),
  };
}

const ora = (t: number) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

export class Band {
  private inCorso: Promise<void> | null = null;
  /** Changes made while a sync is running, queued once it ends. */
  private durante: [('b' | 's'), string, boolean][] = [];
  private attesa: ReturnType<typeof setTimeout> | undefined;
  private ultima = 0;
  private sessioneScaduta = false;
  /** Personal settings changed while a sync is running: the account's copy must not overwrite them. */
  private duranteMie = new Set<string>();

  /** `aggiornato` redraws the library after songs came in from the band. */
  constructor(private aggiornato: () => void) {}

  get dentro() { return Boolean(S.band); }

  /** Name of the member who last changed something, for "ultima modifica di…". */
  nome(userId: string | null | undefined) { return (userId && S.bandNomi[userId]) || ''; }

  async avvia() {
    if (!bandConfigurata) return;
    $('#c-band').hidden = false;
    if (S.band) A.osserva.cambio = (t, id, el) => this.cambio(t, id, el);
    this.disegna();
    addEventListener('online', () => void this.sincronizza());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void this.sincronizza(); });
    if (S.band && sessioneSalvata()) await this.sincronizza(true);
  }

  private cambio(tipo: 'b' | 's', id: string, elimina: boolean) {
    if (this.inCorso) this.durante.push([tipo, id, elimina]);
    else { S.coda = accoda(S.coda, tipo, id, elimina); salva(); }
    this.disegna();
    clearTimeout(this.attesa);
    this.attesa = setTimeout(() => void this.sincronizza(true), 1500);
  }

  /** A personal setting of song `id` changed: send it to the account (signed in only). */
  personali(id: string) {
    if (!S.band) return;
    if (this.inCorso) this.duranteMie.add(id);
    if (!S.mieCoda.includes(id)) S.mieCoda.push(id);
    salva();
    clearTimeout(this.attesa);
    this.attesa = setTimeout(() => void this.sincronizza(true), 1500);
  }

  /** After the songs: send and read this member's own settings. Missing table (0020 not run): skipped. */
  private async sincronizzaMie(c: SupabaseClient) {
    if (!S.band) return false;
    const brani = await A.elencoBrani();
    const inBand = new Set(brani.filter((b) => b.remota).map((b) => b.id));
    const qui = new Set(brani.map((b) => b.id));
    const inviate = [...S.mieCoda];
    const e = await sincronizzaPersonali(S.mie, inviate, inBand, qui, remotoPersonali(c, S.band.userId));
    // Keep what changed meanwhile: still queued, and not overwritten by the account's copy.
    S.mieCoda = [...new Set([...e.coda, ...S.mieCoda.filter((id) => !inviate.includes(id)), ...this.duranteMie])];
    let nuove = false;
    for (const [id, p] of Object.entries(e.ricevute)) {
      if (this.duranteMie.has(id) || S.mieCoda.includes(id)) continue;
      if (JSON.stringify(S.mie[id] ?? {}) !== JSON.stringify(p)) { S.mie[id] = p; nuove = true; }
    }
    return nuove;
  }

  async entra(email: string, password: string): Promise<string | null> {
    try {
      const c = await client();
      const { data, error } = await c.auth.signInWithPassword({ email, password });
      if (error || !data.user) return 'Email o password non corrette.';
      const { data: io } = await c.from('plettro_membri').select('nome').eq('user_id', data.user.id).maybeSingle();
      if (!io) { await c.auth.signOut(); return 'Questo account non è tra i membri della band. Chiedi all’admin di aggiungerlo.'; }
      S.band = { userId: data.user.id, nome: (io as { nome: string }).nome };
      this.sessioneScaduta = false;
      salva();
      A.osserva.cambio = (t, id, el) => this.cambio(t, id, el);
      await this.sincronizza(true);
      return null;
    } catch {
      return 'Non riesco a raggiungere il canzoniere: controlla la rete e riprova.';
    }
  }

  async esci() {
    const n = S.coda.length + S.mieCoda.length;
    if (n && !confirm(`${n === 1 ? 'C’è 1 modifica' : `Ci sono ${n} modifiche`} non ancora inviate al canzoniere: uscendo si perdono. Uscire lo stesso?`)) return;
    try { await (await client()).auth.signOut(); } catch { /* offline: the local session is cleared anyway */ }
    try { localStorage.removeItem(CHIAVE_AUTH); } catch { /* ignore */ }
    A.osserva.cambio = null;
    await A.togliCopieBand();
    // Back to the sign-in screen; the local setlist list starts over if Supabase ever goes away.
    S.band = null; S.coda = []; S.bandNomi = {}; S.bandOra = 0; S.repertorio = []; S.bandAdmin = false;
    // Personal settings belong to the account: another member may sign in on this device.
    S.mie = {}; S.mieCoda = [];
    salva();
    this.disegna();
    this.aggiornato();
  }

  /** Send the queue, then mirror the database. `subito` skips the throttle used on focus. */
  sincronizza(subito = false): Promise<void> {
    if (!S.band) return Promise.resolve();
    if (this.inCorso) return this.inCorso;
    if (!subito && !S.coda.length && Date.now() - this.ultima < 15000) return Promise.resolve();
    this.ultima = Date.now();
    this.inCorso = (async () => {
      this.disegna('Aggiorno il canzoniere…');
      try {
        const c = await client();
        const { data } = await c.auth.getSession();
        if (!data.session) { this.sessioneScaduta = true; return; }
        this.sessioneScaduta = false;
        const { data: nomi } = await c.from('plettro_membri').select('user_id,nome');
        if (nomi?.length) S.bandNomi = Object.fromEntries((nomi as { user_id: string; nome: string }[]).map((m) => [m.user_id, m.nome]));
        // The band's admin restores versions and deletes anyone's notes (no column before 0021: not admin).
        const { data: io } = await c.from('plettro_membri').select('admin').eq('user_id', S.band?.userId ?? '').maybeSingle();
        S.bandAdmin = Boolean((io as { admin?: boolean } | null)?.admin);
        const e = await sincronizza(A.locale, remoto(c), S.coda);
        S.coda = e.coda;
        if (!e.inSospeso) S.bandOra = Date.now();
        const mie = !e.inSospeso && await this.sincronizzaMie(c).catch(() => false);
        if (e.ricevute || e.inviate || mie) this.aggiornato();
      } catch {
        // No network or the service is down: the queue stays and goes out later.
      } finally {
        for (const [t, id, el] of this.durante) S.coda = accoda(S.coda, t, id, el);
        this.duranteMie.clear();
        const altre = this.durante.length > 0;
        this.durante = [];
        salva();
        this.inCorso = null;
        this.disegna();
        if (altre) this.attesa = setTimeout(() => void this.sincronizza(true), 1500);
      }
    })();
    return this.inCorso;
  }

  /** Put every song and setlist that is only on this device into the songbook. */
  async caricaTutto() {
    for (const b of await A.elencoBrani()) if (!b.remota) S.coda = accoda(S.coda, 'b', b.id);
    for (const s of await A.elencoScalette()) if (!s.remota) S.coda = accoda(S.coda, 's', s.id);
    salva();
    await this.sincronizza(true);
  }

  disegna(inCorso?: string) {
    if (!bandConfigurata) return;
    if (!S.band) return;
    $('#c-dove').textContent = 'Canzoni e scalette sono nel canzoniere della band: le vedono e le modificano solo i membri. Questo telefono ne tiene una copia, per usarle anche senza rete.';
    $('#c-band-nome').textContent = S.band.nome;
    const n = S.coda.length + S.mieCoda.length;
    $('#c-band-stato').textContent = inCorso
      ?? (this.sessioneScaduta ? 'L’accesso è scaduto: esci e rientra per inviare le modifiche.'
        : n ? `${n === 1 ? '1 modifica da inviare' : `${n} modifiche da inviare`}: partono appena c’è rete.`
          : S.bandOra ? `Aggiornato alle ${ora(S.bandOra)}.` : '');
    void this.locali();
  }

  private async locali() {
    const b = (await A.elencoBrani()).filter((x) => !x.remota).length;
    const s = (await A.elencoScalette()).filter((x) => !x.remota).length;
    const bt = $<HTMLButtonElement>('#c-band-carica');
    bt.hidden = !S.band || (b === 0 && s === 0) || S.coda.length > 0;
    const parti = [b ? `${b} ${b === 1 ? 'canzone' : 'canzoni'}` : '', s ? `${s} ${s === 1 ? 'scaletta' : 'scalette'}` : ''].filter(Boolean).join(' e ');
    bt.textContent = `Carica nel canzoniere ${parti} solo su questo dispositivo`;
  }

  collega() {
    if (!bandConfigurata) return;
    $<HTMLFormElement>('#c-band-entra').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget as HTMLFormElement;
      const f = new FormData(form);
      const msg = $('#c-band-msg');
      const bt = $<HTMLButtonElement>('#c-band-entra button[type=submit]');
      bt.disabled = true;
      msg.textContent = 'Entro…';
      const errore = await this.entra(String(f.get('email') ?? '').trim(), String(f.get('password') ?? ''));
      bt.disabled = false;
      msg.textContent = errore ?? '';
      if (!errore) { form.reset(); this.disegna(); this.aggiornato(); }
    });
    $('#c-band-esci').addEventListener('click', () => void this.esci());
    $('#c-band-aggiorna').addEventListener('click', () => void this.sincronizza(true));
    $('#c-band-carica').addEventListener('click', () => void this.caricaTutto());
  }
}
