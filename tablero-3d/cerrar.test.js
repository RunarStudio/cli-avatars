// node --test : cuándo se pregunta antes de pasar una tarea a «Hecho», y con qué frase. Sin navegador.
const test = require('node:test'), ok = require('node:assert/strict');
let motivo, peor; test.before(async () => { ({ motivo, peor } = await import('./cerrar.js')); });
const de = (body, ...ias) => motivo({ body }, ias);
test('sin motivo no hay pregunta', () => { for (const b of ['', '- [x] a\n- [X] b', 'texto\n- a', '```\n- [ ] código\n```']) ok.equal(de(b).frase, ''); });
test('dice lo que queda y quién está en ella', () => {
  ok.equal(de('- [ ] a').frase, 'Queda 1 casilla sin marcar.'); ok.equal(de('- [x] a\r\n- [ ] b\r\n  - [ ] c').frase, 'Quedan 2 casillas sin marcar.'); ok.equal(de('', 'Claude').frase, 'Claude está trabajando en ella.');
  ok.equal(de('- [ ] a', 'Claude', 'Grok').frase, 'Queda 1 casilla sin marcar y Claude y Grok están trabajando en ella.'); ok.equal(de('', 'Claude', 'Cursor', 'Grok').frase, 'Claude, Cursor y Grok están trabajando en ella.');
});
test('las subtareas abiertas también se dicen, y una más vuelve a preguntar', () => {
  ok.equal(motivo({ body: '' }, [], 1).frase, 'Queda 1 subtarea abierta.'); ok.equal(motivo({ body: '- [ ] a\n- [ ] b' }, ['Claude'], 2).frase, 'Quedan 2 casillas sin marcar, quedan 2 subtareas abiertas y Claude está trabajando en ella.');
  ok.equal(peor(motivo({ body: '' }, [], 1), motivo({ body: '' }, [], 2)), true); ok.equal(peor(motivo({ body: '' }, [], 2), motivo({ body: '' }, [], 1)), false);
});
test('al confirmar solo se pregunta otra vez si hay algo que no se había dicho', () => {
  const a = de('- [ ] a', 'Claude'); ok.equal(peor(a, de('- [ ] a', 'Claude')), false); ok.equal(peor(a, de('- [x] a')), false); ok.equal(peor(a, de('- [ ] a\n- [ ] b', 'Claude')), true); ok.equal(peor(a, de('- [ ] a', 'Grok')), true);
});
