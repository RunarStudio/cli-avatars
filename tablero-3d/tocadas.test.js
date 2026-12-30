// node --test : qué es «hoy», «ayer» y «esta semana» para una nota.
const test = require('node:test'), ok = require('node:assert/strict');
let T;
test.before(async () => { T = await import('./tocadas.js'); });
const es = (nota, ahora) => ['hoy', 'ayer', 'semana'].filter(c => T.tocada(+new Date(nota), c, new Date(ahora)));

test('un miércoles: hoy, ayer, el lunes y el domingo', () => {
  const x = '2026-12-30T09:00';
  ok.deepEqual(es('2026-12-30T00:00', x), ['hoy', 'semana']);
  ok.deepEqual(es('2026-12-29T23:59', x), ['ayer', 'semana']);
  ok.deepEqual(es('2026-12-28T00:00', x), ['semana']);
  ok.deepEqual(es('2026-12-27T23:59', x), []);
});
test('en lunes, ayer es domingo y queda fuera de la semana', () => ok.deepEqual(es('2026-12-27T12:00', '2026-12-28T08:00'), ['ayer']));
test('en domingo, la semana sigue siendo la del lunes', () => { ok.deepEqual(es('2026-12-21T08:00', '2026-12-27T20:00'), ['semana']); ok.deepEqual(es('2026-12-20T23:00', '2026-12-27T20:00'), []); });
test('ayer, también al cambiar de año', () => ok.deepEqual(es('2026-12-31T18:00', '2027-01-01T01:00'), ['ayer', 'semana']));
test('sin fecha no se ha tocado', () => ok.equal(T.tocada(0, 'semana'), false));
