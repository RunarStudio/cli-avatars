// node --test : las respuestas frecuentes guardadas. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), F = path.join(D, 'frecuentes.json');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.mkdirSync(T);
const { state } = require('./server.js'), { lista, pon, TOPE } = require('./frecuentes.js');
test.beforeEach(() => fs.rmSync(F, { recursive: true, force: true }));

test('se añade, se cambia en su sitio y se borra; la página las recibe', () => {
  ok.deepEqual(lista(), []); pon({ s: '  Sí,\n adelante ' }); pon({ s: 'Espera a mañana' }); ok.deepEqual(state().frecuentes, ['Sí, adelante', 'Espera a mañana']);
  ok.deepEqual(pon({ antes: 'Sí, adelante', s: 'Adelante' }).frecuentes, ['Adelante', 'Espera a mañana']); ok.deepEqual(pon({ antes: 'Adelante' }).frecuentes, ['Espera a mañana']);
});
test('ni vacía, ni repetida, ni larga, ni más de veinte', () => {
  pon({ s: 'a' }); for (const x of [{ s: ' ' }, { s: 3 }, { s: 'a' }, { s: 'x'.repeat(501) }]) ok.throws(() => pon(x), { code: 400 });
  for (let i = 1; i < TOPE; i++) pon({ s: 'r' + i }); ok.throws(() => pon({ s: 'otra' }), /borra una/); pon({ antes: 'a', s: 'b' }); ok.equal(lista().length, TOPE); ok.equal(lista()[0], 'b');
});
test('la que se cambió desde otro sitio no se pisa', () => { pon({ s: 'a' }); ok.throws(() => pon({ antes: 'z', s: 'b' }), { code: 409 }); ok.throws(() => pon({ antes: 'z' }), { code: 409 }); ok.deepEqual(lista(), ['a']); });
test('con el archivo roto no hay ninguna y se puede guardar; las de otra carpeta siguen', () => {
  for (const x of ['{', 'null', '[]', JSON.stringify({ [T]: 3 })]) { fs.writeFileSync(F, x); ok.deepEqual(lista(), [], x); pon({ s: 'a' }); ok.deepEqual(lista(), ['a']); }
  fs.writeFileSync(F, JSON.stringify({ otra: ['z'] })); pon({ s: 'a' }); ok.deepEqual(JSON.parse(fs.readFileSync(F)).otra, ['z']);
});
