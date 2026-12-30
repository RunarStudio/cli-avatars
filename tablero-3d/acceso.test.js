// node --test : desde qué direcciones responde el tablero. Con un servidor propio y una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), DE = 'https://demo.example.ts.net', H = DE.slice(8);
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { libre } = require('./puerto-libre.js'); let port;
const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
const lanza = (...mas) => spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', path.join(D, 'config.json'), ...mas], { env, stdio: 'pipe' });
async function abre(t, ...mas) { port = await libre(); const s = lanza(...mas); t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); }); }
const pide = (method, host, origin, body = '{}', mas = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: method === 'GET' ? '/api/state' : '/api/new', headers: { host, ...mas, ...(origin && { origin }), ...(method === 'POST' && { 'content-type': 'application/json' }) } }, r => { r.resume(); r.on('end', () => si(r.statusCode)); }).on('error', no); q.end(method === 'POST' ? body : undefined); });

test('sin configurar, solo este PC', async t => {
  await abre(t); const L = 'localhost:' + port;
  ok.equal(await pide('GET', L), 200); ok.equal(await pide('POST', L, 'http://' + L), 400); // 400: entra, y falta el título
  ok.equal(await pide('GET', H), 403); ok.equal(await pide('POST', H, DE), 403); ok.equal(await pide('POST', L, DE), 403);
});
test('configurado, entra esa dirección y ninguna otra', async t => {
  fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify({ origin: DE })); await abre(t); const L = 'localhost:' + port;
  ok.equal(await pide('GET', H), 200); ok.equal(await pide('POST', H, DE), 400); ok.equal(await pide('POST', H, DE, '{"title":"Desde el móvil"}'), 200);
  ok.equal(await pide('GET', L), 200); ok.equal(await pide('POST', L, 'http://' + L), 400);
  for (const h of ['otro.example.ts.net', 'example.ts.net', 'x.' + H, H + '.malo.example', H + ':8443', H + ':' + port]) { ok.equal(await pide('GET', h), 403, h); ok.equal(await pide('POST', h, DE), 403, h); }
  for (const o of [undefined, 'null', 'http://' + H, DE + ':8443', 'https://otro.example.ts.net', DE + '.malo.example', 'http://' + L]) ok.equal(await pide('POST', H, o), 403, String(o));
  ok.equal(await pide('POST', L, DE), 403);
  const funnel = { 'Tailscale-Funnel-Request': '?1' }; ok.equal(await pide('GET', H, '', '', funnel), 403); ok.equal(await pide('POST', H, DE, '{}', funnel), 403);
});
test('el flag manda sobre config.json', async t => { await abre(t, '--origin', 'https://otro.example.ts.net/'); ok.equal(await pide('GET', 'otro.example.ts.net'), 200); ok.equal(await pide('GET', H), 403); });
test('un valor mal escrito no arranca y lo dice', async () => {
  for (const o of ['http://demo.example.ts.net', 'https://*.example.ts.net', '*', H, DE + '/tablero', DE + '?a=1', 'https://yo@' + H, DE + ':443', 'https://demo', DE + ',https://otro.example.ts.net']) {
    port = await libre(); const s = lanza('--origin', o); let e = ''; s.stderr.on('data', d => e += d);
    const cae = await new Promise(si => { s.on('close', si); s.stdout.once('data', () => { s.kill(); si('arrancó'); }); }); ok.equal(cae, 1, o); ok.match(e, /"origin" no vale/); ok.ok(!/\n\s+at /.test(e));
  }
});
