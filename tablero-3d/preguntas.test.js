// node --test : qué preguntas siguen abiertas, sin contar dos veces la misma. Sin navegador ni notas.
const test = require('node:test'), ok = require('node:assert/strict');
const HORA = 36e5, hoy = Date.now(), hace = h => hoy - h * HORA;
const open = t => [t.chat, ...t.team].filter(c => c && !c.archived && !c.nochat && !c.missing);
const chat = (id, asks = '', mas = {}) => ({ id, ia: 'Claude', title: 'Chat ' + id, asks, last: hace(1), working: false, ...mas });
const tarea = (title, mas = {}) => ({ file: title + '.md', title, status: 'active', chat: null, team: [], duda: null, ...mas });
const duda = (texto, mas = {}) => ({ texto, ops: [], de: 'Claude', ia: 'Claude', t: hace(2), ...mas });
const almacen = (d = {}) => ({ d, get: (k, x) => k in d ? JSON.parse(d[k]) : x, set: (k, v) => { d[k] = JSON.stringify(v); } });
let crearPreguntas, crearNuevas;
test.before(async () => { ({ crearPreguntas, crearNuevas } = await import('./preguntas.js')); });
const con = (tasks, chats = [], store = almacen()) => { const S = { tasks, chats }; return { S, store, p: crearPreguntas({ open, estado: () => S, store }) }; };
const textos = l => l.map(q => q.texto);

test('la misma en la nota y en el chat cuenta una vez, con quien la hizo y desde la primera', () => {
  const ops = [{ t: 'Sí' }], { p } = con([tarea('A', { chat: chat('c1', '¿Lo enviamos por correo?'), duda: duda('¿Lo enviamos por correo?', { ops }) })]), l = p.todas();
  ok.equal(l.length, 1); ok.equal(l[0].de, 'c1'); ok.equal(l[0].t, hace(2)); ok.equal(l[0].ops, ops); ok.equal(l[0].nota, '¿Lo enviamos por correo?');
});
test('con algo más de texto en el chat también, y se ve entero', () => {
  const { p } = con([tarea('A', { chat: chat('c1', 'Dime: ¿lo enviamos por CORREO? ¿Y a quién?'), duda: duda('¿Lo enviamos por correo?') })]), [q, mas] = p.todas();
  ok.equal(mas, undefined); ok.match(q.texto, /a quién/); ok.equal(q.nota, '¿Lo enviamos por correo?');
});
test('dos distintas del mismo chat, o la misma de dos IAs, son dos', () => {
  ok.equal(con([tarea('A', { chat: chat('c1', '¿Subo el cambio a producción?'), duda: duda('¿Subo el cambio a pruebas?') })]).p.todas().length, 2);
  ok.equal(con([tarea('A', { chat: chat('c1', '¿Seguimos?'), duda: duda('¿Seguimos?', { ia: 'Grok', de: 'grok_1' }) })]).p.todas().length, 2);
});
test('con dos chats de esa IA, la que coincide dice cuál preguntó', () => {
  const [q, mas] = con([tarea('A', { chat: chat('c1'), team: [chat('c2', '¿Azul, verde o rojo?')], duda: duda('¿Azul, verde o rojo?') })]).p.todas(); ok.equal(q.de, 'c2'); ok.equal(mas, undefined);
});
test('la de un chat, contestada desde el móvil, no sigue abierta mientras se entrega; si vuelve a preguntar, sí', () => {
  const e = { para: 'c1', q: '¿Uno?', t: hace(1) }, con1 = (e, last) => con([tarea('A', { chat: chat('c1', '¿Uno?', { last }), entregas: [e] })]).p.todas().length;
  ok.equal(con1(e, hace(2)), 0); ok.equal(con1({ ...e, fin: { t: hace(.1) } }, hace(.5)), 0); ok.equal(con1(e, hace(.5)), 1); ok.equal(con1({ ...e, q: '¿Dos?' }, hace(2)), 1); ok.equal(con1({ ...e, para: 'c2' }, hace(2)), 1);
});
test('una ventana de opciones repetida en la nota se contesta en su chat', () => {
  const d = { texto: '¿A quién se lo damos?', t: hace(1), ops: [{ t: 'A todos' }] }, [q, mas] = con([tarea('A', { chat: chat('c1', d.texto, { dialogo: d }), duda: duda(d.texto, { ops: [{ t: 'Otra' }] }) })]).p.todas();
  ok.equal(mas, undefined); ok.equal(q.dialogo, d); ok.equal(q.ops, d.ops);
});
test('la que más espera, primero; ocultas sí, hechas no', () => {
  const { p } = con([tarea('A', { chat: chat('c1', '¿Uno?', { last: hace(1) }) }), tarea('B', { status: 'parked', chat: chat('c2', '¿Dos?', { last: hace(5) }) }), tarea('C', { status: 'done', chat: chat('c3', '¿Tres?') }), tarea('D', { duda: duda('¿Cuatro?', { t: 0 }) })]);
  ok.deepEqual(textos(p.todas()), ['¿Dos?', '¿Uno?', '¿Cuatro?']);
});
test('un chat en dos tareas pregunta una vez; uno sin tarea también cuenta, si es de esta semana', () => {
  const c = chat('c1', '¿Uno?'), { p } = con([tarea('A', { chat: c }), tarea('B', { chat: chat('c9'), team: [c] })], [chat('c2', '¿Suelta?', { last: hace(3) }), chat('c3', '¿Vieja?', { last: hace(200) })]);
  ok.deepEqual(textos(p.todas()), ['¿Suelta?', '¿Uno?']); ok.equal(p.atrasadas(), 1); ok.equal(p.deSuelto('chat|c2').title, 'Chat c2');
});
test('recién contestada no cuenta, tampoco al recargar; si pregunta otra cosa, sí', () => {
  const c = chat('c1', '¿Uno?'), { p, S, store } = con([tarea('A', { chat: c })]); p.contesta('c1'); ok.equal(p.todas().length, 0);
  const otra = crearPreguntas({ open, estado: () => S, store: almacen(store.d) }); ok.equal(otra.todas().length, 0);
  c.working = true; c.last = Date.now() + 9e3; ok.equal(p.todas().length, 0);
  c.asks = '¿Dos?'; ok.deepEqual(textos(p.todas()), ['¿Dos?']);
});
test('contestar la de la nota no esconde la ventana de opciones que abre después', () => {
  const c = chat('c1'), { p } = con([tarea('A', { chat: c })]); p.contesta('c1');
  Object.assign(c, { working: true, asks: '¿Cuál?', dialogo: { texto: '¿Cuál?', t: Date.now(), ops: [] } }); ok.equal(p.todas().length, 1);
});

// Lo que decide si hay algo que avisar
const q = (...ids) => ({ ids }), ids = l => l.map(x => x.ids[0]), MIN = 6e4;
test('las que ya estaban al abrir no son nuevas; la que llega después lo es una sola vez', () => {
  const n = crearNuevas();
  ok.deepEqual(ids(n.mira([q('a'), q('b')])), []); ok.deepEqual(ids(n.mira([q('a'), q('b'), q('c')])), ['c']); ok.deepEqual(ids(n.mira([q('a'), q('b'), q('c')])), []);
});
test('abrir sin ninguna también es la primera mirada', () => { const n = crearNuevas(); n.mira([]); ok.deepEqual(ids(n.mira([q('a')])), ['a']); });
test('si aparece también en su chat o en su nota, es la misma', () => {
  const n = crearNuevas(); n.mira([]); n.mira([q('nota')]); ok.deepEqual(n.mira([q('nota', 'chat')]), []); ok.deepEqual(n.mira([q('chat')]), []);
});
test('un hueco de lectura no la vuelve nueva; pasado un rato sin ella, sí', () => {
  const n = crearNuevas(); n.mira([q('a')], 0); n.mira([], MIN); ok.deepEqual(n.mira([q('a')], 2 * MIN), []);
  n.mira([], 3 * MIN); n.mira([], 14 * MIN); ok.deepEqual(ids(n.mira([q('a')], 15 * MIN)), ['a']);
});
test('contestada desde aquí y preguntada otra vez, es nueva', () => {
  const n = crearNuevas(); n.mira([q('a', 'b')]); n.olvida(['a', 'b']); n.mira([]); ok.deepEqual(ids(n.mira([q('a', 'b')])), ['a']);
});
test('una tarea con otro nombre no trae preguntas nuevas', () => {
  const n = crearNuevas(); n.mira([q('A.md|x')]); n.muda(m => { m.set('B.md|x', m.get('A.md|x')); m.delete('A.md|x'); }); ok.deepEqual(n.mira([q('B.md|x')]), []);
});
