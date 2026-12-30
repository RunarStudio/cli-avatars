// node --test : las notas de voz. Qué grabación entra, con qué límites, y que se oye y se descarga. En una carpeta temporal, con un servidor propio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-voz-'))), K = path.join(D, 'home', 'notas'), A = path.join(K, 'adjuntos'); fs.mkdirSync(K, { recursive: true });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { vozDe, tipoDe, TOPE_VOZ } = require('./adjuntos.js'), archivos = require('./archivos.js'), zip = require('./zip.js'), { libre } = require('./puerto-libre.js');
const mp4 = (marca, ...pistas) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftyp' + marca), Buffer.alloc(12), ...pistas.map(p => Buffer.from('hdlr\0\0\0\0\0\0\0\0' + p + '\0\0', 'latin1')), Buffer.alloc(40)]);
const webm = (...pistas) => Buffer.concat([Buffer.from('1a45dfa39f4286810142f7810142f2810442f381084282847765626d42878104', 'hex'), Buffer.from(pistas.join('\0')), Buffer.alloc(40)]);
const guardadas = () => { try { return fs.readdirSync(A); } catch { return []; } };
async function abre(t, ...mas) {
  const port = await libre(), env = { ...process.env, HOME: path.join(D, 'home'), USERPROFILE: path.join(D, 'home'), APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', K, '--config', path.join(D, 'no.json'), ...mas], { env, stdio: 'pipe' }); t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (method, u, b, h = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: u, headers: { host: 'localhost:' + port, ...(method === 'POST' && { origin: 'http://localhost:' + port }), ...h } }, r => { const l = []; r.on('data', d => l.push(d)); r.on('end', () => { const b = Buffer.concat(l); let j; try { j = JSON.parse(b); } catch {} si({ c: r.statusCode, h: r.headers, b, j }); }); }); q.on('error', no); q.end(b); });
  return { pide, sube: (b, h) => pide('POST', '/api/voz', b, { 'content-type': 'application/octet-stream', ...h }) };
}

test('vale lo que dicen los primeros bytes, y solo con sonido', () => {
  ok.deepEqual([mp4('iso5', 'soun'), mp4('M4A ', 'soun'), mp4('mp42', 'soun'), webm('A_OPUS')].map(vozDe), ['m4a', 'm4a', 'm4a', 'webm']);
  ok.deepEqual([mp4('mp42', 'vide', 'soun'), mp4('avif', 'soun'), mp4('iso5'), webm('V_VP9', 'A_OPUS'), webm(), Buffer.from('OggS'), Buffer.from('<svg/>'), Buffer.alloc(0)].map(vozDe), ['', '', '', '', '', '', '', '']);
  ok.equal(tipoDe(webm('A_OPUS')), '', 'como foto no entra');
});
test('se guarda con nombre del servidor, la tarea la cita, se oye y va en el ZIP', async t => {
  fs.writeFileSync(path.join(K, 'Una.md'), '---\ntype: task\nstatus: active\ntoca: Me\n---\n# Una\n'); const s = await abre(t), voz = webm('A_OPUS'), r = await s.sube(voz, { 'x-nombre': '../../fuera.webm' });
  ok.equal(r.c, 200, r.j?.error); ok.match(r.j.ruta, /^adjuntos\/\d{4}-\d\d-\d\d-\d{6}-[0-9a-f]{6}\.webm$/);
  await s.pide('POST', '/api/text', JSON.stringify({ file: 'Una.md', cola: `[Nota de voz 0:02](${r.j.ruta})` }), { 'content-type': 'application/json' });
  const x = (await s.pide('GET', '/api/state')).j.tasks[0].archivos[0]; ok.deepEqual([x.cita, x.estado, x.tipo], [r.j.ruta, 'ok', 'audio']);
  const v = await s.pide('GET', `/api/archivo/crudo?file=Una.md&id=${x.id}`); ok.equal(v.h['content-type'], 'audio/webm'); ok.match(v.h['content-security-policy'], /sandbox/); ok.equal(v.h['x-content-type-options'], 'nosniff'); ok.ok(v.b.equals(voz));
  const a = await s.pide('GET', `/api/archivo?file=Una.md&id=${x.id}`); ok.equal(a.c, 200); ok.ok(!('texto' in a.j));
  ok.ok(zip.adjuntos(K).l.some(f => 'adjuntos/' + f.nombre === r.j.ruta));
});
test('ni otra cosa, ni más de 5 MB, ni desde otra página, ni en solo lectura', async t => {
  const s = await abre(t), l = await abre(t, '--solo-lectura'), antes = guardadas().length, voz = webm('A_OPUS');
  ok.equal((await s.sube(Buffer.from('hola'))).c, 415); const g = await s.sube(Buffer.concat([voz, Buffer.alloc(TOPE_VOZ)])); ok.equal(g.c, 413); ok.match(g.j.error, /nota de voz pesa más de 5 MB/);
  for (const h of [{ origin: 'https://malo.example' }, { origin: '' }, { host: 'malo.example' }, { 'content-type': 'audio/webm' }]) ok.equal((await s.sube(voz, h)).c, 403);
  ok.equal((await l.sube(voz)).c, 403); ok.equal(guardadas().length, antes);
});
test('un vídeo o un audio de un proyecto no son notas de voz', () => {
  ok.deepEqual(archivos.buscar('Ver demo.webm, media/voz.m4a y [Nota](adjuntos/a.m4a)').map(c => c.s), ['adjuntos/a.m4a']);
});
test('lo que se lee: el tiempo, el enlace y por qué no se puede grabar', async () => {
  const { reloj, enlaceVoz, porque } = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(__dirname + '/voz.js', 'utf8').replace(/^import .*$/gm, '')));
  ok.deepEqual([0, 9.9, 61, 120, -3].map(reloj), ['0:00', '0:09', '1:01', '2:00', '0:00']); ok.equal(enlaceVoz('adjuntos/a.m4a', .4), '[Nota de voz 0:01](adjuntos/a.m4a)');
  ok.match(porque(null, { seguro: false }), /https/); ok.match(porque(null, { hay: false }), /no sabe grabar/); ok.match(porque({ name: 'NotAllowedError' }), /permiso/); ok.match(porque({ name: 'NotFoundError' }), /ningún micrófono/); ok.match(porque({ name: 'Otro' }), /No se ha podido/);
});
