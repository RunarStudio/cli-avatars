// node --test : nunca firmadas, aparcadas viejas, Hecho de hoy, sin proyecto, reactivar, paso al pasar a IAs.
const test = require('node:test'), ok = require('node:assert/strict');
const AHORA = Date.parse('2026-12-30T15:00:00');

test.before(async () => { Object.assign(globalThis, await import('./limpieza.js')); });

test('nunca firmada: sin ia, sin historial; una firma vieja ya no cuenta como nunca', () => {
  ok.equal(nuncaFirmada({ status: 'active' }), true);
  ok.equal(nuncaFirmada({ status: 'active', ia: 'Claude', ia_desde: '2026-12-01T10:00' }), false);
  ok.equal(nuncaFirmada({ status: 'active', firmas: [{ ia: 'Grok' }] }), false);
  ok.equal(nuncaFirmada({ status: 'done' }), false);
});

test('aparcada más de una semana: solo con sello; sin sello no se inventa', () => {
  ok.equal(aparcadaVieja({ status: 'parked', aparcada: '2026-12-20T10:00' }, AHORA), true);
  ok.equal(aparcadaVieja({ status: 'parked', aparcada: '2026-12-28T10:00' }, AHORA), false);
  ok.equal(aparcadaVieja({ status: 'parked', mtime: AHORA - 20 * 864e5 }, AHORA), false);
  ok.equal(aparcadaVieja({ status: 'parked', aparcada_vista: '2026-12-20T10:00' }, AHORA), true);
  ok.equal(aparcadaVieja({ status: 'active', aparcada: '2026-12-01T10:00' }, AHORA), false);
});

test('Hecho: hoy se ve; otro día se oculta salvo ver anteriores o la abierta', () => {
  const hoy = { status: 'done', cierre: AHORA, file: 'a.md' };
  const ayer = { status: 'done', cierre: AHORA - 864e5, file: 'b.md' };
  ok.equal(hechaHoy(hoy, AHORA), true);
  ok.equal(ocultaHecho(hoy, { ahora: AHORA }), false);
  ok.equal(ocultaHecho(ayer, { ahora: AHORA }), true);
  ok.equal(ocultaHecho(ayer, { ahora: AHORA, verAntes: true }), false);
  ok.equal(ocultaHecho(ayer, { ahora: AHORA, sel: 'b.md' }), false);
  ok.equal(ocultaHecho({ status: 'done', file: 'c.md' }, { ahora: AHORA }), false);
});

test('proyecto: solo el campo proyecto; una etiqueta o un área no cuentan', () => {
  ok.equal(proyectoDe({ proyecto: 'Tablero', area: 'Otra', etiquetas: 'ui' }), 'Tablero');
  ok.equal(proyectoDe({ area: 'Tablero', etiquetas: 'ui | bug' }), '');
  ok.equal(sinProyecto({ status: 'active' }), true);
  ok.equal(sinProyecto({ status: 'active', etiquetas: 'ui', area: 'Tablero' }), true);
  ok.equal(sinProyecto({ status: 'active', proyecto: 'Tablero' }), false);
  ok.equal(sinProyecto({ status: 'done' }), false);
});

test('reactivar: solo las aparcadas de ese proyecto', () => {
  const l = [
    { status: 'parked', proyecto: 'Tablero', file: 'a.md' },
    { status: 'parked', proyecto: 'Otro', file: 'b.md' },
    { status: 'parked', etiquetas: 'Tablero', file: 'd.md' },
    { status: 'active', proyecto: 'Tablero', file: 'c.md' },
  ];
  ok.deepEqual(aparcadasDe(l, 'Tablero').map(t => t.file), ['a.md']);
  ok.deepEqual(proyectosAparcados(l).map(x => x.nombre), ['Otro', 'Tablero']);
});

test('aviso si al pasar a las IAs no hay siguiente paso', () => {
  ok.equal(faltaPasoAlPasar({ next: '', status: 'active' }, 'claude'), true);
  ok.equal(faltaPasoAlPasar({ next: 'Revisar', status: 'active' }, 'claude'), false);
  ok.equal(faltaPasoAlPasar({ next: '', status: 'active' }, 'mine'), false);
});

test('«Aparcado» por fecha: la que lleva más tiempo, delante; sin sello, su último cambio', () => {
  const l = [{ title: 'c', aparcada: '2026-12-20T10:00' }, { title: 'b', mtime: +new Date('2026-12-01T10:00') }, { title: 'a', aparcada_vista: '2026-12-10T10:00', mtime: 1 }, { title: 'd', aparcada: '2026-12-20T10:00' }];
  ok.deepEqual([...l].sort(porAparcada).map(t => t.title), ['b', 'a', 'c', 'd']);
});
