// node --test : fecha, horas en «Me toca», última firma, prueba y filo de prioridad.
const test = require('node:test'), ok = require('node:assert/strict');
const AHORA = Date.parse('2026-12-30T15:00:00');

test.before(async () => { Object.assign(globalThis, await import('./caja-marcas.js')); });

test('la fecha sale siempre; hoy y vencida se distinguen', () => {
  ok.equal(estadoDue({ due: '2026-12-30', status: 'active' }, AHORA), 'hoy');
  ok.equal(estadoDue({ due: '2026-12-29', status: 'active' }, AHORA), 'vencida');
  ok.equal(estadoDue({ due: '2026-12-31', status: 'active' }, AHORA), 'luego');
  ok.equal(estadoDue({ due: '', status: 'active' }, AHORA), '');
  ok.equal(estadoDue({ due: '2026-12-29', status: 'done' }, AHORA), '');
  ok.match(textoDue({ due: '2026-12-30', status: 'active' }, AHORA), /Hoy/);
  ok.match(textoDue({ due: '2026-12-29', status: 'active' }, AHORA), /Venció/);
});

test('horas en Me toca: con sello se ven; sin sello, nada', () => {
  ok.equal(horasEspera({ toca_desde: '2026-12-30T10:00', status: 'active' }, { zona: 'mine', ahora: AHORA }), '5 h');
  ok.equal(horasEspera({ status: 'active' }, { zona: 'mine', ahora: AHORA }), '');
  ok.equal(horasEspera({ toca_desde: '2026-12-30T10:00', status: 'active' }, { zona: 'claude', ahora: AHORA }), '');
});

test('última firma: la más reciente; sin firma, vacío', () => {
  ok.equal(ultimaFirma({ ia_desde: '2026-12-30T13:00' }, AHORA), '2 h');
  ok.equal(ultimaFirma({ team: [{ firma: '2026-12-30T14:30' }], ia_desde: '2026-12-30T10:00' }, AHORA), '30 min');
  ok.equal(ultimaFirma({}, AHORA), '');
});

test('prueba no es una pregunta; el filo sigue la prioridad', () => {
  ok.equal(esperaPrueba({ prueba: '1', status: 'active' }), true);
  ok.equal(esperaPrueba({ prueba: '1', status: 'done' }), false);
  ok.equal(esperaPrueba({ status: 'active' }), false);
  ok.equal(colorPrio({ priority: 'high' }), PRIO.high);
  ok.equal(colorPrio({ priority: 'low' }), PRIO.low);
});

test('pregunta de más de 24 h', () => {
  ok.equal(preguntaVieja([{ t: AHORA - 25 * 36e5 }], AHORA), true);
  ok.equal(preguntaVieja([{ t: AHORA - 2 * 36e5 }], AHORA), false);
  ok.equal(preguntaVieja([{ t: 0 }], AHORA), false);
});

test('pastillas: no inventa horas ni firmas', () => {
  const p = pastillas({ due: '2026-12-30', status: 'active', priority: 'high' }, { zona: 'mine', ahora: AHORA });
  ok.ok(p.some(x => /Hoy/.test(x.txt)));
  ok.ok(!p.some(x => x.txt === '5 h' || x.txt === 'ahora'));
});
