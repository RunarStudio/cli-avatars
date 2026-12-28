// node --test : arriba de la tarea abierta, quien trabaja no sale también como asignado.
const test = require('node:test'), ok = require('node:assert/strict');
let M; test.before(async () => { M = await import('./trabajan.js'); });
const c = (id, ia = 'Claude', o = {}) => ({ id, ia, title: id, ...o });

test('asignados: los de la tarea que no trabajan, sin archivados ni repetidos', () => {
  const t = { ia: 'Claude', chat: c('a'), team: [c('b', 'Cursor'), c('viejo', 'Cursor', { archived: true }), c('Grok', 'Grok', { nochat: 1 })] };
  ok.deepEqual(M.asignados(t, [c('a')]).map(x => x.id), ['b', 'Grok']); ok.deepEqual(M.asignados(t, [c('b', 'Cursor'), c('Grok@a.md', 'Grok')]).map(x => x.id), ['a']);
  ok.deepEqual(M.asignados({ ia: 'Cursor', chat: null, team: [] }, [c('a')]).map(x => x.ia), ['Cursor'], 'una IA elegida sin chat');
});
test('sin nadie trabajando no hay bloque', () => {
  const P = l => M.crearTrabajan({ esc: s => s, IA: { Claude: '#f80' }, presencia: { de: () => l }, quien: x => ({ nombre: x.title }), cara: () => '' });
  ok.equal(P([]).html({ chat: c('a'), team: [] }), ''); ok.match(P([c('a')]).html({ chat: c('a'), team: [] }), /<li/);
});
