// node --test : qué columnas se ven en la «Lista». Pásalo si tocas columnas-lista.js
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const Z = ['permanentes', 'mine', 'claude', 'wait', 'parked', 'done'];
// Sin navegador: movil.js no se carga
const mod = import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(__dirname, 'columnas-lista.js'), 'utf8').replace(/^import .*$/m, 'const conBarra=()=>false;')));

test('se quita y se pone una columna, y siempre queda alguna', async () => {
  const { cambia } = await mod; let f = [];
  for (const z of ['parked', 'done', 'wait', 'claude']) f = cambia(f, Z, z, false);
  ok.deepEqual(f, ['claude', 'wait', 'parked', 'done']); ok.equal(cambia(f, Z, 'mine', false), f, 'la última no se quita');
  ok.deepEqual(cambia(f, Z, 'done', true), ['claude', 'wait', 'parked']); ok.deepEqual(cambia(['permanentes'], Z, 'permanentes', true), []);
});
test('lo guardado que no vale se arregla solo', async () => {
  const { sanea } = await mod;
  ok.deepEqual([sanea(undefined, Z), sanea('done', Z), sanea(['done', 'otra', 'done'], Z), sanea(Z, Z), sanea(Z.slice(1), Z)], [[], [], ['done'], [], []]);
});
