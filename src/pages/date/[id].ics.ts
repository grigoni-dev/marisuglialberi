import type { APIRoute } from 'astro';
import { concerto } from '../../lib/date';
import { corpoIcs } from '../../lib/calendario';

export const prerender = false;

/**
 * "Add to calendar": one gig as an .ics file. Served inline, so iPhone and computers open it
 * straight in the calendar ("Aggiungi evento") instead of saving it in Downloads.
 */
export const GET: APIRoute = async ({ params, site }) => {
  const c = await concerto(params.id ?? '');
  if (!c) return new Response('Data non trovata', { status: 404 });
  return new Response(corpoIcs(c, site!.href), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="mari-sugli-alberi-${c.data}.ics"`,
      'Cache-Control': 'public, s-maxage=300',
    },
  });
};
