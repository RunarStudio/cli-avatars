// node --test : comprime una vez, el código con hash se guarda y el HTML no.
const test = require('node:test'), ok = require('node:assert/strict'), zlib = require('zlib');
const ligero = require('./ligero.js');

test('la segunda vez reutiliza el gzip', () => {
  const b = Buffer.from('hola '.repeat(200));
  const h1 = {}, h2 = {};
  const q = { url: '/lista.js', headers: { 'accept-encoding': 'gzip' } };
  const [, a] = ligero(q, 200, h1, b);
  const n = ligero.hechos.size;
  const [, c] = ligero(q, 200, h2, b);
  ok.equal(ligero.hechos.size, n); ok.deepEqual(a, c); ok.equal(zlib.gunzipSync(a).toString(), b.toString());
});

test('un paquete con hash se puede guardar mucho tiempo', () => {
  const h = {};
  ligero({ url: '/b/abcdef123456/tablero.js', headers: {} }, 200, h, 'x');
  ok.match(h['Cache-Control'], /immutable/); ok.match(h['Cache-Control'], /max-age=31536000/);
});

test('el HTML y la API no se quedan guardados como el código', () => {
  const html = {}, api = {};
  ligero({ url: '/', headers: {} }, 200, html, '<html>');
  ligero({ url: '/api/state', headers: {} }, 200, api, '{}');
  ok.equal(html['Cache-Control'], 'no-cache'); ok.equal(api['Cache-Control'], undefined);
});
