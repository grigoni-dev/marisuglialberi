import type { APIRoute } from 'astro';
import { supabasePubblico, supabaseServizio } from '../../lib/supabase';
import { entroIlLimite, impronta } from '../../lib/limiti';

export const prerender = false;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** "Chiedicela": a song someone would like us to play. Only the text is stored. */
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!supabasePubblico()) return json(503, { errore: 'non-attivo' });
  const corpo = await request.json().catch(() => null);
  const testo = String(corpo?.testo ?? '').replace(/\s+/g, ' ').trim();
  if (testo.length < 2 || testo.length > 120) return json(422, { errore: 'testo' });

  if (!(await entroIlLimite(`canzone:${await impronta(request, clientAddress)}`, 10, 3600))) return json(429, { errore: 'troppe' });

  const { error } = await supabaseServizio().from('canzoni_richieste').insert({ testo });
  if (error) {
    console.error('canzoni_richieste', error);
    return json(502, { errore: 'salvataggio' });
  }
  return json(200, { ok: true });
};
