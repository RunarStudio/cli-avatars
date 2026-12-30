// node --test : la nota de cierre es opcional y se recorta.
const test = require('node:test'), ok = require('node:assert/strict');

test('nota de cierre: vacía no vale, larga se corta, espacios se juntan', async () => {
  const { textoCierre } = await import('./cierre-nota.js');
  ok.equal(textoCierre(''), '');
  ok.equal(textoCierre('  listo   ya  '), 'listo ya');
  ok.equal(textoCierre('x'.repeat(250)).length, 200);
});
