// node --test : cuándo crece un piso nuevo y cómo acaba.
const test = require('node:test'), ok = require('node:assert/strict');
const con = n => ({ cima: { position: { y: 0 } }, pisos: Array.from({ length: n }, (_, i) => ({ position: { y: i * .2 }, scale: { y: 1 } })) });
const carga = async () => ({ ...await import('./pisos.js'), ...await import('./movimiento.js') });
test('solo crece si hay más pisos de los ya vistos y lo dicen las notas', async () => {
  const { cuenta, lee, mov } = await carga(), b = { v: con(2) }, ve = (n, f = () => cuenta(b, 0)) => { b.v = con(n); b.crece = null; f(); return !!b.crece; }, notas = () => lee(true, () => cuenta(b, 0), 1);
  lee(true, () => {}, 0); lee(true, () => cuenta(b, 0), 1); ok.equal(!!b.crece, false, 'la primera vez que se ve'); ok.equal(ve(2, notas), false, 'caja rehecha'); ok.equal(ve(3, notas), true); ok.equal(ve(1, notas), false, 'si baja, cambia sin más');
  ok.equal(ve(3), false, 'si no viene de las notas'); ok.equal(ve(4, () => lee(true, () => cuenta(b, 0), 36e5)), false, 'al volver'); for (const n of ['suave', 'quieto']) { mov[n] = true; lee(true, () => {}, 1); ok.equal(ve(b.pisos + 1, notas), false, n); mov[n] = false; }
});
test('sube desde el suelo y acaba como una caja recién hecha', async () => {
  const { crece } = await carga(), b = { v: con(4), crece: { t: 0, de: 2 } };
  ok.equal(crece(b, 0, .2), true); ok.ok(Math.abs(b.v.cima.position.y + .4) < 1e-9); ok.ok(b.v.pisos[2].scale.y < .01);
  ok.equal(crece(b, 900, .2), false); ok.ok(Math.abs(b.v.cima.position.y) < 1e-9); b.v.pisos.forEach((m, i) => { ok.equal(m.scale.y, 1); ok.ok(Math.abs(m.position.y - i * .2) < 1e-9); });
});
