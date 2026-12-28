// node --test : la columna, lo que se abre en ella y su borde van en la misma fila que el tablero. Si no, uno tapa a otro o el tablero se queda sin alto.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

test('todo lo de la columna, en la fila del tablero', () => {
  const fila = /#stage\{grid-area:(\d)\/2\}/.exec(lee('seguimiento.css'))[1];
  for (const [f, id] of [['columna.css', 'borde'], ['bandeja.css', 'bandeja'], ['vestidor.js', 'vestidor']])
    ok.equal(new RegExp('#' + id + '\\{[^}]*grid-area:(\\d)').exec(lee(f))?.[1], fila, id);
});
