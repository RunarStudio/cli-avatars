// node --test : el resumen de un día, sobre todo en las medianoches y con líneas que no dicen el año. Sin navegador ni notas.
process.env.TZ = 'Europe/Madrid';
const test = require('node:test'), ok = require('node:assert/strict');
let resumen, fechadas, texto;
test.before(async () => { ({ resumen, fechadas, texto } = await import('./resumen.js')); });
const F = (...a) => +new Date(a[0], a[1] - 1, ...a.slice(2)), H = 36e5, AHORA = F(2026, 12, 25, 18);
const T = (title, o = {}) => ({ file: title + '.md', title, status: 'active', created: '2026-12-01', creada_por: 'Me', next: '', due: '', body: '', firmas: [], cierre: 0, cerrada: '', ...o });
const del = (tareas, dia = [2026, 12, 25], o = {}) => resumen({ tareas, dia: F(...dia), ahora: AHORA, limite: 4 * H, dueño: 'Me', abiertas: () => [], ...o });
const de = (r, id) => (r.secciones.find(s => s.id === id)?.l || []).map(x => x.titulo + (x.dice && ' · ' + x.dice));

test('una línea cuenta en su día, a un minuto de la medianoche', () => {
  const t = T('A', { body: '- 24/12 23:59: antes\n- 25/12 00:00: justo\n- 25/12 23:59: al final\n- 26/12 00:00: después\n' }), ve = d => de(del([t], d, { ahora: F(2026, 12, 27, 9) }), 'avances');
  ok.deepEqual(ve([2026, 12, 25]), ['A · 00:00, justo', 'A · 23:59, al final']); ok.deepEqual(ve([2026, 12, 24]), ['A · 23:59, antes']); ok.deepEqual(ve([2026, 12, 26]), ['A · 00:00, después']);
});
test('la misma fecha de otro año no se cuela', () => {
  const t = T('A', { created: '2024-03-01', body: '- 25/12 09:00: vieja\n- 10/02 10:00: en medio\n- 25/12 11:00: nueva\n' });
  const hoy = de(del([t]), 'avances'); ok.equal(hoy.length, 1); ok.match(hoy[0], /nueva/); ok.match(de(del([t], [2025, 12, 25]), 'avances').join(), /vieja/); ok.doesNotMatch(de(del([t], [2025, 12, 25]), 'avances').join(), /nueva/);
  const alreves = T('B', { created: '2024-03-01', body: '- 25/12 11:00: nueva\n- 20/12 10:00: antes\n- 10/02 10:00: en medio\n- 25/12 09:00: vieja\n- 20/12 10:00: la primera\n' }); ok.match(de(del([alreves]), 'avances').join(), /^B · 11:00, nueva/); ok.equal(de(del([alreves]), 'avances').length, 1);
});
test('si no se puede saber el año, se dice; si la tarea no existía, no hay duda', () => {
  ok.match(de(del([T('A', { created: '2024-03-01', body: '- 25/12 09:00: x\n' })]), 'avances')[0], /no dice el año/); ok.doesNotMatch(de(del([T('A', { body: '- 25/12 09:00: x\n' })]), 'avances')[0], /año/);
});
test('en enero, las de diciembre son del año pasado; las desordenadas no saltan de año', () => {
  const ahora = F(2027, 1, 2, 9), l = fechadas('- 31/12 23:50: a\n- 01/01 00:10: b\n', { creada: '2026-12-01', ahora }); ok.deepEqual(l.map(x => x.t), [F(2026, 12, 31, 23, 50), F(2027, 1, 1, 0, 10)]);
  const m = fechadas('- 20/12 10:00: a\n- 10/12 10:00: b\n- 24/12 10:00: c\n', { creada: '2026-12-01', ahora: AHORA }); ok.deepEqual(m.map(x => new Date(x.t).getFullYear()), [2026, 2026, 2026]);
  ok.deepEqual(fechadas('- 31/02 10:00: no existe\n- 25/13 10:00: tampoco\n', { ahora: AHORA }), []); ok.equal(new Date(fechadas('- 29/02 10:00: bisiesto\n', { ahora: AHORA })[0].t).getFullYear(), 2024);
});
test('cerradas: con su hora, y si es aproximada se dice', () => {
  const l = [T('A', { status: 'done', cierre: F(2026, 12, 25, 16, 2), cerrada: '2026-12-25T16:02' }), T('B', { status: 'done', cierre: F(2026, 12, 25, 9), aprox: true }), T('C', { status: 'done', cierre: F(2026, 12, 24, 23, 59), cerrada: '2026-12-24T23:59' }), T('D', { status: 'done', cierre: F(2025, 12, 25, 10), cerrada: '2025-12-25T10:00' }), T('E', { status: 'done', cierre: F(2026, 12, 25, 12), cerrada: '2026-12-25' }), T('G', { cierre: F(2026, 12, 25, 12) })];
  ok.deepEqual(de(del(l), 'cerradas'), ['B · fecha aproximada', 'E', 'A · 16:02']);
});
test('creadas, y por quién', () => ok.deepEqual(de(del([T('A', { created: '2026-12-25' }), T('B', { created: '2026-12-25', creada_por: 'Grok · Revisor' }), T('C', { created: '2025-12-25' }), T('D', { created: '2026-12-25', creada_por: '' })]), 'creadas'), ['A · por ti', 'B · por Grok · Revisor', 'D']));
test('quién trabajó: una firma que cruza la medianoche sale los dos días', () => {
  const r = (o) => ({ ia: 'Claude', bot: '', aprox: false, desde: 0, fin: 0, como: 'soltada', viva: false, ...o }), t = T('A', { firmas: [r({ desde: F(2026, 12, 24, 23), fin: F(2026, 12, 25, 1, 30) }), r({ ia: 'Cursor', desde: F(2026, 12, 25, 10, 5), fin: F(2026, 12, 25, 12, 30) }), r({ ia: 'Grok', bot: 'Revisor', desde: F(2026, 12, 25, 17), fin: 0, como: '', viva: true, firma: F(2026, 12, 25, 17) })] });
  ok.deepEqual(de(del([t]), 'trabajo'), ['A · Claude, desde el día antes hasta las 01:30; Cursor, de 10:05 a 12:30; Grok (Revisor), desde las 17:00 y sigue']); ok.deepEqual(de(del([t], [2026, 12, 24]), 'trabajo'), ['A · Claude, desde las 23:00 y pasa al día siguiente']); ok.deepEqual(de(del([t], [2026, 12, 23]), 'trabajo'), []);
});
test('una firma puesta que ya caducó cuenta hasta que caducó', () => {
  const t = T('A', { firmas: [{ ia: 'Claude', bot: '', aprox: true, desde: F(2026, 12, 24, 22), fin: 0, como: '', viva: true, firma: F(2026, 12, 24, 22) }] }); ok.deepEqual(de(del([t]), 'trabajo'), ['A · Claude, desde el día antes; su firma caducó a las 02:00']); ok.match(de(del([t], [2026, 12, 24]), 'trabajo')[0], /ya la tenía a las 22:00/);
});
test('preguntas: las respondidas ese día y las que siguen abiertas', () => {
  const t = T('A', { body: '- 25/12 12:00: Claude preguntó: «¿Rojo o azul?» Respuesta, a Claude: Azul\n- 24/12 12:00: Pregunta: «¿Sí?» Respuesta, a Grok: No\n' }), u = T('B'), ab = { abiertas: x => x === u ? [{ ia: 'Grok', texto: '¿Sigo?', t: F(2026, 12, 24, 10) }, { ia: '', texto: '¿Y yo?', t: 0 }] : [] };
  const r = del([t, u], [2026, 12, 25], ab); ok.deepEqual(de(r, 'respondidas'), ['A · Claude: «¿Rojo o azul?» → Azul']); ok.deepEqual(de(r, 'avances'), []); ok.deepEqual(de(r, 'abiertas'), ['B · Grok: «¿Sigo?»', 'B · «¿Y yo?»']);
  ok.deepEqual(de(del([t, u], [2026, 12, 23], ab), 'abiertas'), []); ok.deepEqual(de(del([t, u], [2026, 12, 24], ab), 'abiertas'), ['B · Grok: «¿Sigo?»']);
});
test('lo siguiente: lo tocado ese día y lo que vence; hoy un día sin nada lo dice', () => {
  const l = [T('A', { body: '- 25/12 09:00: x\n', next: 'Probarla' }), T('B', { due: '2026-12-26', next: 'Pagar' }), T('C', { next: 'Nada que ver' }), T('D', { due: '2026-12-20' }), T('E', { due: '2026-12-26', status: 'done' })];
  ok.deepEqual(de(del(l), 'sigue'), ['D · venció el 20/12', 'B · vence mañana. Pagar', 'A · Probarla']); ok.equal(del(l).vacio, false); ok.equal(del(l, [2026, 12, 3]).vacio, true); ok.deepEqual(de(del(l, [2026, 12, 3]), 'sigue'), []);
});
test('como texto: el día, cada parte con su número, y si no hay nada, también se dice', () => {
  const s = texto(del([T('A', { status: 'done', cierre: F(2026, 12, 25, 16, 2), cerrada: '2026-12-25T16:02' })])); ok.match(s, /^Resumen del viernes, 25 de diciembre de 2026\n\nCerradas \(1\)\n- A · 16:02\n?$/); ok.match(texto(del([])), /nada apuntado/);
});
test('el día del cambio de hora dura lo que dura', () => { const t = T('A', { created: '2026-01-01', body: '- 29/03 23:30: x\n- 30/03 00:10: y\n' }); ok.deepEqual(de(del([t], [2026, 3, 29]), 'avances'), ['A · 23:30, x']); });
