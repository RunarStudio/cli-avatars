// node --test : qué IA puede crear tareas con «tarea.js nueva». Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), F = path.join(D, 'permisos.json');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
const { state } = require('./server.js'), { crean, pon } = require('./permisos.js');
const tarea = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }), notas = () => fs.readdirSync(T).filter(f => f.endsWith('.md'));
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.rmSync(F, { recursive: true, force: true }); fs.mkdirSync(T); });

test('de entrada pueden las tres', () => { ok.deepEqual(crean(), { Claude: true, Cursor: true, Grok: true }); ok.deepEqual(state().crean, crean()); ok.equal(tarea('nueva', 'Claude', 'A').status, 0); ok.deepEqual(notas(), ['A.md']); });
test('la apagada no crea nada y se le dice qué hacer; las otras siguen', () => {
  pon({ ia: 'Cursor', si: false }); const r = tarea('nueva', 'cursor', 'Arreglar el pie'); ok.equal(r.status, 1); ok.match(r.stderr, /Cursor no puede crear tareas/); ok.match(r.stderr, /pedírsela/); ok.match(r.stderr, /preguntar Cursor/); ok.equal(r.stdout, ''); ok.deepEqual(notas(), []);
  ok.equal(tarea('nueva', 'Claude', 'B').status, 0); ok.deepEqual(state().crean, { Claude: true, Cursor: false, Grok: true }); pon({ ia: 'Cursor', si: true }); ok.equal(tarea('nueva', 'Cursor', 'C').status, 0);
});
test('apagada, firma, pregunta y suelta igual en las que ya hay', () => {
  tarea('nueva', 'Claude', 'A'); tarea('soltar', 'Claude', 'A'); pon({ ia: 'Claude', si: false });
  for (const a of [['empezar', 'Claude', 'A'], ['preguntar', 'Claude', 'A', '¿Creo otra?'], ['soltar', 'Claude', 'A'], ['lista', 'Claude']]) ok.equal(tarea(...a).status, 0, a[0]);
});
test('es de cada carpeta de tareas', () => { pon({ ia: 'Grok', si: false }); const o = path.join(D, 'otras'); fs.mkdirSync(o, { recursive: true }); ok.equal(tarea('nueva', 'Grok', 'A', '--tasks', o).status, 0); ok.equal(tarea('nueva', 'Grok', 'A').status, 1); });
test('con el archivo roto pueden todas, y se puede volver a apagar', () => { for (const x of ['{', 'null', '[]', JSON.stringify({ [T]: 3 }), JSON.stringify({ [T]: { Claude: 'no' } })]) { fs.writeFileSync(F, x); ok.deepEqual(crean(), { Claude: true, Cursor: true, Grok: true }, x); pon({ ia: 'Claude', si: false }); ok.equal(crean().Claude, false); } });
test('una IA que no existe, o algo que no es sí o no, se rechaza', () => { for (const x of [{ ia: 'Pepe', si: false }, { ia: '__proto__', si: false }, { ia: 'Claude' }, { ia: 'Claude', si: 'no' }]) ok.throws(() => pon(x)); ok.equal(fs.existsSync(F), false); });
test('si no se puede guardar, lo dice', () => { fs.mkdirSync(F); ok.throws(() => pon({ ia: 'Claude', si: false }), /guardar/); ok.deepEqual(fs.readdirSync(D).filter(f => /tmp/.test(f)), []); });
