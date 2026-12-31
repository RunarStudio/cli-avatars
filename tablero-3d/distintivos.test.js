// node --test : cuándo sale el clip de lo adjunto. Pásalo si tocas distintivos.js
const test = require('node:test'), ok = require('node:assert/strict');
let M; test.before(async () => { M = await import('./distintivos.js'); });
const a = (tipo, cita, estado = 'ok') => ({ tipo, cita, estado }), t = (...archivos) => ({ favorita: '1', archivos });

test('una nota de voz o una nota aparte sí; una imagen, un archivo citado o uno que falta, no', () => {
  ok.equal(M.adjuntos(t(a('audio', 'adjuntos/v.webm'), a('md', 'adjuntos/Ideas.md'), a('imagen', 'adjuntos/f.png'))), 2);
  for (const x of [a('imagen', 'adjuntos/f.png'), a('md', 'docs/plan.md'), a('md', 'otros/adjuntos/x.md'), a('audio', 'adjuntos/v.webm', 'falta')]) { ok.equal(M.adjuntos(t(x)), 0, x.cita); ok.equal(M.htmlAdjuntos(t(x)), ''); }
  ok.equal(M.adjuntos({}), 0);
});
test('va el último, para ceder el sitio a los que pone el dueño', () => { const l = M.distintivos({ ...t(a('audio', 'adjuntos/v.webm')), talla: 'M', ambito: 'trabajo' }); ok.deepEqual(l.map(x => x.k), ['favorita', 'talla', 'trabajo', 'adjunto']); ok.equal(l.at(-1).d, '1 adjunto'); });
test('subtareas abiertas y una fecha en el siguiente paso; en una hecha, la fecha ya no', () => {
  ok.deepEqual(M.distintivos({ next: 'Entregar el 31/12' }, { abiertas: 2 }).map(x => x.d), ['2 subtareas abiertas', 'El siguiente paso habla de una fecha: «31/12»']);
  ok.deepEqual(M.distintivos({ next: 'Entregar el 31/12', status: 'done' }, { abiertas: 0 }), []);
});
