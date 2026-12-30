// node --test : lo que cuesta el estado, contado y no cronometrado: archivos que toca y bytes por tarea. Los tiempos, aparte: node prueba-500.js
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), { crea } = require('./prueba-500.js');
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: path.join(D, 'datos') }); delete process.env.TABLERO_TASKS_DIR; fs.writeFileSync(path.join(D, 'config.json'), '{}'); process.argv.push('--tasks', T, '--config', path.join(D, 'config.json'));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const FN = ['readFileSync', 'openSync', 'statSync', 'readdirSync', 'writeFileSync'];
function cuenta(state) {
  const n = {}, de = {}; for (const k of FN) { n[k] = 0; de[k] = fs[k]; fs[k] = (...a) => { n[k]++; return de[k](...a); }; }
  try { n.bytes = Buffer.byteLength(JSON.stringify(state())); } finally { Object.assign(fs, de); } return n;
}
test('cada tarea de más cuesta unos pocos archivos y bytes, y siempre los mismos', () => {
  crea(T, 60); const { state } = require('./server.js'); state();
  const a = cuenta(state); crea(T, 60, 60); state(); const b = cuenta(state); crea(T, 120, 120); state(); const c = cuenta(state);
  const una = Object.fromEntries(Object.keys(a).map(k => [k, (b[k] - a[k]) / 60])), luego = Object.fromEntries(Object.keys(a).map(k => [k, (c[k] - b[k]) / 120])), dice = JSON.stringify({ una, luego });
  for (const [k, tope] of Object.entries({ readFileSync: 5, openSync: 2, statSync: 3, readdirSync: 4, writeFileSync: 0, bytes: 2400 })) { ok.ok(una[k] <= tope, `${k} por tarea, ${tope} como mucho: ${dice}`); ok.ok(luego[k] <= una[k] * 1.1 + .1, `${k} crece más deprisa que las tareas: ${dice}`); }
});
