// Abre el tablero si el PC no responde. No guarda notas privadas, tokens ni cabeceras.
const CACHE = 'tablero-casco';
const PRIVADO = /\/api\/privada|\/api\/exportar|authorization/i;

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

async function poda(queda) {
  const c = await caches.open(CACHE);
  const keys = await c.keys();
  const vivos = new Set();
  if (queda) vivos.add(queda);
  else for (const k of keys) {
    const p = new URL(k.url).pathname;
    if (p.startsWith('/b/')) vivos.add(p.split('/')[2]);
  }
  if (!queda && vivos.size > 1) {
    const ultimo = [...vivos].pop();
    vivos.clear(); vivos.add(ultimo);
  }
  for (const k of keys) {
    const p = new URL(k.url).pathname;
    if (p.startsWith('/b/') && !vivos.has(p.split('/')[2])) await c.delete(k);
  }
}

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
        const c = await caches.open(CACHE); await c.put(q, r.clone());
        if (u.pathname.startsWith('/b/')) await poda(u.pathname.split('/')[2]);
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
