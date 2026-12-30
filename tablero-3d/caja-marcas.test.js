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

test('horas en Me toca: con sello se ven; sin sello, nada; la prueba vista también vale', () => {
  ok.equal(horasEspera({ toca_desde: '2026-12-30T10:00', status: 'active' }, { zona: 'mine', ahora: AHORA }), '5 h');
  ok.equal(horasEspera({ status: 'active' }, { zona: 'mine', ahora: AHORA }), '');
  ok.equal(horasEspera({ toca_visto: '2026-12-30T09:00', status: 'active' }, { zona: 'mine', ahora: AHORA }), '6 h');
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

test('reabierta: el número sale de las versiones, y sin dato no se inventa', () => {
  ok.ok(pastillas({ status: 'active', rastro: { reabre: 2 } }).some(x => x.txt === 'Reabierta 2'));
  ok.ok(!pastillas({ status: 'active' }).some(x => /Reabierta/.test(x.txt)));
});
test('pregunta de más de 24 h', () => {
  ok.equal(preguntaVieja([{ t: AHORA - 25 * 36e5 }], AHORA), true);
  ok.equal(preguntaVieja([{ t: AHORA - 2 * 36e5 }], AHORA), false);
  ok.equal(preguntaVieja([{ t: 0 }], AHORA), false);
});

test('pastillas: no inventa horas ni firmas; espera y firma se distinguen', () => {
  const p = pastillas({ due: '2026-12-30', status: 'active', priority: 'high' }, { zona: 'mine', ahora: AHORA });
  ok.ok(p.some(x => /Hoy/.test(x.txt)));
  ok.ok(!p.some(x => /Espera|Firma|ahora/.test(x.txt)));
  const q = pastillas({ status: 'active', toca_desde: '2026-12-30T09:00', ia_desde: '2026-12-29T14:00', prueba: '1' }, { zona: 'mine', ahora: AHORA });
  ok.ok(q.some(x => x.txt === 'Espera 6 h' && /Me toca/.test(x.title)));
  ok.ok(q.some(x => x.txt === 'Firma 25 h' && /firma/.test(x.title)));
  ok.ok(q.some(x => x.txt === 'Por probar'));
  const r = pastillas({ status: 'active', toca_desde: '2026-12-30T13:00', ia_desde: '2026-12-30T13:00' }, { zona: 'mine', ahora: AHORA });
  ok.equal(r.filter(x => /Espera|Firma/.test(x.txt)).length, 1);
});
