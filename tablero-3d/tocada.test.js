// node --test : el aro de lo recién tocado se apaga solo, y «Deshacer» avisa de lo que entra y sale.
const test = require('node:test'), ok = require('node:assert/strict');

test('la pila avisa al entrar y al salir, y sigue siendo una lista', async () => {
  const { Pila } = await import('./pila.js'), u = new Pila, l = []; u.avisa = (x, entra) => l.push([x.file, entra]);
  u.push({ file: 'a' }); u.push({ file: 'b' }); ok.equal(u.pop().file, 'b'); u.pop(); ok.equal(u.pop(), undefined);
  ok.deepEqual(l, [['a', true], ['b', true], ['b', false], ['a', false]]);
});
test('el aro: quieto sin pedir fotogramas, se funde al final y desaparece', async () => {
  // tocada.js importa three, que aquí no hay: se prueba su cuenta sola
  const src = require('node:fs').readFileSync(__dirname + '/tocada.js', 'utf8').replace(/import .*?;/, '').replace(/export function crearTocada[\s\S]*/, ''), { luz, DURA, FUNDE } = await import('data:text/javascript,' + encodeURIComponent(src));
  ok.equal(luz(0)[0], 1); ok.ok(luz(0)[1] >= DURA - FUNDE, 'un solo fotograma hasta que empieza a irse');
  const [k, pide] = luz(DURA - FUNDE / 2); ok.ok(k > .4 && k < .6); ok.equal(pide, 0); ok.deepEqual(luz(DURA), [0, Infinity]);
  ok.deepEqual(luz(DURA - 1, true), [1, Infinity], 'con «Quietas» no se funde');
});
