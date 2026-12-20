import type { APIRoute } from 'astro';
import { supabasePubblico, supabaseServizio } from '../../lib/supabase';
import { destinatarioNotifiche, inviaEmail } from '../../lib/email';
import { entroIlLimite, impronta } from '../../lib/limiti';
import { tipoContatto, validaPrenotazione } from '../../lib/merch';

export const prerender = false;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Merch booking from /merch: saved in Supabase and mailed to the band. Nothing is sold here. */
export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const vuoleJson = (request.headers.get('accept') || '').includes('application/json');
  let campi: Record<string, string> = {};
  const fine = (status: number, body: Record<string, unknown>) => {
    if (vuoleJson) return json(status, body);
    // No-JS fallback: back to the item, with the thanks or the error.
    const id = /^[0-9a-f-]{36}$/i.test(campi.articolo ?? '') ? campi.articolo : '';
    const q = status === 200 ? `prenotato=${id}` : `prenota=${id}&errore=${body.errore ?? 'invio'}`;
    return redirect(`/merch?${q}${id ? `#articolo-${id}` : ''}`, 303);
  };

  try {
    const form = await request.formData();
    campi = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  } catch {
    return fine(400, { errore: 'formato' });
  }

  // Honeypot: real people leave it empty. Pretend success to bots.
  if (campi.sito_web) return fine(200, { ok: true });

  const sb = supabasePubblico();
  if (!sb) return fine(503, { errore: 'non-attivo' });

  // The item must be on the site and still available; its sizes decide what's valid.
  const { data: articolo } = /^[0-9a-f-]{36}$/i.test(campi.articolo ?? '')
    ? await sb.from('merch').select('id,nome,taglie,esaurito').eq('id', campi.articolo).eq('pubblicato', true).maybeSingle()
    : { data: null };
  if (!articolo || articolo.esaurito) return fine(422, { errore: 'campi', campi: { articolo: 'Questo articolo non c\'è più.' } });

  const esito = validaPrenotazione(campi, articolo.taglie);
  if (!esito.ok) return fine(422, { errore: 'campi', campi: esito.errori });
  const p = esito.prenotazione;

  if (!(await entroIlLimite(`merch:${await impronta(request, clientAddress)}`, 10, 3600))) return fine(429, { errore: 'troppe' });

  const { error } = await supabaseServizio().from('merch_prenotazioni').insert({
    merch_id: articolo.id,
    articolo: articolo.nome,
    taglia: p.taglia,
    nome: p.nome,
    contatto: p.contatto,
  });
  if (error) {
    console.error('merch_prenotazioni', error);
    return fine(502, { errore: 'salvataggio' });
  }

  // The panel is the source of truth; the email is just a heads-up.
  const destinatario = destinatarioNotifiche();
  if (destinatario) {
    const quale = `${articolo.nome}${p.taglia ? `, taglia ${p.taglia}` : ''}`;
    try {
      await inviaEmail({
        to: destinatario,
        subject: `Merch prenotato: ${quale}`,
        text: [
          'Nuova prenotazione dal sito.',
          '',
          `Cosa: ${quale}`,
          `Chi: ${p.nome}`,
          `Contatto: ${p.contatto}`,
          '',
          'Mettetelo da parte e scrivetegli. La trovate anche nel pannello, scheda Merch.',
        ].join('\n'),
        replyTo: tipoContatto(p.contatto) === 'email' ? p.contatto : undefined,
      });
    } catch (e) {
      console.error('email prenotazione merch', e);
    }
  }

  return fine(200, { ok: true });
};
