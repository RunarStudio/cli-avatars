// node --test : cuántos trabajan en cada tarea, el mismo número para el minimapa, la lista y el móvil.
const test = require('node:test'), ok = require('node:assert/strict');
const bot = (id, ia = 'Claude') => ({ id, ia }), tarea = (zona, ...on) => ({ zona, on });
let P; test.before(async () => { P = (await import('./presencia.js')).crearPresencia({ curran: t => t.on, zona: t => t.zona }); });

test('uno por bot: la firma y su chat son el mismo', () => {
  ok.deepEqual(P.de(tarea('claude', bot('a'), bot('a'), bot('b', 'Cursor'))).map(c => c.id), ['a', 'b']);
  ok.deepEqual(P.de(tarea('mine')), []);
});
