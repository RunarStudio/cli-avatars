// node --test : cuántos trabajan en cada tarea, el mismo número para el minimapa, la lista y el móvil.
const test = require('node:test'), ok = require('node:assert/strict');
const bot = (id, ia = 'Claude') => ({ id, ia }), tarea = (zona, ...on) => ({ zona, on });
let P; test.before(async () => { P = (await import('./presencia.js')).crearPresencia({ curran: t => t.on, zona: t => t.zona }); });

test('uno por bot: la firma y su chat son el mismo', () => {
  ok.deepEqual(P.de(tarea('claude', bot('a'), bot('a'), bot('b', 'Cursor'))).map(c => c.id), ['a', 'b']);
  ok.deepEqual(P.de(tarea('mine')), []);
});
test('por zona y en total, sin las zonas donde no trabaja nadie', () => {
  const l = [tarea('mine', bot('a')), tarea('claude', bot('b'), bot('c', 'Grok')), tarea('claude', bot('d')), tarea('wait')];
  ok.deepEqual(P.cuenta(l), { n: 4, zonas: { mine: 1, claude: 3 } }); ok.deepEqual(P.cuenta([]), { n: 0, zonas: {} });
});
test('el total es siempre la suma de las tareas, también con un bot en dos', () => {
  const l = [tarea('mine', bot('a')), tarea('wait', bot('a'), bot('b'))], { n, zonas } = P.cuenta(l);
  ok.equal(n, 3); ok.equal(n, Object.values(zonas).reduce((a, b) => a + b)); ok.equal(n, l.reduce((a, t) => a + P.de(t).length, 0));
});
test('los puntos: hasta tres, con el número entero, y nada si no trabaja nadie', async () => {
  const { puntos } = await import('./presencia.js'), IA = { Claude: '#f80', Cursor: '#08f' }, h = puntos([bot('a'), bot('b', 'Cursor'), bot('c'), bot('d')], IA);
  ok.equal(h.match(/<i /g).length, 3); ok.match(h, /<b>4<\/b>/); ok.match(h, /4 bots trabajando/); ok.match(h, /#08f/); ok.match(puntos([bot('a')], IA), /"1 bot trabajando"/); ok.equal(puntos([], IA), '');
});
