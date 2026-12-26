// node --test : las fotos que se guardan en «adjuntos/». Todo en una carpeta temporal, con un servidor propio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), K = path.join(D, 'home', 'notas'), A = path.join(K, 'adjuntos'); fs.mkdirSync(K, { recursive: true });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { tipoDe } = require('./adjuntos.js'), base = 31000 + process.pid % 9000;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), JPG = Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.alloc(60, 7)]);
const caja = m => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftyp' + m), Buffer.alloc(40)]);
const tarea = (n, cuerpo = '', campos = '') => fs.writeFileSync(path.join(K, n + '.md'), `---\ntype: task\nstatus: active\ntoca: Me\n${campos}---\n# ${n}\n${cuerpo}`);
async function abre(t, n, ...mas) {
  const port = base + n, env = { ...process.env, HOME: path.join(D, 'home'), USERPROFILE: path.join(D, 'home'), APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', K, '--config', path.join(D, 'no.json'), ...mas], { env, stdio: 'pipe' }); t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (method, u, b, h = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: u, headers: { host: 'localhost:' + port, ...(method === 'POST' && { origin: 'http://localhost:' + port }), ...h } }, r => { const l = []; r.on('data', d => l.push(d)); r.on('end', () => { const b = Buffer.concat(l); let j; try { j = JSON.parse(b); } catch {} si({ c: r.statusCode, h: r.headers, b, j }); }); }); q.on('error', no); q.end(b); });
  return { sube: (b, h) => pide('POST', '/api/foto', b, { 'content-type': 'application/octet-stream', ...h }), manda: (u, j) => pide('POST', u, JSON.stringify(j), { 'content-type': 'application/json' }), ve: u => pide('GET', u), tareas: async () => (await pide('GET', '/api/state')).j.tasks };
}
const guardadas = () => { try { return fs.readdirSync(A).sort(); } catch { return []; } };

test('el tipo sale de los primeros bytes', () => {
  ok.deepEqual([PNG, JPG, Buffer.from('GIF89a' + 'x'.repeat(20)), Buffer.from('RIFF1234WEBPVP8 '), caja('avif'), caja('heic'), Buffer.from('<svg onload="x()"/>'), Buffer.from('RIFF1234WAVEfmt '), Buffer.alloc(0)].map(tipoDe), ['png', 'jpg', 'gif', 'webp', 'avif', 'heic', '', '', '']);
});
test('una foto: el servidor le pone el nombre, se enlaza y se ve', async t => {
  tarea('Una', 'Texto\n'); const s = await abre(t, 1), r = await s.sube(PNG), q = await s.sube(PNG);
  ok.equal(r.c, 200); ok.match(r.j.ruta, /^adjuntos\/\d{4}-\d\d-\d\d-\d{6}-[0-9a-f]{6}\.png$/); ok.notEqual(r.j.ruta, q.j.ruta); ok.ok(fs.readFileSync(path.join(K, r.j.ruta)).equals(PNG));
  const e = await s.manda('/api/text', { file: 'Una.md', cola: `![Foto](${r.j.ruta})` }); ok.equal(e.c, 200); ok.equal(e.j.body, `# Una\nTexto\n\n![Foto](${r.j.ruta})\n`);
  const x = (await s.tareas()).find(t => t.file === 'Una.md').archivos[0]; ok.deepEqual([x.cita, x.estado, x.tipo], [r.j.ruta, 'ok', 'imagen']);
  const v = await s.ve(`/api/archivo/crudo?file=Una.md&id=${x.id}`); ok.equal(v.h['content-type'], 'image/png'); ok.ok(v.b.equals(PNG));
  await s.manda('/api/text', { file: 'Una.md', old: e.j.body, body: e.j.old }); ok.ok(fs.existsSync(path.join(K, r.j.ruta)), 'deshacer quita el enlace, no la foto');
});
test('no entra lo que no es una foto, lo que pesa demasiado ni una ruta', async t => {
  const s = await abre(t, 2), antes = guardadas();
  for (const b of [Buffer.from('<svg onload="x()"/>'), Buffer.from('hola'), Buffer.alloc(0)]) ok.equal((await s.sube(b, { 'content-type': 'image/png' })).c, 403), ok.equal((await s.sube(b)).c, 415);
  const heic = await s.sube(caja('heic')); ok.equal(heic.c, 415); ok.match(heic.j.error, /HEIC/);
  const grande = await s.sube(Buffer.concat([PNG, Buffer.alloc(12 << 20)])); ok.equal(grande.c, 413); ok.match(grande.j.error, /12 MB/);
  ok.equal((await s.sube(PNG, { 'x-nombre': '../../fuera.png', 'content-disposition': 'attachment; filename="../fuera.png"' })).c, 200);
  ok.equal(guardadas().length, antes.length + 1); ok.ok(!fs.existsSync(path.join(D, 'fuera.png')) && !fs.existsSync(path.join(K, 'fuera.png'))); ok.ok(guardadas().every(f => /^\d{4}-\d\d-\d\d-\d{6}-[0-9a-f]{6}\.(png|jpg)$/.test(f)), guardadas().join());
});
test('ni desde otra página ni en solo lectura', async t => {
  const antes = guardadas().length, s = await abre(t, 3), l = await abre(t, 4, '--solo-lectura');
  for (const origin of ['https://malo.example', 'null', '']) ok.equal((await s.sube(PNG, { origin })).c, 403);
  ok.equal((await s.sube(PNG, { host: 'malo.example' })).c, 403); const r = await l.sube(PNG); ok.equal(r.c, 403); ok.match(r.j.error, /solo lectura/); ok.equal(guardadas().length, antes);
});
test('las fotos no gastan el sitio de los demás archivos', async t => {
  const l = Array.from({ length: 40 }, (_, i) => `2026-01-01-000000-${String(i).padStart(6, '0')}.png`); fs.mkdirSync(A, { recursive: true }); for (const f of l) fs.writeFileSync(path.join(A, f), PNG);
  tarea('Muchas', l.map(f => `![Foto](adjuntos/${f})`).join('\n') + '\n\nVer Una.md\n'); const s = await abre(t, 5), x = (await s.tareas()).find(t => t.file === 'Muchas.md').archivos;
  ok.equal(x.filter(x => x.tipo === 'imagen').length, 40); ok.ok(x.some(x => x.cita === 'Una.md'));
});
