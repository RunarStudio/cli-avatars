// node --test : la huella cambia si cambia un archivo, y no hace falta leer las notas.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { huella } = require('./huella.js');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-h-'));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('la huella sigue el archivo y no su contenido leído', () => {
  fs.writeFileSync(path.join(D, 'A.md'), 'uno');
  const a = huella({ TASKS: D });
  ok.equal(huella({ TASKS: D }), a);
  fs.writeFileSync(path.join(D, 'A.md'), 'dos y más');
  ok.notEqual(huella({ TASKS: D }), a);
});
