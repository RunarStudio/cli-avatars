// Copia de las tareas en este aparato, cola de cambios y reconexión. Sin notas privadas ni tokens.
const CLAVE = 'tablero-fuera', COLA = 'tablero-cola';
const QUITA = ['path', 'root', 'claudeFolder'];

export const admite = url => /^\/api\/(task|new|text|firma|iteracion|archivar|renombrar|duplicar|contestada|notanueva|nota)$/.test(url);

export function limpiaEstado(s) {
  if (!s || typeof s !== 'object') return null;
  const o = { ...s };
  for (const k of QUITA) delete o[k];
  if (Array.isArray(o.tasks)) o.tasks = o.tasks.map(t => { const x = { ...t }; delete x.path; return x; });
  return o;
}

export function edad(ms, ahora = Date.now()) {
  const s = Math.max(0, Math.round((ahora - ms) / 1000));
  if (s < 90) return 'hace un momento';
  if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
  if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h';
  return 'hace ' + Math.round(s / 86400) + ' días';
}

function abre() {
  return new Promise((si, no) => {
    const r = indexedDB.open('tablero-fuera', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('k')) d.createObjectStore('k'); };
    r.onsuccess = () => si(r.result); r.onerror = () => no(r.error);
  });
}
async function lee(k) {
  const d = await abre();
  return new Promise((si, no) => { const t = d.transaction('k').objectStore('k').get(k); t.onsuccess = () => si(t.result); t.onerror = () => no(t.error); });
}
async function pon(k, v) {
  const d = await abre();
  return new Promise((si, no) => { const t = d.transaction('k', 'readwrite').objectStore('k').put(v, k); t.onsuccess = () => si(); t.onerror = () => no(t.error); });
}
async function borra(k) {
  const d = await abre();
  return new Promise((si, no) => { const t = d.transaction('k', 'readwrite').objectStore('k').delete(k); t.onsuccess = () => si(); t.onerror = () => no(t.error); });
}

export function crearFuera({ conexion, say, load }) {
  let copia = null, cola = [], conflicto = '', vaciando = null;
  const listo = (async () => {
    try { copia = await lee(CLAVE) || null; cola = await lee(COLA) || []; } catch { copia = null; cola = []; }
    pinta();
  })();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  function pinta() {
    const el = document.querySelector('#caida'); if (!el) return;
    let marca = el.querySelector('#fuera-marca');
    if (!marca) { marca = document.createElement('span'); marca.id = 'fuera-marca'; el.append(marca); }
    const partes = [];
    if (copia?.cuando && conexion.hay) partes.push('Copia de ' + edad(copia.cuando));
    if (cola.length) partes.push(cola.length === 1 ? '1 cambio pendiente' : cola.length + ' cambios pendientes');
    if (conflicto) partes.push(conflicto);
    marca.textContent = partes.join(' · ');
    marca.hidden = !partes.length;
  }

  async function guardaEstado(s) {
    const limpio = limpiaEstado(s); if (!limpio?.tasks) return;
    copia = { cuando: Date.now(), estado: limpio };
    try { await pon(CLAVE, copia); } catch {}
  }

  async function guardaCola() { try { await pon(COLA, cola); } catch {} pinta(); }

  function aplica(estado) {
    const s = limpiaEstado(estado); if (!s) return null;
    for (const c of cola) {
      if (c.url === '/api/task' && c.body?.file && c.body.set) {
        const t = s.tasks.find(x => x.file === c.body.file); if (!t) continue;
        const F = { status: 'status', toca: 'toca', priority: 'priority', next: 'next', due: 'due' };
        for (const k in c.body.set) t[F[k] || k] = c.body.set[k];
      }
    }
    return s;
  }

  const api = {
    listo,
    get pendientes() { return cola.length; },
    get copia() { return copia; },
    async recuerda(txt) { try { await guardaEstado(JSON.parse(txt)); } catch {} pinta(); },
    async rescata() {
      await listo; if (!copia?.estado) return null;
      conexion.corta(); pinta();
      return JSON.stringify(aplica(copia.estado));
    },
    async conCola(txt) {
      await listo;
      try { return JSON.stringify(aplica(JSON.parse(txt))); } catch { return txt; }
    },
    async encola(url, body) {
      await listo;
      cola.push({ url, body, t: Date.now() });
      await guardaCola();
      conexion.corta(); pinta();
      return { pendiente: true, prev: body.expect || {} };
    },
    async vacia() {
      if (vaciando) return vaciando;
      vaciando = (async () => {
        await listo; if (!cola.length || conflicto) return false;
        while (cola.length) {
          const c = cola[0];
          let r, j = {};
          try {
            r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': c.body.idem || '' }, body: JSON.stringify(c.body) });
            if (r.status === 502 || r.status === 503 || r.status === 504) return false;
            j = await r.json().catch(() => ({}));
          } catch { return false; }
          if (r.status === 409) { conflicto = 'Un cambio pendiente choca con lo que hay ahora en el PC. No se ha pisado.'; pinta(); say?.(conflicto, [], 8000); return false; }
          if (!r.ok) { conflicto = j.error || 'No se pudo enviar un cambio pendiente.'; pinta(); return false; }
          cola.shift(); await guardaCola();
        }
        conflicto = ''; pinta(); return true;
      })().finally(() => { vaciando = null; });
      return vaciando;
    },
    async borra() {
      copia = null; cola = []; conflicto = '';
      try { await borra(CLAVE); await borra(COLA); } catch {}
      try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch {}
      pinta();
    },
    parte: {
      html: '<section id="fuera"><h3>Copia en este aparato</h3><p>Si el PC no responde, el teléfono enseña la última copia de las tareas, marcada con su edad. Las notas privadas y las claves no se guardan. Los cambios hechos sin conexión se envían al volver.</p><p role="status" id="fuera-estado"></p><button type="button" id="fuera-borra">Borrar la copia y la cola</button></section>',
      lista() {
        const b = document.querySelector('#fuera-borra'), p = document.querySelector('#fuera-estado');
        const di = () => { if (p) p.textContent = (copia ? 'Copia de ' + edad(copia.cuando) + '. ' : 'No hay copia. ') + (cola.length ? cola.length + ' en cola.' : 'Nada en cola.'); };
        di();
        if (b) b.onclick = async () => { await api.borra(); di(); say?.('Copia y cola borradas de este aparato.', [], 4000); };
      },
    },
    pinta,
  };
  return api;
}
