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

// Una cara de 1024 × 640: título desde arriba, banda en 480. Cada letra, 20 de ancho a 56 de alto
const mide = (s, alto) => s.length * 20 * alto / 56 + 28, SUELO = 472;
const TODAS = () => porPrisa(pastillas({ status: 'active', due: '2026-12-28', toca_desde: '2026-12-29T09:00', ia_desde: '2026-12-22T14:00', prueba: '1', rastro: { reabre: 2 } }, { zona: 'mine', ahora: AHORA }));
const pisa = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.alto && b.y < a.y + a.alto;

test('por prisa: vencida, por probar, espera, reabierta y firma; una fecha lejana va tras la espera', () => {
  ok.deepEqual(TODAS().map(p => p.txt), ['Venció 28/12', 'Por probar', 'Espera 30 h', 'Reabierta 2', 'Firma 8 d']);
  const l = porPrisa([...pastillas({ status: 'active', due: '2027-01-09', ia_desde: '2026-12-22T14:00' }, { zona: 'claude', ahora: AHORA }), PARADA]);
  ok.deepEqual(l.map(p => p.txt), ['Parada', '9/1', 'Firma 8 d']);
});

test('sitios: ninguna marca pisa el título, la banda, los pasos, las etiquetas ni otra marca, y siempre queda la más urgente', () => {
  let n = 0;
  for (const techo of [160, 260, 290, 360, 422]) for (const altos of [[68, 56, 48], [56, 48]]) for (const ancho of [934, 794, 644, 590]) for (const arriba of [ancho, Math.min(ancho, 460)])
    for (const pasos of [0, 170, 340]) for (const distintivos of [false, true]) for (const etiquetas of [false, true]) for (let k = 1; k <= 5; k++) {
      if (techo > 368 && (pasos || distintivos || etiquetas)) continue; // con pasos o etiquetas el título ya se encoge
      const l = TODAS().slice(0, k), q = sitios(l, { x: 45, techo, suelo: SUELO, ancho, arriba, altos, mide, pasos, distintivos, etiquetas }), m = q.marcas; n++;
      const dicho = JSON.stringify({ techo, altos, ancho, arriba, pasos, distintivos, etiquetas, k });
      ok.equal(m[0]?.txt, 'Venció 28/12', dicho);
      const otras = [...pasos ? [{ x: 45, y: q.yp, w: pasos, alto: 104 }] : [], ...q.etiquetas ? [q.etiquetas] : []];
      for (const p of [...m, ...otras]) ok.ok(p.y >= techo && p.y + p.alto <= SUELO && p.x + p.w <= 45 + ancho, dicho);
      const todo = [...m, ...otras]; todo.forEach((a, i) => todo.slice(i + 1).forEach(b => ok.ok(!pisa(a, b), dicho)));
      // Los distintivos empiezan en dx, en la fila de los pasos
      if (distintivos) for (const p of m) ok.ok(p.y + p.alto <= q.yp || p.x + p.w <= 45 + q.dx, dicho);
      const mas = m.find(p => /^\+/.test(p.txt)); if (mas) ok.equal(+mas.txt.slice(1) + m.length - 1, k, dicho);
    }
  ok.ok(n > 1000);
});

test('sitios: con hueco salen todas; sin él, las que sobran se cuentan', () => {
  const de = o => sitios(TODAS(), { x: 45, suelo: SUELO, ancho: 934, altos: [56, 48], mide, ...o }).marcas.map(p => p.txt);
  ok.equal(de({ techo: 160 }).length, 5);
  ok.deepEqual(de({ techo: 360, pasos: 170, ancho: 644 }), ['Venció 28/12', '+4']);
});

test('«Sin firma», la menos urgente: solo en «IAs», nunca firmada y sin ser permanente', () => {
  const de = (o, zona = 'claude') => pastillas({ status: 'active', toca: 'Claude', ...o }, { zona, ahora: AHORA }).some(x => x.txt === 'Sin firma');
  ok.ok(de({})); ok.ok(de({ ia: 'Claude', firmas: [], team: [{ ia: 'Grok' }] }));
  for (const o of [{ permanente: '1' }, { ia_desde: '2026-12-30T09:00' }, { firmas: [{ ia: 'Grok' }] }, { team: [{ ia: 'Grok', firma: '2026-12-30T09:00' }] }]) ok.ok(!de(o));
  ok.ok(!de({}, 'mine')); ok.equal(porPrisa(pastillas({ status: 'active', due: '2027-01-09' }, { zona: 'claude', ahora: AHORA })).at(-1).txt, 'Sin firma');
});
