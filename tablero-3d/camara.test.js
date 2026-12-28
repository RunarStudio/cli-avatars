// node --test : cómo vuela la cámara de un sitio a otro.
const test = require('node:test'), ok = require('node:assert/strict');
const nueva = async () => { const { crearCamara } = await import('./camara.js'), view = { az: 0, el: 1, dist: 40, x: 0, z: 0 }, V = { az: 0, el: 1, zoom: 1, cx: 0, cz: 0 }, g = () => ({ dist: 40 / V.zoom, x: V.cx, z: V.cz }), c = crearCamara(view); c.paso(V, g(), .016, false); return { c, view, V, anda: s => { const l = []; for (let t = 0; t < s; t += 1 / 60) { c.paso(V, g(), 1 / 60, false); l.push(view.x); } return l; } }; };
test('sale despacio, frena suave, no se pasa y tarda cerca de medio segundo', async () => {
  const { c, V, view, anda } = await nueva(); V.cx = 10; const l = anda(1.2), pasos = l.map((x, i) => x - (l[i - 1] ?? 0)), punta = Math.max(...pasos);
  ok.ok(pasos[0] < punta * .1); ok.ok(pasos.every(p => p > -1e-9)); ok.ok(Math.max(...l) <= 10 + 1e-9); const t = l.findIndex(x => x > 9.99) / 60; ok.ok(t > .35 && t < .7, String(t)); ok.equal(view.x, 10); ok.equal(c.vuela, false);
});
test('lejos tarda algo más, sin pasar de 0,8 s', async () => {
  const { dura } = await import('./camara.js'), a = { az: 0, el: 1, dist: Math.log(20), x: 0, z: 0 }; ok.ok(dura(a, { ...a, x: 30 }) > dura(a, { ...a, x: 3 })); ok.ok(dura(a, { ...a, x: 500 }) <= .8);
});
test('un segundo salto a medio camino sigue desde donde está, sin tirón y sin pasarse', async () => {
  for (const otro of [25, 6, -5]) { const { V, view, anda } = await nueva(); V.cx = 10; const l = anda(.25), v = l.at(-1) - l.at(-2); V.cx = otro; const m = anda(1.5); ok.ok(Math.abs(m[0] - l.at(-1) - v) < v * .25, 'tirón hacia ' + otro); ok.ok(Math.abs(view.x - otro) < 1e-6); if (otro > 5) ok.ok(Math.max(...m) <= otro + 1e-6, 'se pasa de ' + otro); }
});
test('la mano corta el vuelo en el acto', async () => {
  const { c, V, view, anda } = await nueva(); V.cx = 10; anda(.2); V.cx = view.x; c.mano(V); const x = view.x; anda(.3); ok.equal(c.vuela, false); ok.ok(Math.abs(view.x - x) < 1e-6);
});
test('en quietas llega de golpe', async () => { const { crearCamara } = await import('./camara.js'), view = { az: 0, el: 1, dist: 40, x: 0, z: 0 }, c = crearCamara(view); c.paso({ az: 0, el: 1, zoom: 2, cx: 9, cz: 0 }, { dist: 20, x: 9, z: 0 }, .016, true); ok.equal(view.x, 9); ok.equal(view.dist, 20); });
