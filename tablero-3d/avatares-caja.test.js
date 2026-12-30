// node --test : un avatar por bot en la caja, no uno por IA, y sitios para varios.
const test = require('node:test'), ok = require('node:assert/strict');

test.before(async () => { Object.assign(globalThis, await import('./avatares-caja.js')); });

const quien = c => ({ id: c.id, ia: c.ia, nombre: c.title, piel: c.ia });

test('dos bots de la misma IA salen los dos, no uno solo', () => {
  const t = { status: 'active' };
  const a = { id: 'g1', ia: 'Grok', title: 'Caine', puente: 'Claude' };
  const b = { id: 'g2', ia: 'Grok', title: 'Pixel' };
  const l = quienesEnCaja(t, { curran: () => [a, b], open: () => [], quien, dirige: c => !!c.puente });
  ok.deepEqual(l.map(x => x.id), ['g1', 'g2']);
  ok.equal(l[0].puente, true);
});

test('Grok con puente y Claude que trabaja: dos avatares', () => {
  const t = { status: 'active' };
  const g = { id: 'g1', ia: 'Grok', title: 'Caine', puente: 'Claude', firma: '2026-12-30T10:00' };
  const c = { id: 'local_1', ia: 'Claude', title: 'Ada', working: true };
  const l = quienesEnCaja(t, { curran: () => [g, c], open: () => [c], quien, dirige: x => x.ia === 'Grok' && !!x.puente });
  ok.equal(l.length, 2);
  ok.deepEqual(l.map(x => x.ia).sort(), ['Claude', 'Grok']);
});

test('la firma y el mismo chat no se duplican', () => {
  const c = { id: 'local_1', ia: 'Claude', title: 'Ada' };
  const l = quienesEnCaja({ status: 'active' }, { curran: () => [c, c], open: () => [], quien });
  ok.equal(l.length, 1);
});

test('en Hecho no hay avatares; un chat que pregunta sí sale', () => {
  ok.deepEqual(quienesEnCaja({ status: 'done' }, { curran: () => [{ id: 'a', ia: 'Claude' }], open: () => [], quien }), []);
  const ask = { id: 'c2', ia: 'Cursor', title: 'Bea', asks: '¿Sigo?' };
  const l = quienesEnCaja({ status: 'active' }, { curran: () => [], open: () => [ask], quien });
  ok.equal(l.length, 1); ok.equal(l[0].estado, 'pregunta');
});

test('sitios: 1, 2, 6 y 8 caben; el recorte deja +N a partir de 9', () => {
  ok.equal(lugares(1).length, 1); ok.equal(lugares(2).length, 2); ok.equal(lugares(6).length, 6); ok.equal(lugares(8).length, 8);
  const seis = lugares(6);
  ok.ok(seis.every((p, i) => seis.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i), 'cada uno en su sitio');
  for (const n of [2, 6, 8]) for (const [x, z] of lugares(n)) ok.ok(Math.abs(x) >= 1.4 || Math.abs(z) >= 1.02, 'fuera de la cara');
  ok.ok(lugares(6)[0][2] > .5, 'con varios, algo más grandes');
  ok.ok(Math.max(...lugares(6).map(p => Math.hypot(p[0], p[1]))) < 1.9, 'más juntos que antes');
  const r = recorte(Array.from({ length: 11 }, (_, i) => i));
  ok.equal(r.visibles.length, 8); ok.equal(r.extra, 3);
  ok.equal(recorte([1, 2]).extra, 0);
  ok.equal(recorte(Array.from({ length: 6 }, (_, i) => i)).extra, 0);
});

test('con varios en la caja, el nombre solo si se señala', () => {
  ok.equal(nombreVisible({ enCaja: 2, hover: false, zoomCerca: true }), false);
  ok.equal(nombreVisible({ enCaja: 6, hover: true, zoomCerca: true }), true);
  ok.equal(nombreVisible({ enCaja: 1, hover: false, zoomCerca: true }), true);
});

test('una IA caída no pone avatar', () => {
  const l = quienesEnCaja({ status: 'active' }, { curran: () => [{ id: 'a', ia: 'Claude', title: 'Ada' }], open: () => [], quien, caida: ia => ia === 'Claude' });
  ok.equal(l.length, 0);
});

test('el taller del worker carga avatares-caja antes que avatares', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, 'avatares.js'), 'utf8');
  const m = src.match(/for \(const n of \[([^\]]+)\]/);
  ok.ok(m, 'lista de traeFuentes');
  const lista = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  ok.ok(lista.includes('avatares-caja'), 'avatares-caja en el taller');
  ok.ok(lista.indexOf('avatares-caja') < lista.indexOf('avatares'), 'antes de avatares');
});
