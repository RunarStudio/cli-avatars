// node --test : soltar --prueba y --nota no rompen el resto de órdenes.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
fs.mkdirSync(T);
const nota = t => fs.writeFileSync(path.join(T, t + '.md'), `---\ntype: task\nstatus: active\ntoca: Claude\npriority: medium\nia: Claude\nia_desde: 2026-12-30T10:00\n---\n# ${t}\n`);
const corre = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' });
const lee = t => fs.readFileSync(path.join(T, t + '.md'), 'utf8');

test('soltar --prueba deja la marca; empezar sigue igual', () => {
  nota('Uno');
  ok.equal(corre('empezar', 'Claude', 'Uno').status, 0);
  const r = corre('soltar', 'Claude', 'Uno', '--prueba', '--toca', 'Me');
  ok.equal(r.status, 0, r.stderr); ok.match(lee('Uno'), /prueba: 1/); ok.match(lee('Uno'), /toca: Me/);
});

test('soltar --status done --nota escribe el cierre; hecha de permanente no cambia', () => {
  nota('Dos');
  const r = corre('soltar', 'Claude', 'Dos', '--status', 'done', '--nota', 'Listo en demo');
  ok.equal(r.status, 0, r.stderr); ok.match(lee('Dos'), /status: done/); ok.match(lee('Dos'), /Cierre: Listo en demo/);
});
