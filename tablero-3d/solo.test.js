// node --test : con --solo-lectura el servidor no escribe nada de lo que le pida una página, y «tarea.js» y las copias siguen. Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn, execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const RUTAS = [...new Set([...fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8').matchAll(/if \(q\.url === '(\/api\/\w+)'\) return (?!run\(state)/g)].map(m => m[1]))], NOTA = '---\ntype: task\nstatus: active\ntoca: Me\n---\n# Una\nhola\n';
let n = 0; async function lanza(t, args, config) {
  const B = path.join(D, 'c' + n++), T = path.join(B, 'tareas'), port = await require('./puerto-libre.js').libre(); fs.mkdirSync(T, { recursive: true }); fs.writeFileSync(path.join(T, 'Una.md'), NOTA); fs.writeFileSync(path.join(B, 'config.json'), JSON.stringify(config));
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', path.join(B, 'config.json'), ...args], { env, stdio: 'pipe' }); t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (method, ruta, body, h = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: ruta, headers: { host: 'localhost:' + port, ...(method === 'POST' && { origin: 'http://localhost:' + port, 'content-type': 'application/json' }), ...h } }, r => { let b = ''; r.on('data', x => b += x); r.on('end', () => si({ c: r.statusCode, b })); }); q.on('error', no); q.end(body && JSON.stringify(body)); });
  return { B, T, pide };
}
const CUERPO = { file: 'Una.md', title: 'Otra', files: ['Una.md'], ids: [], id: 'x', set: { priority: 'high' }, add: 'x', text: 'x', linea: 'x', pregunta: '', que: 'renovar' };

for (const [como, args, config] of [['--solo-lectura', ['--solo-lectura'], {}], ['«soloLectura» en config.json', [], { soloLectura: true }]]) test(como + ': 403 en todo lo que escribe', async t => {
  const { B, T, pide } = await lanza(t, args, config); ok.ok(RUTAS.length >= 16, RUTAS.join(' ')); ok.ok(['/api/task', '/api/new', '/api/volver', '/api/eliminar', '/api/restaurar', '/api/borrar', '/api/enviar', '/api/actualizar'].every(r => RUTAS.includes(r)));
  for (const r of [...RUTAS, '/api/lo-que-sea']) { const x = await pide('POST', r, CUERPO); ok.equal(x.c, 403, r); ok.match(x.b, /solo lectura/, r); }
  ok.deepEqual(fs.readdirSync(T), ['Una.md']); ok.equal(fs.readFileSync(path.join(T, 'Una.md'), 'utf8'), NOTA);
  const s = JSON.parse((await pide('GET', '/api/state')).b); ok.equal(s.soloLectura, true); ok.equal(s.tasks.length, 1); ok.equal((await pide('GET', '/api/exportar')).c, 200); ok.equal(JSON.parse((await pide('GET', '/api/respaldo')).b).copias.n, 1);
  execFileSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'empezar', 'Claude', 'Una', '--tasks', T, '--config', path.join(B, 'config.json')], { env }); ok.match(fs.readFileSync(path.join(T, 'Una.md'), 'utf8'), /ia: Claude/);
});
test('sin el parámetro se escribe como siempre', async t => {
  const { T, pide } = await lanza(t, [], {}); ok.equal(JSON.parse((await pide('GET', '/api/state')).b).soloLectura, false); ok.equal((await pide('POST', '/api/task', { file: 'Una.md', set: { priority: 'high' } })).c, 200); ok.match(fs.readFileSync(path.join(T, 'Una.md'), 'utf8'), /priority: high/);
});
