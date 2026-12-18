// Plettro service worker, scope /plettro/: the app keeps working offline on stage.
// The page is fetched network-first (updates arrive as soon as there's signal);
// hashed assets it uses (/_astro/…) and Plettro's own files are cache-first.
// Songs live in IndexedDB, not here.
const CACHE = 'plettro-v2';
const PAGINA = '/plettro/';

async function precarica() {
  const cache = await caches.open(CACHE);
  const risposta = await fetch(PAGINA, { cache: 'no-cache' });
  if (!risposta.ok) return;
  await cache.put(PAGINA, risposta.clone());
  const html = await risposta.text();
  const risorse = [...html.matchAll(/(?:href|src)="(\/(?:_astro|plettro)\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all([...new Set(risorse)].map((u) => cache.add(u).catch(() => undefined)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(precarica().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('plettro-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate' && url.pathname.startsWith('/plettro')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const r = await fetch(req);
        if (r.ok) await cache.put(PAGINA, r.clone());
        return r;
      } catch {
        return (await cache.match(PAGINA)) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/plettro/')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const c = await cache.match(req);
      if (c) return c;
      const r = await fetch(req);
      if (r.ok && url.pathname !== '/plettro/sw.js') await cache.put(req, r.clone());
      return r;
    })());
  }
});

// The page sends the resources it already loaded (fonts, JS chunks) so they're cached from the first visit.
self.addEventListener('message', (e) => {
  if (e.data?.tipo !== 'precarica' || !Array.isArray(e.data.risorse)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const u of e.data.risorse) {
      const url = new URL(u, location.origin);
      if (url.origin !== location.origin || !/^\/(_astro|plettro)\//.test(url.pathname) || url.pathname === '/plettro/sw.js') continue;
      if (!(await cache.match(url.pathname))) await cache.add(url.pathname).catch(() => undefined);
    }
  })());
});
