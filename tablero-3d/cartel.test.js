// node --test : el doble toque en el nombre de una columna acerca, y el siguiente devuelve la vista.
const test = require('node:test'), ok = require('node:assert/strict');
let C;
test.before(async () => { C = await import('./cartel.js'); });
function monta() {
  let v = { zoom: 1 }; const hecho = [], c = C.crearCartel({ acerca(n) { hecho.push(n); v = { zoom: 3, n }; }, donde: () => ({ ...v }), repon(x) { hecho.push('vuelve'); v = x; }, uno: () => hecho.push('uno') });
  let t = 0; return { hecho, get v() { return v; }, pon(x) { v = x; }, dos(n) { t += 2000; c.toca(n, { x: 5, y: 5, t }); c.toca(n, { x: 9, y: 5, t: t + 200 }); }, toca(n, x, dt) { t += dt; c.toca(n, { x, y: 5, t }); } };
}
test('dos toques acercan y otros dos vuelven', () => { const m = monta(); m.dos('mine'); m.dos('mine'); ok.deepEqual(m.hecho, ['mine', 'vuelve']); ok.deepEqual(m.v, { zoom: 1 }); });
test('de una columna a otra, y la vuelta es a la vista del principio', () => { const m = monta(); m.dos('mine'); m.dos('done'); m.dos('done'); ok.deepEqual(m.hecho, ['mine', 'done', 'vuelve']); ok.deepEqual(m.v, { zoom: 1 }); });
test('si el dueño movió la cámara, acerca otra vez y vuelve a lo suyo', () => { const m = monta(); m.dos('mine'); m.pon({ zoom: 2 }); m.dos('mine'); m.dos('mine'); ok.deepEqual(m.hecho, ['mine', 'mine', 'vuelve']); ok.deepEqual(m.v, { zoom: 2 }); });
test('ni lentos, ni lejos, ni en dos nombres distintos', async () => {
  const m = monta(); m.toca('mine', 5, 1000); m.toca('mine', 5, 500); m.toca('mine', 80, 100); m.toca('done', 80, 100); ok.deepEqual(m.hecho, []);
  await new Promise(r => setTimeout(r, C.DOBLE + 60)); ok.deepEqual(m.hecho, ['uno']);
});
test('solo cuenta el texto del rótulo', () => {
  const l = [{ n: 'mine', x0: 0, x1: 4, z: 1 }];
  ok.equal(C.bajo(l, { x: 2, z: 1.4 }), 'mine'); ok.equal(C.bajo(l, { x: 6, z: 1 }), ''); ok.equal(C.bajo(l, { x: 4.2, z: 1.6 }, .3), 'mine'); ok.equal(C.bajo(l, null), '');
});
