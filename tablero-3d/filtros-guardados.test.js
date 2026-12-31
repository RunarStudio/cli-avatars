// node --test : los filtros guardados con un nombre. Con una carpeta temporal. Pásalo si tocas filtros-guardados.js
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), F = path.join(D, 'filtros-guardados.json');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.mkdirSync(T);
const { state } = require('./server.js'), { lista, pon, TOPE } = require('./filtros-guardados.js');
test.beforeEach(() => fs.rmSync(F, { recursive: true, force: true }));

test('se guarda, cambia de nombre en su sitio y se borra; la página los recibe', () => {
  ok.deepEqual(lista(), []); pon({ n: '  Lo  mío ', l: ['mine', 'p:orbita', 'mine'], q: ' luna ' }); pon({ n: 'Claude', l: ['Claude'] });
  ok.deepEqual(state().filtros, [{ n: 'Lo mío', l: ['mine', 'p:orbita'], q: 'luna' }, { n: 'Claude', l: ['Claude'], q: '' }]);
  ok.deepEqual(pon({ antes: 'Lo mío', n: 'lo Mío' }).filtros[0], { n: 'lo Mío', l: ['mine', 'p:orbita'], q: 'luna' }); ok.deepEqual(pon({ antes: 'lo Mío' }).filtros.map(x => x.n), ['Claude']);
});
test('ni sin nombre, ni vacío, ni repetido, ni largo, ni más de doce', () => {
  pon({ n: 'a', q: 'x' }); for (const x of [{ n: ' ', q: 'x' }, { n: 'b' }, { n: 'b', l: 'mine' }, { n: 'A', q: 'x' }, { n: 'x'.repeat(41), q: 'x' }]) ok.throws(() => pon(x), { code: 400 });
  for (let i = 1; i < TOPE; i++) pon({ n: 'f' + i, q: 'x' }); ok.equal(TOPE, 12); ok.throws(() => pon({ n: 'otro', q: 'x' }), /borra uno/); ok.throws(() => pon({ antes: 'a', n: 'F1' }), /ese nombre/); pon({ antes: 'a', n: 'b' }); ok.equal(lista()[0].n, 'b');
});
test('el que se cambió desde otro sitio no se pisa', () => { pon({ n: 'a', q: 'x' }); for (const x of [{ antes: 'z', n: 'b' }, { antes: 'z' }]) ok.throws(() => pon(x), { code: 409 }); ok.equal(lista().length, 1); });
test('con el archivo roto no hay ninguno y se puede guardar; los de otra carpeta siguen', () => {
  for (const x of ['{', 'null', '[]', JSON.stringify({ [T]: 3 }), JSON.stringify({ [T]: [null, 3, { n: 'z' }] })]) { fs.writeFileSync(F, x); ok.deepEqual(lista(), [], x); pon({ n: 'a', q: 'x' }); ok.equal(lista().length, 1); }
  fs.writeFileSync(F, JSON.stringify({ otra: ['z'] })); pon({ n: 'a', q: 'x' }); ok.deepEqual(JSON.parse(fs.readFileSync(F)).otra, ['z']);
});
test('con la cámara: limpia, y sin ella todo sigue igual', () => {
  pon({ n: 'a', q: 'x', v: { az: 0, el: 1, zoom: 2, x: .5, z: 3, entero: false, tel: true, c: 'mine', otra: '<b>' } }); pon({ n: 'b', q: 'x', v: { az: 'no' } });
  ok.deepEqual(lista(), [{ n: 'a', l: [], q: 'x', v: { az: 0, el: 1, zoom: 2, x: .5, z: 3, entero: false, tel: true, c: 'mine' } }, { n: 'b', l: [], q: 'x' }]);
  ok.equal(pon({ antes: 'a', n: 'c' }).filtros[0].v.zoom, 2); ok.equal(pon({ n: 'd', q: 'x', v: { az: 0, el: 1, zoom: 1, c: '../x' } }).filtros[2].v.c, '');
});
