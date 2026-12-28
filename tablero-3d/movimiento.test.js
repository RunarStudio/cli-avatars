// node --test : qué nivel de movimiento toca, también con lo que se guardaba antes (true o false).
const test = require('node:test'), ok = require('node:assert/strict');
test('lo elegido antes de los tres niveles sigue valiendo', async () => {
  const { nivelDe } = await import('./movimiento.js');
  for (const reduce of [false, true]) { ok.equal(nivelDe(true, reduce), 'completas'); ok.equal(nivelDe(false, reduce), 'quietas'); }
});
test('sin elegir manda el sistema; elegido, manda lo elegido', async () => {
  const { nivelDe } = await import('./movimiento.js');
  ok.equal(nivelDe(null, false), 'completas'); ok.equal(nivelDe(null, true), 'quietas');
  for (const n of ['completas', 'suaves', 'quietas']) for (const r of [false, true]) ok.equal(nivelDe(n, r), n);
  ok.equal(nivelDe('otra cosa', false), 'completas'); ok.equal(nivelDe('toString', true), 'quietas');
});
test('elegir se guarda, avisa y se nota en «mov»', async () => {
  const { crearMovimiento, mov } = await import('./movimiento.js'), g = {}, store = { get: (k, d) => g[k] ?? d, set: (k, v) => { g[k] = v; } }; let avisos = 0;
  const a = crearMovimiento({ store, sistema: { matches: false }, cambia: () => avisos++ });
  ok.equal(a.elegida, false); a.pon('suaves'); ok.deepEqual([g.animaciones, a.nivel, a.elegida, mov.suave, mov.quieto, avisos], ['suaves', 'suaves', true, true, false, 1]);
  a.pon('quietas'); ok.deepEqual([mov.suave, mov.quieto], [false, true]);
});
test('al abrir, o tras un rato sin leer, lo que llega se coloca sin más; en marcha, se mueve', async () => {
  const { lee, mov } = await import('./movimiento.js'), con = (abierto, t) => { let v; lee(abierto, () => { v = [mov.notas, mov.seco]; }, t); return v; };
  ok.deepEqual(con(false, 1e3), [true, true]); ok.deepEqual(con(true, 5e3), [true, false]); ok.deepEqual(con(true, 9e3), [true, false]); ok.deepEqual(con(true, 9e3 + 36e5), [true, true], 'una hora detrás'); ok.deepEqual(con(true, 9e3 + 36e5 + 4e3), [true, false]);
  ok.deepEqual([mov.notas, mov.seco], [false, false]); ok.throws(() => lee(true, () => { throw new Error('x'); })); ok.equal(mov.notas, false, 'un fallo no lo deja puesto');
});
