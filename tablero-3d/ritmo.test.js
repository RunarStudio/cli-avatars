// node --test : cuándo pide el tablero otro fotograma y cuándo no.
const test = require('node:test'), ok = require('node:assert/strict');
let crearRitmo; test.before(async () => { ({ crearRitmo } = await import('./ritmo.js')); });
// Un reloj y una pantalla de mentira. corre(ms): pasa el tiempo a 60 por segundo y cuenta lo dibujado
function monta(t, fin = () => ({})) {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let reloj = 1e4, cola = null, n = 0; const e = { oculta: false, dts: [] };
  const r = crearRitmo({ ahora: () => reloj, oculta: () => e.oculta, pide: f => (cola = f, 1), deja: () => { cola = null; }, pinta(now) { n++; e.dts.push(r.paso(now)); e.seguidos = (e.seguidos || 0) + r.seguido; r.sigue(now, fin(now)); } });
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
test('quieto un rato, la mitad de fotogramas; al primer toque, los de siempre', t => {
  const { r, corre } = monta(t, () => ({ en: 50 })); r.despierta(1); const antes = corre(6400), lento = (corre(3200), corre(6400)); ok.ok(antes > 90, 'antes ' + antes); ok.ok(lento < antes * .65 && lento > 45, 'lento ' + lento);
  ok.equal(r.toca(), true); ok.equal(r.toca(), false); r.despierta(1); ok.ok(corre(6400) > 90);
});
test('lo que se mueve de verdad no baja nunca', t => { const { r, corre } = monta(t, () => ({ mueve: true })); r.despierta(1); corre(2e4); ok.equal(corre(1600), 100); });
test('un turno lejano se respeta: no se adelanta', t => { const { r, corre } = monta(t, () => ({ en: 3e3 })); r.despierta(1); corre(2e4); ok.ok(corre(9e3) <= 3); });
test('sabe cuáles van seguidos: los sueltos no cuentan para medir tirones', t => { const { e, r, corre } = monta(t, () => ({ en: 50 })); r.despierta(1); corre(500); e.seguidos = 0; ok.ok(corre(3e3) > 40); ok.equal(e.seguidos, 0); r.despierta(1500); corre(1500); ok.ok(e.seguidos > 80); });
test('con el ahorro, 30 por segundo como mucho', async () => {
  const { crearRitmo } = await import('./ritmo.js'); let f, t = 1e3, n = 0;
  const r = crearRitmo({ pinta: now => { n++; r.paso(now); r.sigue(now, { mueve: true }); }, oculta: () => false, ahora: () => t, pide: g => { f = g; return 1; }, deja() {}, poco: () => true });
  r.despierta(); for (let i = 0; i < 60; i++) { t += 1000 / 60; f(t); }
  ok.ok(n >= 29 && n <= 31, `${n}`);
});
test('cuenta los dibujos por segundo solo mientras algo se mueve, y luego está en reposo', async () => {
  const { crearRitmo } = await import('./ritmo.js'); let f, t = 1e3, mueve = true;
  const r = crearRitmo({ pinta: now => { r.paso(now); r.sigue(now, { mueve }); }, oculta: () => false, ahora: () => t, pide: g => { f = g; return 1; }, deja() {} });
  ok.deepEqual([r.enReposo, r.porSegundo], [true, 0]);
  r.despierta(0); for (let i = 0; i < 60; i++) { t += 20; f(t); }
  ok.deepEqual([r.enReposo, r.porSegundo], [false, 50]);
  mueve = false; f(t += 20); t += 5e3; ok.deepEqual([r.enReposo, r.porSegundo], [true, 50]);
});
