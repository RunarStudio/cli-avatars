// node --test : la app que se instala en el móvil. El manifiesto y los iconos salen con su tipo, por las dos direcciones y por ninguna otra.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), H = 'demo.example.ts.net', { libre } = require('./puerto-libre.js'); let port;
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const pide = (url, host) => new Promise((si, no) => http.get({ port, host: '127.0.0.1', path: url, headers: { host, 'accept-encoding': 'gzip' } }, r => { const l = []; r.on('data', b => l.push(b)); r.on('end', () => si({ c: r.statusCode, h: r.headers, b: Buffer.concat(l) })); }).on('error', no));

test('manifiesto e iconos', async t => {
  const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  port = await libre(); const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', path.join(D, 'tareas'), '--config', path.join(D, 'config.json'), '--origin', 'https://' + H], { env, stdio: 'pipe' });
  t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const L = 'localhost:' + port, m = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.webmanifest'), 'utf8')), html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  ok.equal(m.display, 'standalone'); ok.equal(m.start_url, '/'); ok.ok(m.name && m.short_name.length <= 12);
  for (const [z, p] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) ok.ok(m.icons.some(i => i.sizes === z && (i.purpose || 'any') === p), z + ' ' + p);
  const apple = /rel="apple-touch-icon" href="([^"]+)"/.exec(html)[1], piezas = [['/manifest.webmanifest', /^application\/manifest\+json/], ...m.icons.map(i => [i.src, /^image\/png$/, i.sizes]), ['/' + apple, /^image\/png$/, '180x180']];
  ok.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  for (const [u, tipo, medida] of piezas) for (const h of [L, '127.0.0.1:' + port, H]) {
    const r = await pide(u, h); ok.equal(r.c, 200, u + ' por ' + h); ok.match(r.h['content-type'], tipo, u); ok.equal(r.h['x-frame-options'], 'DENY');
    if (medida) ok.equal(r.b.readUInt32BE(16) + 'x' + r.b.readUInt32BE(20), medida, u);
  }
  for (const [u] of piezas) for (const h of ['otro.example.ts.net', H + '.malo.example', H + ':8443']) ok.equal((await pide(u, h)).c, 403, u + ' por ' + h);
});
