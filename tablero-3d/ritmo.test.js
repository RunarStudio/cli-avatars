// node --test : cuándo pide el tablero otro fotograma y cuándo no.
const test = require('node:test'), ok = require('node:assert/strict');
let crearRitmo; test.before(async () => { ({ crearRitmo } = await import('./ritmo.js')); });
// Un reloj y una pantalla de mentira. corre(ms): pasa el tiempo a 60 por segundo y cuenta lo dibujado
function monta(t, fin = () => ({})) {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let reloj = 1e4, cola = null, n = 0; const e = { oculta: false, dts: [] };
  const r = crearRitmo({ ahora: () => reloj, oculta: () => e.oculta, pide: f => (cola = f, 1), deja: () => { cola = null; }, pinta(now) { n++; e.dts.push(r.paso(now)); r.sigue(now, fin(now)); } });
  return { e, r, corre(ms) { const de = n; for (let i = 0; i < ms / 16; i++) { reloj += 16; t.mock.timers.tick(16); const f = cola; cola = null; f?.(reloj); } return n - de; } };
}
test('sin nada que mover, para del todo', t => { const { r, corre } = monta(t); r.despierta(); corre(1600); ok.equal(corre(1e4), 0); });
test('mientras algo se mueve, todos los fotogramas', t => { const { r, corre } = monta(t, () => ({ mueve: true })); r.despierta(1); ok.equal(corre(1600), 100); });
test('con la pestaña oculta, ninguno; al volver, uno limpio y sin salto', t => {
  const { e, r, corre } = monta(t, () => ({ mueve: true, en: 50 })); r.despierta(); corre(500);
  e.oculta = true; r.para(); r.despierta(); ok.equal(corre(6e4), 0);
  e.oculta = false; e.dts.length = 0; r.despierta(); ok.ok(corre(500) > 25); ok.ok(e.dts.every(s => s <= .033), 'dt con tope');
});
test('oculta con un fotograma suelto pendiente: tampoco sale', t => { const { e, r, corre } = monta(t, () => ({ en: 50 })); r.despierta(1); corre(500); e.oculta = true; r.para(); ok.equal(corre(5e3), 0); });
