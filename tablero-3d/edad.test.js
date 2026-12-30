// node --test : los días abiertos y la hora de creación. Pásalo si tocas edad.js
process.env.TZ = 'Europe/Madrid';
const test = require('node:test'), ok = require('node:assert/strict');
const en = (...a) => +new Date(...a);

test('hoy la hora, después los días, y cambia a medianoche', async () => {
  const { edad } = await import('./edad.js'), t = { status: 'active', created: '2026-12-29', creada_hora: '14:20' };
  ok.deepEqual([[2026, 11, 29, 14, 21], [2026, 11, 29, 23, 59, 59], [2026, 11, 30, 0, 0], [2026, 11, 31, 23, 59], [2027, 0, 10, 9]].map(a => edad(t, en(...a))), ['Hoy 14:20', 'Hoy 14:20', '1 día', '2 días', '12 días']);
});
test('el cambio de hora no quita ni pone un día', async () => {
  const { edad } = await import('./edad.js'), de = (created, ...a) => edad({ status: 'waiting', created }, en(...a));
  ok.deepEqual([de('2026-03-28', 2026, 2, 29, 0, 5), de('2026-03-28', 2026, 2, 30, 0, 5), de('2026-10-24', 2026, 9, 25, 23, 55), de('2026-10-25', 2026, 9, 26, 0, 5)], ['1 día', '2 días', '1 día', '1 día']);
});
test('sin la hora no se inventa; sin fecha, hecha o permanente, nada', async () => {
  const { edad } = await import('./edad.js'), a = en(2026, 11, 30, 10), de = o => edad({ status: 'active', created: '2026-12-30', ...o }, a);
  ok.deepEqual([de({}), de({ created: '2026-12-01' }), de({ created: '' }), de({ created: 'ayer' }), de({ created: '2026-12-31' }), de({ status: 'done' }), de({ permanente: '1' }), de({ status: 'parked' })], ['Hoy', '29 días', '', '', '', '', '', 'Hoy']);
});
test('en la caja solo ocupa un hueco libre: derecha, izquierda, más arriba o nada', async () => {
  const { sitio } = await import('./edad.js'), en = (...ocupa) => sitio(200, 50, { x: 45, der: 979, techo: 300, suelo: 470, ocupa });
  ok.deepEqual([en(), en([800, 400, 100, 60]), en([45, 400, 900, 60]), en([45, 300, 900, 170]), en([800, 400, 0, 60])], [[779, 420], [45, 420], [779, 340], null, [779, 420]]);
});
