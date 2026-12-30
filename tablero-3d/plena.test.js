// node --test : la columna a pantalla completa. Cuándo un dedo tira de ella y cuándo la cierra.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const p = () => import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(__dirname, 'plena.js'), 'utf8')));

test('tira hacia abajo solo desde arriba del todo, y nunca de lado', async () => {
  const { tira } = await p();
  ok.equal(tira(1, 8, true), true); ok.equal(tira(1, 8, false), false);
  ok.equal(tira(1, -8, true), false); ok.equal(tira(9, 4, true), false);
});
test('se cierra al tirar bastante o rápido; un poco y despacio, vuelve', async () => {
  const { cierra } = await p();
  ok.equal(cierra(110, 900), true); ok.equal(cierra(60, 80), true);
  ok.equal(cierra(80, 600), false); ok.equal(cierra(20, 10), false);
});
