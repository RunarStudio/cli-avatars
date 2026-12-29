// node --test : soltar entre dos, mover, fijadas, la que se va, varias a la vez y no salirse del suelo.
const test = require('node:test'), ok = require('node:assert/strict');
let O; test.before(async () => { O = await import('./orden.js'); });
const L = s => [...s].map((f, i) => ({ f, i })).filter(x => x.f !== '_'), col = (s, llegan, o = {}) => {
  const suyos = [...s].map((f, i) => llegan.includes(f) ? i : -1).filter(i => i >= 0), otros = L(s).filter(x => !llegan.includes(x.f)), r = O.acomoda({ otros, suyos, n: llegan.length, ...o }), out = [];
  for (const x of otros) out[r.corren[x.f] ?? x.i] = x.f; r.suelto.forEach((i, j) => { ok.equal(out[i], undefined, 'dos en un hueco'); out[i] = llegan[j]; }); return Array.from(out, x => x ?? '_').join(''); };

test('una que llega de fuera abre hueco y las de detrás se corren', () => {
  ok.equal(col('ABC', 'X', { en: 1 }), 'AXBC'); ok.equal(col('ABC', 'X', { en: 0 }), 'XABC'); ok.equal(col('ABC', 'X', { en: 3 }), 'ABCX');
  ok.equal(col('AB_C', 'X', { en: 1 }), 'AXBC', 'el primer hueco libre absorbe el empujón');
});
test('en un sitio libre no se mueve nadie', () => { ok.equal(col('AB__C', 'X', { en: 3 }), 'AB_XC'); ok.equal(col('AB___', 'A', { en: 4 }), '_B__A'); ok.equal(col('ABC', 'B', { en: 1 }), 'ABC'); });
test('dentro de su columna sube y baja', () => { ok.equal(col('ABCD', 'A', { en: 3 }), 'BCAD'); ok.equal(col('ABCD', 'A', { en: 1 }), 'ABCD'); ok.equal(col('ABCD', 'D', { en: 1 }), 'ADBC'); ok.equal(col('ABCD', 'A', { en: 4, cabe: 4 }), 'BCDA'); });
test('las fijadas van delante y nadie se les cuela', () => {
  const r = O.acomoda({ otros: [{ f: 'B', i: 1 }, { f: 'C', i: 2 }], en: 0, fijas: 1 }); ok.deepEqual(r, { suelto: [1], corren: { B: 2, C: 3 } });
  ok.deepEqual(O.acomoda({ otros: [{ f: 'B', i: 1 }, { f: 'C', i: 2 }], n: 0, fijas: 2 }).corren, { B: 2, C: 3 }, 'llega otra fijada');
});
test('la que se va deja su hueco y nadie se corre', () => ok.deepEqual(O.acomoda({ otros: [{ f: 'A', i: 0 }, { f: 'C', i: 2 }], n: 0 }).corren, {}));
test('si caben, ninguna se sale del suelo', () => { ok.equal(col('_ABC', 'X', { en: 4, cabe: 4 }), 'ABCX'); ok.equal(col('_B', 'X', { en: 1, cabe: 2 }), 'XB'); ok.equal(col('AB', 'X', { en: 1, cabe: 2 }), 'AXB', 'llena, crece'); });
test('varias juntas, en su orden', () => { ok.equal(col('ABCD', 'AB', { en: 3 }), 'CABD'); ok.equal(col('ABCD', 'AC', { en: 4, cabe: 4 }), 'BDAC'); ok.equal(col('ABC', 'XY', { en: 1 }), 'AXYBC'); ok.equal(col('AB_D', 'AB', { en: 2 }), '__ABD'); });
test('entre dos cajas es el mismo hueco por los dos lados', () => {
  const s = [[0, 0], [3, 0], [0, 2], [3, 2]], si = () => true; ok.equal(O.hueco({ x: .9, z: 0 }, s, si, 2), 1); ok.equal(O.hueco({ x: 2.1, z: 0 }, s, si, 2), 1); ok.equal(O.hueco({ x: 3.4, z: 2 }, s, () => false, 2), 3);
  const u = [[0, 0], [0, 2]]; ok.equal(O.hueco({ x: 1, z: .6 }, u, si, 1), 1); ok.equal(O.hueco({ x: 1, z: 1.6 }, u, si, 1), 1);
});
test('subir y bajar: la vecina, sin las fijadas ni «Hecho»', () => {
  const l = [{ file: 'a', i: 2 }, { file: 'b', i: 5 }, { file: 'p', i: 0, fijada: '1' }], s = t => t.i; ok.equal(O.vecina(l[1], l, -1, s).file, 'a'); ok.equal(O.vecina(l[0], l, -1, s), undefined); ok.equal(O.vecina(l[2], l, 1, s), undefined); ok.equal(O.vecina({ ...l[0], status: 'done' }, l, 1, s), undefined);
});
test('deshacer solo recoloca a quien sigue en la columna', () => {
  const s = { a: { c: 'x', i: 0 }, b: { c: 'x', i: 1 } }, era = O.pon(s, { a: { c: 'x', i: 1 }, b: { c: 'x', i: 2 } }); s.b = { c: 'y', i: 4 }; O.vuelve(s, era); ok.deepEqual(s, { a: { c: 'x', i: 0 }, b: { c: 'y', i: 4 } });
});
