// node --test : la copia del aparato no lleva rutas ni notas privadas, y la edad se dice.
const test = require('node:test'), ok = require('node:assert/strict');

test('limpia rutas y deja las tareas', async () => {
  const { limpiaEstado, edad, admite } = await import('./fuera.js');
  const s = limpiaEstado({ root: '/tmp/secreto', claudeFolder: '/tmp/c', tasks: [{ file: 'A.md', title: 'A', path: '/tmp/secreto/A.md', next: 'x' }] });
  ok.equal(s.root, undefined); ok.equal(s.tasks[0].path, undefined); ok.equal(s.tasks[0].next, 'x');
  ok.equal(edad(1e12, 1e12 + 120000), 'hace 2 min');
  ok.equal(admite('/api/task'), true); ok.equal(admite('/api/privada'), false); ok.equal(admite('/api/enviar'), false);
});

test('el service worker no guarda lo privado', () => {
  const fs = require('fs'), path = require('path');
  const s = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  ok.match(s, /privada/); ok.match(s, /authorization/i); ok.match(s, /502/);
  ok.doesNotMatch(s, /\/api\/state/);
  ok.match(s, /poda/);
});

test('dos envíos a la vez no se saltan un cambio de la cola', async () => {
  const store = new Map();
  globalThis.indexedDB = {
    open() {
      const r = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      queueMicrotask(() => {
        r.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          transaction() {
            return { objectStore() { return {
              get(k) { const t = {}; queueMicrotask(() => { t.result = store.get(k); t.onsuccess?.(); }); return t; },
              put(v, k) { const t = {}; queueMicrotask(() => { store.set(k, v); t.onsuccess?.(); }); return t; },
              delete(k) { const t = {}; queueMicrotask(() => { store.delete(k); t.onsuccess?.(); }); return t; },
            }; } };
          },
        };
        r.onsuccess?.();
      });
      return r;
    },
  };
  globalThis.navigator = { serviceWorker: { register: async () => {} } };
  globalThis.document = { querySelector: () => null };
  const enviados = [];
  globalThis.fetch = async (url, opt) => {
    enviados.push(JSON.parse(opt.body).file);
    await new Promise(r => setTimeout(r, 30));
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const { crearFuera } = await import('./fuera.js');
  const fuera = crearFuera({ conexion: { hay: false, corta() {}, bien() { return false; } }, say() {} });
  await fuera.listo;
  await fuera.encola('/api/task', { file: 'Demo 02.md', set: { next: 'uno' }, idem: 'a' });
  await fuera.encola('/api/task', { file: 'Demo 03.md', set: { next: 'dos' }, idem: 'b' });
  const [a, b] = await Promise.all([fuera.vacia(), fuera.vacia()]);
  ok.equal(a, true); ok.equal(b, true);
  ok.deepEqual(enviados, ['Demo 02.md', 'Demo 03.md']);
  ok.equal(fuera.pendientes, 0);
});
