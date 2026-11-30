import type { APIRoute } from 'astro';

export const prerender = false;

/**
 * YouTube preview image, served from our own domain: the visitor's browser never talks to
 * Google until they choose to load the player. Cached at the edge for a week.
 */
export const GET: APIRoute = async ({ params }) => {
  const id = params.id ?? '';
  if (!/^[\w-]{11}$/.test(id)) return new Response('no', { status: 400 });
  const r = await fetch(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`).catch(() => null);
  if (!r?.ok) return new Response('no', { status: 404, headers: { 'Cache-Control': 'public, s-maxage=3600' } });
  return new Response(r.body, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
    },
  });
};
