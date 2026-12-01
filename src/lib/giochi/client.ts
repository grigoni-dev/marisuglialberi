// Browser side of the games: start token, score submission, leaderboards, remembered nickname.
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from 'astro:env/client';

export type Gioco = 'tequila' | 'ritardo' | 'caddy';
export type Riga = { nome: string; punti: number; personaggio: string | null };

export async function iniziaPartita(gioco: Gioco): Promise<string | null> {
  try {
    const r = await fetch('/api/gioco/inizio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gioco }) });
    return r.ok ? (await r.json()).gettone : null;
  } catch {
    return null;
  }
}

export async function inviaPunteggio(d: { gettone: string; nome: string; punti: number; personaggio?: string; instagram?: string }) {
  try {
    const r = await fetch('/api/gioco/punteggio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
    const body = await r.json().catch(() => ({}));
    return r.ok ? { ok: true as const } : { ok: false as const, errore: String(body.errore ?? 'invio') };
  } catch {
    return { ok: false as const, errore: 'rete' };
  }
}

export type Periodo = 'gara' | 'precedente' | 'sempre';

export async function classifica(gioco: Gioco, periodo: Periodo, quanti = 10): Promise<Riga[]> {
  if (!PUBLIC_SUPABASE_URL || !PUBLIC_SUPABASE_ANON_KEY) return [];
  try {
    const url = `${PUBLIC_SUPABASE_URL}/rest/v1/rpc/classifica?p_gioco=${gioco}&p_periodo=${periodo}&order=punti.desc,quando.asc&limit=${quanti}`;
    const r = await fetch(url, { headers: { apikey: PUBLIC_SUPABASE_ANON_KEY } });
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

/** Who won the last closed race (nickname and points only). */
export async function ultimoVincitore(): Promise<{ gioco: Gioco; nome: string; punti: number } | null> {
  if (!PUBLIC_SUPABASE_URL || !PUBLIC_SUPABASE_ANON_KEY) return null;
  try {
    const r = await fetch(`${PUBLIC_SUPABASE_URL}/rest/v1/rpc/ultimo_vincitore`, { headers: { apikey: PUBLIC_SUPABASE_ANON_KEY } });
    const [v] = r.ok ? await r.json() : [];
    return v ?? null;
  } catch {
    return null;
  }
}

export type Gara = { gara: 'corrente' | 'precedente'; inizio: string | null; fine: string | null; gioco: Gioco; manuale?: boolean | null; live_data: string | null; live_citta: string | null; live_locale: string | null };

/** The current round (and the previous one): from one public gig to the next, on one game only. */
export async function gare(): Promise<{ corrente: Gara | null; precedente: Gara | null }> {
  if (!PUBLIC_SUPABASE_URL || !PUBLIC_SUPABASE_ANON_KEY) return { corrente: null, precedente: null };
  try {
    const r = await fetch(`${PUBLIC_SUPABASE_URL}/rest/v1/rpc/gare`, { headers: { apikey: PUBLIC_SUPABASE_ANON_KEY } });
    const righe: Gara[] = r.ok ? await r.json() : [];
    return { corrente: righe.find((g) => g.gara === 'corrente') ?? null, precedente: righe.find((g) => g.gara === 'precedente') ?? null };
  } catch {
    return { corrente: null, precedente: null };
  }
}

export const NOMI_GIOCHI: Record<Gioco, string> = {
  tequila: '3 tequila sul palco, grazie',
  ritardo: 'Arrivo comunque in ritardo',
  caddy: 'In Caddy fino in Toscana',
};

const giorno = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

/** "La gara si chiude all'inizio del live di giovedì 11 dicembre a Salgareda." (or, when the band set the end by hand, the day and time) */
export function testoChiusura(g: Gara | null) {
  if (g?.manuale && g.fine) {
    const d = new Date(g.fine);
    const quando = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });
    const ora = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }).replace(':', '.');
    return `La gara si chiude ${quando} alle ${ora}.`;
  }
  if (!g?.live_data) return 'La gara si chiude al prossimo live (data da annunciare).';
  const dove = g.live_citta ? ` a ${g.live_citta.replace(/\s*\([^)]*\)/, '').split(',')[0]}` : '';
  return `La gara si chiude all'inizio del live di ${giorno(g.live_data)}${dove}.`;
}

const CHIAVE = 'msa-soprannome';
export const nomeSalvato = () => { try { return localStorage.getItem(CHIAVE) ?? ''; } catch { return ''; } };
export const salvaNome = (n: string) => { try { localStorage.setItem(CHIAVE, n); } catch { /* private mode */ } };
// The Instagram handle is remembered on the device too, so it isn't typed at every game.
const CHIAVE_IG = 'msa-instagram';
export const igSalvato = () => { try { return localStorage.getItem(CHIAVE_IG) ?? ''; } catch { return ''; } };
export const salvaIg = (n: string) => { try { if (n) localStorage.setItem(CHIAVE_IG, n); else localStorage.removeItem(CHIAVE_IG); } catch { /* private mode */ } };

export const MESSAGGI_ERRORE: Record<string, string> = {
  nome: 'Soprannome non valido: da 2 a 16 caratteri, niente parolacce.',
  instagram: 'Il nome Instagram non sembra giusto: solo lettere, numeri, punti e trattini bassi.',
  punti: 'Questo punteggio non ci torna. Gioca pulito!',
  durata: 'Partita troppo corta per entrare in classifica.',
  scaduta: 'Partita troppo lunga: la classifica accetta partite fino a 6 ore.',
  troppe: 'Troppe partite di fila: riprova tra un po\'.',
  'non-attivo': 'La classifica non è ancora attiva.',
  rete: 'Manca la connessione: riprova.',
};

/** Fills a leaderboard list (ol) with rows. */
export function disegnaClassifica(ol: HTMLElement, righe: Riga[], unita: string, evidenzia?: string) {
  ol.replaceChildren();
  if (!righe.length) {
    ol.append(Object.assign(document.createElement('li'), { className: 'vuota', textContent: 'Nessuno ancora: il primo posto è libero.' }));
    return;
  }
  righe.forEach((r, i) => {
    const li = document.createElement('li');
    if (evidenzia && r.nome.toLowerCase() === evidenzia.toLowerCase()) li.className = 'tu';
    li.append(
      Object.assign(document.createElement('span'), { className: 'pos', textContent: String(i + 1) }),
      Object.assign(document.createElement('span'), { className: 'chi', textContent: r.nome }),
      Object.assign(document.createElement('span'), { className: 'quanti', textContent: `${r.punti.toLocaleString('it-IT')} ${unita}` }),
    );
    ol.append(li);
  });
}
