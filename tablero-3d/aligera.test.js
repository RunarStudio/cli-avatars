// node --test : las hechas viejas salen sin historial, y un cliente nuevo sigue recibiendo la lista entera.
const test = require('node:test'), ok = require('node:assert/strict');
const { aligera, recorte, junta } = require('./aligera.js');

test('una hecha de hace más de dos días se marca, y el resumen de rastro se queda', () => {
  const ahora = Date.now();
  const s = aligera({ tasks: [
    { file: 'A.md', status: 'done', cierre: ahora - 3 * 864e5, rastro: { reabre: 2, vueltas: 1, cerro: 'Me' }, title: 'A', body: 'nota', proyecto: 'P' },
    { file: 'B.md', status: 'done', cierre: ahora - 3600e3, rastro: { reabre: 1 }, title: 'B' },
    { file: 'C.md', status: 'active', cierre: 0, rastro: { reabre: 0 }, title: 'C' },
  ] }, ahora);
  ok.equal(s.tasks[0].floja, 1); ok.equal(s.tasks[0].rastro.reabre, 2); ok.equal(s.tasks[0].rastro.vueltas, 1); ok.equal(s.tasks[0].body, 'nota'); ok.equal(s.tasks[0].proyecto, 'P');
  ok.equal(s.tasks[1].floja, undefined); ok.equal(s.tasks[1].rastro.reabre, 1);
  ok.equal(s.tasks[2].rastro.reabre, 0);
});

test('el recorte manda solo lo cambiado y lo que se fue; juntarlo devuelve la lista', () => {
  const antes = { rev: '1', tasks: [{ file: 'A.md', title: 'A' }, { file: 'B.md', title: 'B' }], chats: [] };
  const ahora = { rev: '2', tasks: [{ file: 'A.md', title: 'A2' }, { file: 'C.md', title: 'C' }], chats: [1] };
  const d = recorte(antes, ahora);
  ok.equal(d.delta, true); ok.deepEqual(d.tasks.map(t => t.file), ['A.md', 'C.md']); ok.deepEqual(d.fuera, ['B.md']);
  const j = junta(antes, d);
  ok.deepEqual(j.tasks.map(t => t.file).sort(), ['A.md', 'C.md']); ok.equal(j.tasks.find(t => t.file === 'A.md').title, 'A2'); ok.equal(j.delta, undefined);
});
