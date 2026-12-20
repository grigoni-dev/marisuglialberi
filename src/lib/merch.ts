// Merch booking: field rules shared by the API (server) and the form (browser).
// The site doesn't sell: people leave a name and a contact, the band keeps the item aside.

export type Prenotazione = { articolo: string; taglia: string | null; nome: string; contatto: string };
export type ErroriPrenotazione = Partial<Record<'articolo' | 'taglia' | 'nome' | 'contatto', string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^\+?[\d\s./-]{6,20}$/;
const INSTAGRAM = /^@?[a-z0-9._]{2,30}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How to reach someone back from what they typed: mail, phone or Instagram. */
export function tipoContatto(c: string): 'email' | 'telefono' | 'instagram' | null {
  if (EMAIL.test(c)) return 'email';
  if (TELEFONO.test(c) && c.replace(/\D/g, '').length >= 6) return 'telefono';
  if (INSTAGRAM.test(c)) return 'instagram';
  return null;
}

/** `taglie` are the sizes of the chosen item (null = one size). */
export function validaPrenotazione(c: Record<string, string | undefined>, taglie: string[] | null):
  | { ok: true; prenotazione: Prenotazione }
  | { ok: false; errori: ErroriPrenotazione } {
  const t = (k: string) => (c[k] ?? '').trim();
  const errori: ErroriPrenotazione = {};

  const articolo = t('articolo');
  if (!UUID.test(articolo)) errori.articolo = 'Questo articolo non c\'è più.';

  const taglia = t('taglia') || null;
  if (taglie && taglie.length > 0 && (!taglia || !taglie.includes(taglia))) errori.taglia = 'Scegli la taglia.';

  const nome = t('nome');
  if (nome.length < 2) errori.nome = 'Come ti chiami?';
  else if (nome.length > 80) errori.nome = 'Il nome è troppo lungo.';

  const contatto = t('contatto');
  if (!tipoContatto(contatto)) errori.contatto = 'Lasciaci Instagram, telefono o email per scriverti.';

  if (Object.keys(errori).length) return { ok: false, errori };
  return { ok: true, prenotazione: { articolo, taglia: taglie?.length ? taglia : null, nome, contatto } };
}
