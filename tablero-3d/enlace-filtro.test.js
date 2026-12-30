// node --test : el enlace a un filtro, ida y vuelta, y qué se hace con lo que no existe. Sin navegador.
const test = require('node:test'), ok = require('node:assert/strict');
let M, llano; test.before(async () => { M = await import('./enlace-filtro.js'); ({ llano } = await import('./filtros.js')); });
const loc = { origin: 'http://127.0.0.1:8765', pathname: '/' }, vuelve = (l, q) => M.deHash(new URL(M.enlaceFiltro(loc, l, q)).hash);

test('ida y vuelta: tildes, etiquetas y texto con signos', () => {
  for (const [l, q] of [[['mine', 'Claude'], ''], [[llano('e:Diseño'), 'e:a, b & c'], 'año = 100% (ya)!'], [[], 'cañón #3 🚀'], [['vieja', 'hoy'], "l'hora"], [[llano('p:Mapa del Cielo')], '']]) ok.deepEqual(vuelve(l, q), { l, q });
  ok.match(M.enlaceFiltro(loc, ['e:a b'], 'x'), /^http:\/\/127\.0\.0\.1:8765\/#filtros=e%3Aa%20b&buscar=x$/);
});
test('a mano, cortado o repetido también se lee', () => {
  ok.deepEqual(M.deHash('#buscar=café&filtros=mine,,mine, late'), { l: ['mine', 'late'], q: 'café' });
  ok.deepEqual(M.deHash('#filtros=e:dise%C3%B1o%ZZ'), { l: [llano('e:diseño%zz')], q: '' });
  ok.deepEqual(M.deHash('#buscar=a=b'), { l: [], q: 'a=b' });
});
test('lo que no es un filtro no hace nada', () => { for (const h of ['', '#', '#tarea=filtros=mine', '#filtros=', '#filtros=,&buscar=%20', '#otro=1']) ok.equal(M.deHash(h), undefined, h); });
test('los desconocidos y los vacíos se apartan, y «constructor» no es un filtro', () => {
  const FIL = { mine: [], late: [], 'e:web': [] };
  ok.deepEqual(M.reparte(['mine', 'late', 'constructor', 'e:no', 'e:web'], FIL, f => f !== 'late'), { pon: ['mine', 'e:web'], no: ['constructor', 'e:no'], vacios: ['late'] });
});
