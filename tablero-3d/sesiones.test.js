const test = require('node:test'), ok = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-sesiones-')); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
let n = 0;
async function estado(t, archivos) {
  const H = path.join(D, 'pc' + n++), A = path.join(H, 'Roaming'), L = path.join(H, 'Local'); fs.mkdirSync(path.join(H, '.claude/projects'), { recursive: true });
  for (const [f, o] of archivos) { const p = path.join(H, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o)); }
  const port = await require('./puerto-libre.js').libre(), s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', path.join(H, 'tasks'), '--config', path.join(H, 'no.json')], { env: { ...process.env, HOME: H, USERPROFILE: H, APPDATA: A, LOCALAPPDATA: L }, stdio: 'pipe' }); t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  return new Promise((si, no) => http.get({ port, host: '127.0.0.1', path: '/api/state', headers: { host: 'localhost:' + port } }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => si(JSON.parse(b))); }).on('error', no));
}
const chat = (title, last = Date.now()) => ({ sessionId: 'local_00000001-aaaa', cliSessionId: 's1', title, createdAt: last, lastActivityAt: last });
const F = 'claude-code-sessions/a/b/local_00000001-aaaa.json', claude = s => s.chats.filter(c => c.id.startsWith('local_')).map(c => c.title);
test('en %APPDATA%', async t => ok.deepEqual(claude(await estado(t, [['Roaming/Claude/' + F, chat('Web')]])), ['Web']));
test('en %LOCALAPPDATA%/Claude-Data/<paquete>', async t => { const s = await estado(t, [['Local/Claude-Data/Claude_demo/' + F, chat('Web')]]); ok.deepEqual(claude(s), ['Web']); ok.ok(s.conexiones.Claude.conectada); });
test('en <paquete>/Claude', async t => ok.deepEqual(claude(await estado(t, [['Local/Claude-Data/Claude_demo/Claude/' + F, chat('Web')]])), ['Web']));
test('el mismo chat en dos sitios sale una vez, el más reciente', async t => ok.deepEqual(claude(await estado(t, [['Roaming/Claude/' + F, chat('Nuevo')], ['Local/Claude-Data/Claude_demo/' + F, chat('Viejo', Date.now() - 6e4)]])), ['Nuevo']));
test('si no se entienden los de Claude-Data, lo dice', async t => ok.equal((await estado(t, [['Local/Claude-Data/Claude_demo/' + F, {}]])).conexiones.Claude.estado, 'formato'));
