// node --test : cuántas casillas de una nota están marcadas. Sin navegador ni notas.
const test = require('node:test'), ok = require('node:assert/strict');
let cuenta, vallas;
test.before(async () => { ({ cuenta, vallas } = await import('./casillas.js')); });
const da = (texto, hechas, total) => ok.deepEqual(cuenta(texto), { hechas, total });

test('guion, asterisco, más, números y x mayúscula', () => da('- [x] a\n* [X] b\n+ [ ] c\n1. [x] d\n2) [ ] e', 3, 5));
test('dentro de otras, con espacios o tabuladores', () => da('- [x] a\n  - [ ] b\n\t- [x] c\n      1. [ ] d', 2, 4));
test('una nota de Windows cuenta igual', () => da('# T\r\n\r\n- [x] a\r\n- [ ] b\r\n', 1, 2));
test('sin casillas no hay cuenta', () => { da('', 0, 0); da('- a\n- b\ntexto con [x] y [ ]\n[x] suelta\n> - [ ] citada', 0, 0); });
test('lo que no es una casilla no cuenta', () => da('- [] a\n- [y] b\n- [x]pegada\n- [x](https://example.com) enlace\n-[ ] sin espacio', 0, 0));
test('dentro de un bloque de código no cuentan', () => {
  da('- [x] a\n```\n- [ ] no\n```\n- [ ] b', 1, 2); da('~~~md\n- [ ] no\n```\n- [ ] no\n~~~\n- [x] sí', 1, 1);
  da('- [x] a\n  ```\n  - [ ] no\n  ```\n  - [ ] sí', 1, 2);
});
test('un bloque se cierra con las mismas marcas o más, y sin cerrar llega al final', () => {
  da('````\n```\n- [ ] no\n````\n- [ ] sí', 0, 1); da('```\n- [ ] no\n``` js\n- [ ] no', 0, 0);
});
test('tres comillas en la misma línea no abren un bloque', () => da('```código``` suelto\n- [x] a', 1, 1));
test('vallas dice qué líneas son de cada bloque', () => {
  const [a, b, c, d, e] = vallas(['x', '```', 'y', '```', '~~~']); ok.equal(a, null); ok.equal(b, c); ok.equal(c, d); ok.deepEqual([b.ini, b.fin], [1, 3]); ok.notEqual(d, e); ok.equal(e.fin, undefined);
});
