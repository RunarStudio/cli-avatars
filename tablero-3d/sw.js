// Abre el tablero si el PC no responde. No guarda notas privadas, tokens ni cabeceras.
const CACHE = 'tablero-casco';
const PRIVADO = /\/api\/privada|\/api\/exportar|authorization/i;

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

function caido(r) { return !r || r.status === 502 || r.status === 503 || r.status === 504; }

self.addEventListener('fetch', e => {
  const q = e.request;
  if (q.method !== 'GET') return;
  const u = new URL(q.url);
  if (u.origin !== location.origin) return;
  if (PRIVADO.test(u.pathname) || q.headers.get('authorization')) return;
  if (u.pathname === '/api/avisos' || (q.headers.get('accept') || '').includes('text/event-stream')) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(q);
      if (caido(r)) throw new Error('caido');
      if (r.ok && (u.pathname === '/' || u.pathname === '/sw.js' || u.pathname.startsWith('/b/') || /\.(js|css|png|webp|webmanifest)$/.test(u.pathname))) {
        const c = await caches.open(CACHE); c.put(q, r.clone());
      }
      return r;
    } catch {
      const c = await caches.open(CACHE);
      const hit = await c.match(q) || (q.mode === 'navigate' ? await c.match('/') : null);
      if (hit) { const h = new Headers(hit.headers); h.set('X-Tablero-Copia', '1'); return new Response(hit.body, { status: hit.status, headers: h }); }
      return new Response('Sin conexión con el PC', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
