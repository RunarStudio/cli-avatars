// node --test : paquetes, caché larga, la misma escritura dos veces y el reinicio del servidor.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const { libre } = require('./puerto-libre.js');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-k-')));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

function pide(port, url, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((si, no) => {
    const r = http.request({ port, host: '127.0.0.1', path: url, method, headers: { host: 'localhost:' + port, origin: 'http://localhost:' + port, ...headers } }, res => {
      const l = []; res.on('data', b => l.push(b)); res.on('end', () => si({ c: res.statusCode, h: res.headers, b: Buffer.concat(l) }));
    });
    r.on('error', no); if (body) r.write(body); r.end();
  });
}

async function arranca(t, port) {
  const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', path.join(D, 'tareas'), '--config', path.join(D, 'config.json')], { env, stdio: 'pipe' });
  t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', c => no(new Error('exit ' + c))); });
  return s;
}

test('la página sale en pocos archivos, el paquete se guarda y el HTML no', async t => {
  fs.mkdirSync(path.join(D, 'tareas'), { recursive: true });
  fs.writeFileSync(path.join(D, 'tareas', 'Demo.md'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: uno\ncreated: 2026-12-01\n---\n# Demo\n');
  const port = await libre(); await arranca(t, port);
  const html = await pide(port, '/');
  ok.equal(html.c, 200); ok.equal(html.h['cache-control'], 'no-store');
  const m = /\/b\/([0-9a-f]{12})\/tablero\.js/.exec(html.b.toString()); ok.ok(m);
  ok.match(html.b.toString(), /tablero\.css/); ok.doesNotMatch(html.b.toString(), /href="skins\.css"/);
  const js = await pide(port, m[0]); ok.equal(js.c, 200); ok.match(js.h['cache-control'], /immutable/);
  const css = await pide(port, '/b/' + m[1] + '/tablero.css'); ok.equal(css.c, 200);
  const api = await pide(port, '/api/state'); ok.equal(api.h['cache-control'], 'no-store');
  const sw = await pide(port, '/sw.js'); ok.equal(sw.c, 200);
});

test('la misma clave no aplica el cambio dos veces, ni tras reiniciar', async t => {
  fs.mkdirSync(path.join(D, 'tareas'), { recursive: true });
  fs.writeFileSync(path.join(D, 'tareas', 'Demo.md'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: uno\ncreated: 2026-12-01\n---\n# Demo\n');
  const port = await libre(); const s = await arranca(t, port);
  const body = JSON.stringify({ file: 'Demo.md', set: { next: 'dos' }, expect: { next: 'uno' }, idem: 'clave-demo-1' });
  const a = await pide(port, '/api/task', { method: 'POST', body, headers: { 'content-type': 'application/json' } });
  ok.equal(a.c, 200, a.b.toString());
  const b = await pide(port, '/api/task', { method: 'POST', body, headers: { 'content-type': 'application/json' } });
  ok.equal(b.c, 200); ok.equal(b.b.toString(), a.b.toString());
  const nota = fs.readFileSync(path.join(D, 'tareas', 'Demo.md'), 'utf8');
  ok.match(nota, /next: dos/); ok.equal((nota.match(/next: dos/g) || []).length, 1);
  s.kill(); await new Promise(r => s.once('exit', r));
  const port2 = port; await arranca(t, port2);
  const c = await pide(port2, '/api/task', { method: 'POST', body, headers: { 'content-type': 'application/json' } });
  ok.equal(c.c, 200); ok.equal(c.b.toString(), a.b.toString());
  const otra = JSON.stringify({ file: 'Demo.md', set: { next: 'tres' }, expect: { next: 'dos' } });
  const d = await pide(port2, '/api/task', { method: 'POST', body: otra, headers: { 'content-type': 'application/json' } });
  ok.equal(d.c, 200, d.b.toString());
  ok.match(fs.readFileSync(path.join(D, 'tareas', 'Demo.md'), 'utf8'), /next: tres/);
});
