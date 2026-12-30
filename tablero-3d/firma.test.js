// Lo que la columna dice de una firma puesta. Pásalo si tocas firma.js:  node --test
const test = require('node:test'), a = require('node:assert'), MIN = 6e4, H = 60 * MIN;

test('cuánto hace: minutos, horas y días', async () => {
  const { hace } = await import('./firma.js'), de = x => hace(1e12 - x, 1e12);
  a.deepEqual([-5 * MIN, 59e3, MIN, 59.9 * MIN, H, 80 * MIN, 24 * H - 1, 24 * H, 51 * H].map(de), ['hace menos de 1 min', 'hace menos de 1 min', 'hace 1 min', 'hace 59 min', 'hace 1 h', 'hace 1 h 20 min', 'hace 23 h 59 min', 'hace 1 día', 'hace 2 días 3 h']);
});
test('cada una cuenta la suya, y solo dice «cogida» si se sabe cuándo la cogió', async () => {
  const { lleva } = await import('./firma.js'), r = (en, x) => ({ viva: true, en, bot: '', desde: 1e12 - 80 * MIN, ...x });
  const t = { status: 'active', firmas: [{ viva: false, bot: '', desde: 1 }, r('', { bot: 'Revisor' }), r('Claude', {}), r('Cursor', { aprox: true }), r('Grok', { aprox: true, sola: true })] };
  a.deepEqual(['', 'Claude', 'Cursor', 'Grok', 'local_1'].map(en => lleva(t, en, 1e12)), ['Revisor · cogida hace 1 h 20 min', 'Cogida hace 1 h 20 min', 'Cogida hace al menos 1 h 20 min', 'Firmada hace 1 h 20 min', '']);
  a.equal(lleva({ ...t, status: 'done' }, '', 1e12), '');
});
test('la firma avisa media hora antes y caduca a su hora', async () => {
  const { estado } = await import('./firma.js'), { LIMITE } = require('./firmas.js'), a4 = q => estado(1e12 - LIMITE + q, LIMITE, 1e12);
  a.deepEqual([LIMITE, 30 * MIN + 1, 30 * MIN, 1, 0, -1].map(a4), ['', '', 'pronto', 'pronto', 'caducada', 'caducada']);
});
test('quién la creó y cuándo; sin saber quién, solo el día; sin día, nada', async () => {
  const { creada } = await import('./firma.js'), y = new Date().getFullYear(), de = (created, creada_por = '') => creada({ created, creada_por });
  a.deepEqual([de(y + '-12-05', 'Claude'), de(y + '-12-05'), de('2025-03-05', 'Grok · Revisor'), de('', 'Claude'), de('ayer')], ['Creada por Claude el 5 dic.', 'Creada el 5 dic.', 'Creada por Grok · Revisor el 5 mar 2025.', '', '']);
  a.equal(creada({ created: y + '-12-05', creada_por: 'Claude', creada_hora: '14:20' }), 'Creada por Claude el 5 dic, 14:20.');
});
