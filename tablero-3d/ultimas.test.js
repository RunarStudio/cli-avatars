// node --test : las últimas acciones: qué dice cada una, cuáles salen y cuál se puede deshacer.
const test = require('node:test'), ok = require('node:assert/strict');
let U; test.before(async () => { U = await import('./ultimas.js'); });
const z = (id, t, o = {}) => ({ id, t, toca: '', pr: 'Alta', ...o }), t = { title: 'A', fijada: '1', archivada: '' };

test('dice lo que se hizo, no lo que había', () => {
  const de = (set, zona) => U.dice({ file: 'a.md', set }, t, zona);
  ok.equal(de({ status: 'active', toca: 'Me' }, z('claude', 'IAs')), 'Pasa a «IAs»'); ok.equal(de({ status: 'active' }, z('done', 'Hecho')), 'Hecha'); ok.equal(de({ toca: 'Me' }, z('wait', 'Otros', { toca: 'Ana' })), 'Depende de Ana'); ok.equal(de({ status: 'active' }, z('wait', 'Otros', { toca: 'Me' })), 'Pasa a «Otros»');
  ok.equal(de({ priority: 'low' }, z('mine', 'Me toca')), 'Prioridad alta'); ok.equal(de({ next: 'x' }), 'Siguiente paso'); ok.equal(de({ fijada: '' }), 'Fijada'); ok.equal(de({ proxima: '', iteraciones: '', status: 'active' }), 'Hecha esta vez'); ok.equal(de({ loquesea: 1 }), 'Guardada');
});
test('lo que no es un campo de la nota también tiene nombre', () => {
  const de = u => U.dice(u); ok.equal(de({ text: {} }), 'Nota guardada'); ok.equal(de({ titulo: 'B' }), 'Otro nombre'); ok.equal(de({ papelera: 'id' }), 'A la papelera'); ok.equal(de({ copia: 1 }), 'Duplicada'); ok.equal(de({ orden: {} }), 'Cambia de sitio'); ok.equal(de({ vuelta: {} }), 'Vuelve a una versión de antes'); ok.equal(de({ lote: {} }), 'Archivadas'); ok.equal(de({ avatares: [1, 2] }), 'Avatares cambiados'); ok.equal(de({ avatares: [1] }), 'Avatar cambiado');
});
test('las cinco últimas, la más nueva primero, y solo esa se deshace', () => {
  const l = [1, 2, 3, 4, 5, 6, 7].map(n => ({ file: n + '.md', que: 'q' + n, hora: n })), u = U.ultimas(l, f => 'T' + f[0]);
  ok.deepEqual(u.map(x => x.que), ['q7', 'q6', 'q5', 'q4', 'q3']); ok.deepEqual(u.map(x => x.deshace), [true, false, false, false, false]); ok.equal(u[0].t, 'T7');
  ok.deepEqual(U.ultimas([], f => f), []); ok.equal(U.ultimas([{ avatares: [1], que: 'x' }], () => 'no')[0].t, ''); ok.equal(l.length, 7, 'no toca la pila');
});
