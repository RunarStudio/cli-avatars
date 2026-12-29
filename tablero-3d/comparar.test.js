// node --test : poner en paralelo el texto de dos tareas. Sin navegador ni notas.
const test = require('node:test'), ok = require('node:assert/strict');
let parejas, cuerpo;
test.before(async () => { ({ parejas, cuerpo } = await import('./comparar.js')); });

test('el título no cuenta como diferencia, ni los saltos de Windows', () => {
  const a = cuerpo({ title: 'A', body: '\n# A\r\n\r\nhola\r\n- [ ] uno\r\n' }), b = cuerpo({ title: 'A (copia)', body: '# A (copia)\n\nhola\n- [ ] uno\n' }); ok.equal(a, 'hola\n- [ ] uno'); ok.deepEqual(parejas(a, b), { igual: true, filas: [] });
  ok.equal(cuerpo({ title: 'A', body: '# Otro\nhola' }), '# Otro\nhola');
});
test('lo cambiado queda enfrentado, y lo de una sola deja hueco en la otra', () => {
  ok.deepEqual(parejas('x\nuno\ny\nz', 'x\ndos\ny\nmás\nz').filas, [['=', 'x', 'x'], ['≠', 'uno', 'dos'], ['=', 'y', 'y'], ['≠', null, 'más'], ['=', 'z', 'z']]);
  ok.deepEqual(parejas('a\nb\nc', 'c').filas, [['≠', 'a', null], ['≠', 'b', null], ['=', 'c', 'c']]);
});
test('una vacía: todo es de la otra', () => { ok.deepEqual(parejas('', 'a\nb').filas, [['≠', null, 'a'], ['≠', null, 'b']]); ok.deepEqual(parejas('a', '').filas, [['≠', 'a', null]]); ok.equal(parejas('', '').igual, true); });
test('dos notas enormes salen en un momento, y solo con lo que la otra no tiene', () => {
  const l = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n'), t = Date.now(), r = parejas('solo a\n' + l(3e4, i => 'línea ' + i), l(3e4, i => 'línea ' + (3e4 - 1 - i)) + '\nsolo b\nsolo b');
  ok.ok(Date.now() - t < 1500, Date.now() - t + ' ms'); ok.equal(r.grande, true); ok.deepEqual(r.filas.filter(f => f[0] === '≠'), [['≠', 'solo a', 'solo b'], ['≠', null, 'solo b']]);
  const s = parejas(l(3e4, i => 'línea ' + i), l(3e4, i => i === 15e3 ? 'otra' : 'línea ' + i)); ok.equal(s.grande, undefined); ok.deepEqual(s.filas.filter(f => f[0] === '≠'), [['≠', 'línea 15000', 'otra']]);
});
