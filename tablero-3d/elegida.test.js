// node --test : a qué caja se pasa con cada flecha y por cuál se empieza. Sin navegador ni three.js.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
let vecina, primera;
test.before(async () => { const s = fs.readFileSync(path.join(__dirname, 'elegida.js'), 'utf8').replace(/^import .*$/m, ''); ({ vecina, primera } = await import('data:text/javascript,' + encodeURIComponent(s))); });
const I = [-1, 0], D = [1, 0], A = [0, -1], B = [0, 1];
// Dos zonas de 2 columnas con un pasillo entre ellas, y una fila suelta debajo
const L = [['a', 0, 0], ['b', 3.4, 0], ['c', 0, 2.4], ['d', 3.4, 2.4], ['e', 9, 0], ['f', 12.4, 0], ['g', 9, 7], ['h', 1, 14]].map(([f, x, z]) => ({ f, x, z }));

test('la de al lado, también al cruzar de zona', () => {
  for (const [de, d, a] of [['a', D, 'b'], ['b', D, 'e'], ['e', I, 'b'], ['a', B, 'c'], ['d', A, 'b'], ['d', D, 'e'], ['e', B, 'g'], ['c', B, 'h'], ['g', A, 'e']]) ok.equal(vecina(L, de, d), a, de + '→' + a);
});
test('en el borde no hay a dónde ir, y una que ya no está no rompe nada', () => { ok.equal(vecina(L, 'a', I), undefined); ok.equal(vecina(L, 'f', D), undefined); ok.equal(vecina(L, 'a', A), undefined); ok.equal(vecina(L, 'z', A), undefined); ok.equal(vecina([], 'a', A), undefined); });
test('con el tablero girado, derecha es la derecha de la pantalla', () => { const l = [{ f: 'o', x: 0, z: 0 }, { f: 'x', x: 3, z: 0 }, { f: 'z', x: 0, z: -3 }]; ok.equal(vecina(l, 'o', D, Math.PI / 2), 'z'); ok.equal(vecina(l, 'o', B, Math.PI / 2), 'x'); });
test('desde cualquiera se llega a todas', () => {
  for (const { f } of L) { const v = new Set([f]), cola = [f]; while (cola.length) { const x = cola.pop(); for (const d of [I, D, A, B]) { const n = vecina(L, x, d); if (n && !v.has(n)) { v.add(n); cola.push(n); } } } ok.equal(v.size, L.length, 'desde ' + f); }
});
test('se empieza arriba a la izquierda', () => { ok.equal(primera(L), 'a'); ok.equal(primera(L.slice().reverse().map(b => b.f === 'a' ? { ...b, z: .4 } : b)), 'a'); ok.equal(primera([]), undefined); });
