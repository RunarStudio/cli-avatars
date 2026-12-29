// node --test : los pasos que se marcan desde la caja y qué toque cuenta como suyo. Sin navegador ni notas.
const test = require('node:test'), ok = require('node:assert/strict');
let pasosDe, acierta, cuenta;
test.before(async () => { ({ pasosDe, acierta } = await import('./pasos.js')); ({ cuenta } = await import('./casillas.js')); });

test('cada paso con la línea que marca tick()', () => {
  const nota = '# T\r\n\r\n- [x] uno\r\n- normal\r\n  - [ ] dos\r\n    sigue aquí\r\n```\r\n- [ ] no\r\n```\r\n1. [X] tres';
  ok.deepEqual(pasosDe(nota), [{ n: 2, hecho: true, texto: 'uno', nivel: 0 }, { n: 4, hecho: false, texto: 'dos sigue aquí', nivel: 1 }, { n: 9, hecho: true, texto: 'tres', nivel: 0 }]);
  const L = nota.split(/\r?\n/); for (const p of pasosDe(nota)) ok.match(L[p.n], /\[[ xX]\]/);
});
test('son los mismos que cuenta la caja', () => {
  for (const n of ['', 'texto', '- [ ] a\n- [x] b\n~~~\n- [x] c\n~~~\n* [X] d']) { const l = pasosDe(n), c = cuenta(n); ok.deepEqual([l.filter(p => p.hecho).length, l.length], [c.hechas, c.total]); }
});
test('con el dedo, 44 px como poco; con el ratón, lo que se ve', () => {
  const r = { left: 100, right: 114, top: 50, bottom: 60 };
  ok.ok(acierta(r, 107, 55)); ok.ok(!acierta(r, 86, 55)); ok.ok(acierta(r, 86, 55, true, 120)); ok.ok(acierta(r, 107, 76, true, 120)); ok.ok(!acierta(r, 84, 55, true, 120)); ok.ok(!acierta(r, 107, 78, true, 120));
});
test('en una caja pequeña, media caja sigue abriendo la tarea, y en una ilegible, toda', () => {
  const r = { left: 100, right: 110, top: 50, bottom: 56 };
  ok.ok(acierta(r, 119, 53, true, 70)); ok.ok(!acierta(r, 124, 53, true, 70)); ok.ok(!acierta(r, 105, 53, true, 40)); ok.ok(acierta(r, 105, 53, false, 40));
});
