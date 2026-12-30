// node --test : los gestos sobre las tarjetas del móvil. Cuándo es de lado, dónde no empieza y a qué zona lleva cada uno.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const g = () => import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(__dirname, 'gestos.js'), 'utf8')));

test('desplazar gana mientras no sea claramente de lado', async () => {
  const { eje } = await g();
  ok.equal(eje(6, 4), ''); ok.equal(eje(-30, 5), 'x'); ok.equal(eje(30, -10), 'x');
  ok.equal(eje(20, 14), 'y'); ok.equal(eje(2, 40), 'y');
});
test('el borde de la pantalla es del teléfono', async () => {
  const { empieza } = await g();
  ok.equal(empieza(10, 390), false); ok.equal(empieza(380, 390), false); ok.equal(empieza(24, 390), true); ok.equal(empieza(200, 390), true);
});
test('hace falta un tercio de la tarjeta', async () => {
  const { cumple } = await g();
  ok.equal(cumple(119, 360), false); ok.equal(cumple(120, 360), true); ok.equal(cumple(-130, 360), true);
});
test('a la izquierda aparca, a la derecha la devuelve, y donde no cambia nada no se mueve', async () => {
  const { destino } = await g();
  for (const z of ['mine', 'claude', 'wait']) ok.equal(destino(z, -1), 'parked');
  for (const z of ['claude', 'wait', 'parked', 'done']) ok.equal(destino(z, 1), 'mine');
  ok.equal(destino('mine', 1), ''); ok.equal(destino('parked', -1), ''); ok.equal(destino('done', -1), '');
});
