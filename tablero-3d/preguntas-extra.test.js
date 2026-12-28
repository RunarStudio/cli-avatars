// node --test : posponer, historial, respuesta corta, motivo al aparcar, parecidas, foto y recuento por IA.
const test = require('node:test'), ok = require('node:assert/strict');

let X;
test.before(async () => { X = await import('./preguntas-extra.js'); });

const almacen = (d = {}) => ({ d, get: (k, x) => k in d ? JSON.parse(d[k]) : x, set: (k, v) => { d[k] = JSON.stringify(v); } });
const ahora = Date.parse('2026-12-28T18:00:00');

test('#13 presets: +1 h, +3 h y mañana a las 9:00', () => {
  const p = X.presetsPosponer(ahora);
  ok.equal(p.length, 3);
  ok.equal(p[0].hasta, ahora + 36e5);
  ok.equal(p[1].hasta, ahora + 3 * 36e5);
  const m = new Date(p[2].hasta);
  ok.equal(m.getHours(), 9); ok.equal(m.getMinutes(), 0); ok.ok(p[2].hasta > ahora);
});

test('#13 posponer oculta hasta la hora y despierta sola', () => {
  const store = almacen(), t = { file: 'A.md', pospuesta: '' }, q = { k: 'nota|Claude|¿Seguimos?', texto: '¿Seguimos?', ia: 'Claude' };
  const hasta = ahora + 2 * 36e5;
  store.set('pospuestas', { [X.claveDe(q, t.file)]: hasta });
  ok.equal(X.estaPospuesta(q, t, store, ahora), true);
  ok.equal(X.hastaDe(q, t, store, ahora), hasta);
  ok.equal(X.chipPospuesta(hasta).startsWith('Pospuesta hasta '), true);
  ok.deepEqual(X.filtraPospuestas([q], t, store, ahora), []);
  ok.equal(X.estaPospuesta(q, t, store, hasta + 1), false);
  ok.deepEqual(X.filtraPospuestas([q], t, store, hasta + 1).map(x => x.k), [q.k]);
});

test('#13 el sello del frontmatter también pospone y se limpia al caducar', () => {
  const hasta = ahora + 36e5, raw = X.serializaPospuesta({ 'nota|Claude|¿Uno?': hasta }, ahora);
  ok.match(raw, /nota\|Claude/);
  const mapa = X.parsePospuesta(raw);
  ok.equal(mapa['nota|Claude|¿Uno?'], X.parseHasta(X.sello(hasta)));
  ok.equal(X.serializaPospuesta({ a: ahora - 1 }, ahora), '');
  const { mapa: vivos, cambio } = X.despiertaMapa({ viva: ahora + 10, muerta: ahora - 10 }, ahora);
  ok.equal(cambio, true); ok.deepEqual(Object.keys(vivos), ['viva']);
});

test('#13 un sello suelto en la nota vale para la pregunta de esa tarea', () => {
  const t = { file: 'B.md', pospuesta: X.sello(ahora + 36e5) }, q = { k: 'c1|¿Va?', texto: '¿Va?' };
  ok.equal(X.estaPospuesta(q, t, almacen(), ahora), true);
  ok.equal(X.estaPospuesta(q, t, almacen(), ahora + 2 * 36e5), false);
});

test('#14 la línea de historial guarda pregunta, respuesta, IA y hora, y se lee de la nota', () => {
  const linea = X.lineaHistorial({ pregunta: '¿Lo subo?', respuesta: 'Sí, a pruebas', ia: 'Claude', cuando: ahora });
  ok.match(linea, /Claude preguntó: «¿Lo subo\?»/);
  ok.match(linea, /Respuesta: Sí, a pruebas/);
  ok.match(linea, /\d{2}\/\d{2} \d{2}:\d{2}/);
  const body = '# Tarea\n- ' + linea + '\n- 27/12 10:05: Cursor preguntó: «¿Color?» Respuesta, a Cursor: Azul\n';
  const l = X.parseHistorial(body);
  ok.ok(l.length >= 2);
  ok.equal(l[0].pregunta, '¿Lo subo?'); ok.equal(l[0].respuesta, 'Sí, a pruebas'); ok.equal(l[0].ia, 'Claude');
  ok.equal(l.some(x => x.pregunta === '¿Color?' && x.respuesta === 'Azul' && x.ia === 'Cursor'), true);
  const html = X.htmlHistorial({ body }, s => s);
  ok.match(html, /Preguntas respondidas/); ok.match(html, /¿Lo subo\?/);
});

test('#14 sin líneas de respuesta el historial queda vacío', () => {
  ok.deepEqual(X.parseHistorial('# Nada\n- 28/12 10:00: avancé un poco\n'), []);
  ok.equal(X.htmlHistorial({ body: 'hola' }), '');
});

test('#15 la respuesta corta recorta y rechaza el vacío; el payload es el texto propio', () => {
  ok.equal(X.payloadRespuestaCorta('   '), null);
  ok.equal(X.payloadRespuestaCorta(''), null);
  ok.deepEqual(X.payloadRespuestaCorta('  Hazlo en local  '), { s: 'Hazlo en local', corta: true });
  const html = X.htmlRespuestaCorta('hola');
  ok.match(html, /presp-corta/); ok.match(html, /penv-corta/); ok.match(html, /hola/);
  ok.match(html, /type="text"/);
});

test('#16 el motivo al aparcar solo admite luego, bloqueada o descartada', () => {
  ok.equal(X.motivoValido('Luego'), 'luego');
  ok.equal(X.motivoValido('bloqueada'), 'bloqueada');
  ok.equal(X.motivoValido('descartada'), 'descartada');
  ok.equal(X.motivoValido('otra'), '');
  ok.equal(X.motivoValido(''), '');
  ok.match(X.htmlMotivo({ status: 'parked', aparque: 'bloqueada' }), /Bloqueada/);
  ok.equal(X.htmlMotivo({ status: 'active', aparque: 'luego' }), '');
  ok.match(X.htmlSelectorMotivo(), /Saltar/);
  ok.match(X.htmlSelectorMotivo(), /Descartada por ahora/);
});

test('#17 Jaccard y subcadena detectan una tarea abierta parecida y no una hecha', () => {
  ok.ok(X.jaccard('Arreglar el login', 'Arreglar login roto') > 0.3);
  ok.equal(X.parecido('Tablero 3D', 'tablero 3d'), 1);
  ok.ok(X.parecido('Publicar el tablero en producción', 'Publicar el tablero') >= 0.5);
  const tareas = [
    { file: 'A.md', title: 'Arreglar el login del tablero', status: 'active' },
    { file: 'B.md', title: 'Comprar pan', status: 'active' },
    { file: 'C.md', title: 'Arreglar el login del tablero', status: 'done' },
  ];
  const l = X.similares('Arreglar login del tablero', tareas);
  ok.equal(l.length, 1); ok.equal(l[0].file, 'A.md');
  ok.deepEqual(X.similares('xy', tareas), []);
  ok.match(X.htmlSimilares(l), /Abrir esa tarea/);
});

test('#20 valida una foto de móvil y rechaza lo que no es imagen o pesa de más', () => {
  ok.equal(X.validaFoto({ type: 'image/jpeg', name: 'captura.jpg', size: 1200 }).ok, true);
  ok.equal(X.validaFoto({ type: '', name: 'IMG_001.HEIC', size: 800 }).ok, true);
  ok.equal(X.validaFoto({ type: 'image/png', name: 'a.png', size: 100 }).ok, true);
  ok.equal(X.validaFoto({ type: 'application/pdf', name: 'a.pdf', size: 100 }).ok, false);
  ok.equal(X.validaFoto({ type: 'image/jpeg', name: 'gorda.jpg', size: (12 << 20) + 1 }).ok, false);
  ok.equal(X.validaFoto(null).ok, false);
  ok.match(X.htmlPreviaFoto('blob:foto'), /foto-previa/);
});

test('#28 el recuento por IA ignora las pospuestas y no sale si está a cero', () => {
  const store = almacen();
  const t = { file: 'A.md' };
  const qs = [
    { k: '1', ia: 'Claude', file: 'A.md', texto: '¿Uno?' },
    { k: '2', ia: 'Claude', file: 'A.md', texto: '¿Dos?' },
    { k: '3', ia: 'Cursor', file: 'B.md', texto: '¿Tres?' },
    { k: '4', ia: 'Grok', file: 'C.md', texto: '¿Cuatro?' },
  ];
  store.set('pospuestas', { [X.claveDe(qs[1], 'A.md')]: ahora + 36e5 });
  const vivas2 = X.vivasDe(qs, [{ file: 'A.md' }, { file: 'B.md' }, { file: 'C.md' }], store, ahora);
  ok.equal(vivas2.length, 3);
  const c = X.cuentaPorIA(vivas2);
  ok.deepEqual(c, { Claude: 1, Cursor: 1, Grok: 1 });
  ok.equal(X.fraseCuenta(c), '? Claude 1 · Cursor 1 · Grok 1');
  ok.equal(X.fraseCuenta({ Claude: 0, Cursor: 0, Grok: 0 }), '');
  ok.match(X.htmlCuenta(c), /data-preg-ia="Claude"/);
  ok.equal(X.cuentaPorIA([{ ia: 'Otra' }]).Claude, 0);
});
