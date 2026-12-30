// node --test : las fotos que se guardan en «adjuntos/». Todo en una carpeta temporal, con un servidor propio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), K = path.join(D, 'home', 'notas'), A = path.join(K, 'adjuntos'); fs.mkdirSync(K, { recursive: true });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { tipoDe } = require('./adjuntos.js'), { libre } = require('./puerto-libre.js');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), JPG = Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.alloc(60, 7)]);
const caja = m => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftyp' + m), Buffer.alloc(40)]);
const tarea = (n, cuerpo = '', campos = '') => fs.writeFileSync(path.join(K, n + '.md'), `---\ntype: task\nstatus: active\ntoca: Me\n${campos}---\n# ${n}\n${cuerpo}`);
async function abre(t, ...mas) {
  const port = await libre(), env = { ...process.env, HOME: path.join(D, 'home'), USERPROFILE: path.join(D, 'home'), APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', K, '--config', path.join(D, 'no.json'), ...mas], { env, stdio: 'pipe' }); t.after(async () => { s.kill(); await new Promise(r => s.once('exit', r)); });
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (method, u, b, h = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: u, headers: { host: 'localhost:' + port, ...(method === 'POST' && { origin: 'http://localhost:' + port }), ...h } }, r => { const l = []; r.on('data', d => l.push(d)); r.on('end', () => { const b = Buffer.concat(l); let j; try { j = JSON.parse(b); } catch {} si({ c: r.statusCode, h: r.headers, b, j }); }); }); q.on('error', no); q.end(b); });
  return { sube: (b, h) => pide('POST', '/api/foto', b, { 'content-type': 'application/octet-stream', ...h }), mini: (ruta, b) => pide('POST', '/api/foto-mini?ruta=' + encodeURIComponent(ruta), b, { 'content-type': 'application/octet-stream' }), manda: (u, j) => pide('POST', u, JSON.stringify(j), { 'content-type': 'application/json' }), ve: u => pide('GET', u), tareas: async () => (await pide('GET', '/api/state')).j.tasks };
}
const guardadas = () => { try { return fs.readdirSync(A).sort(); } catch { return []; } };

test('el tipo sale de los primeros bytes', () => {
  ok.deepEqual([PNG, JPG, Buffer.from('GIF89a' + 'x'.repeat(20)), Buffer.from('RIFF1234WEBPVP8 '), caja('avif'), caja('heic'), Buffer.from('<svg onload="x()"/>'), Buffer.from('RIFF1234WAVEfmt '), Buffer.alloc(0)].map(tipoDe), ['png', 'jpg', 'gif', 'webp', 'avif', 'heic', '', '', '']);
});
test('una foto: el servidor le pone el nombre, se enlaza y se ve', async t => {
  tarea('Una', 'Texto\n'); const s = await abre(t), r = await s.sube(PNG), q = await s.sube(PNG);
  ok.equal(r.c, 200); ok.match(r.j.ruta, /^adjuntos\/\d{4}-\d\d-\d\d-\d{6}-[0-9a-f]{6}\.png$/); ok.notEqual(r.j.ruta, q.j.ruta); ok.ok(fs.readFileSync(path.join(K, r.j.ruta)).equals(PNG));
  const e = await s.manda('/api/text', { file: 'Una.md', cola: `![Foto](${r.j.ruta})` }); ok.equal(e.c, 200); ok.equal(e.j.body, `# Una\nTexto\n\n![Foto](${r.j.ruta})\n`);
  const x = (await s.tareas()).find(t => t.file === 'Una.md').archivos[0]; ok.deepEqual([x.cita, x.estado, x.tipo], [r.j.ruta, 'ok', 'imagen']);
  const v = await s.ve(`/api/archivo/crudo?file=Una.md&id=${x.id}`); ok.equal(v.h['content-type'], 'image/png'); ok.ok(v.b.equals(PNG));
  await s.manda('/api/text', { file: 'Una.md', old: e.j.body, body: e.j.old }); ok.ok(fs.existsSync(path.join(K, r.j.ruta)), 'deshacer quita el enlace, no la foto');
});
test('la miniatura se guarda en la caché del tablero y el original no cambia', async t => {
  tarea('Mini', 'Texto\n'); const s = await abre(t), r = await s.sube(PNG);
  ok.equal((await s.mini(r.j.ruta, JPG)).c, 200);
  ok.ok(fs.readFileSync(path.join(K, r.j.ruta)).equals(PNG));
  ok.equal(fs.existsSync(path.join(K, r.j.ruta.replace(/\.png$/, '.mini.jpg'))), false);
  ok.equal(guardadas().some(f => f.endsWith('.mini.jpg')), false);
  const hallada = []; const anda = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) anda(f); else if (n.endsWith('.jpg') && fs.readFileSync(f).equals(JPG)) hallada.push(f); } }; anda(D);
  ok.ok(hallada.length); ok.ok(hallada.every(f => !f.startsWith(K)));
  const e = await s.manda('/api/text', { file: 'Mini.md', cola: `![Foto](${r.j.ruta})` }); ok.equal(e.c, 200);
  const x = (await s.tareas()).find(t => t.file === 'Mini.md').archivos[0];
  const v = await s.ve(`/api/archivo/crudo?file=Mini.md&id=${x.id}&mini=1`); ok.equal(v.h['content-type'], 'image/jpeg'); ok.ok(v.b.equals(JPG));
  const o = await s.ve(`/api/archivo/crudo?file=Mini.md&id=${x.id}`); ok.ok(o.b.equals(PNG));
});
test('no entra lo que no es una foto, lo que pesa demasiado ni una ruta', async t => {
  const s = await abre(t), antes = guardadas();
  for (const b of [Buffer.from('<svg onload="x()"/>'), Buffer.from('hola'), Buffer.alloc(0)]) ok.equal((await s.sube(b, { 'content-type': 'image/png' })).c, 403), ok.equal((await s.sube(b)).c, 415);
  const heic = await s.sube(caja('heic')); ok.equal(heic.c, 415); ok.match(heic.j.error, /HEIC/);
  const grande = await s.sube(Buffer.concat([PNG, Buffer.alloc(12 << 20)])); ok.equal(grande.c, 413); ok.match(grande.j.error, /12 MB/);
  ok.equal((await s.sube(PNG, { 'x-nombre': '../../fuera.png', 'content-disposition': 'attachment; filename="../fuera.png"' })).c, 200);
  ok.equal(guardadas().length, antes.length + 1); ok.ok(!fs.existsSync(path.join(D, 'fuera.png')) && !fs.existsSync(path.join(K, 'fuera.png'))); ok.ok(guardadas().every(f => /^\d{4}-\d\d-\d\d-\d{6}-[0-9a-f]{6}(\.mini)?\.(png|jpg)$/.test(f)), guardadas().join());
});
test('ni desde otra página ni en solo lectura', async t => {
  const antes = guardadas().length, s = await abre(t), l = await abre(t, '--solo-lectura');
  for (const origin of ['https://malo.example', 'null', '']) ok.equal((await s.sube(PNG, { origin })).c, 403);
  ok.equal((await s.sube(PNG, { host: 'malo.example' })).c, 403); const r = await l.sube(PNG); ok.equal(r.c, 403); ok.match(r.j.error, /solo lectura/); ok.equal(guardadas().length, antes);
});
test('las fotos no gastan el sitio de los demás archivos', async t => {
  const l = Array.from({ length: 40 }, (_, i) => `2026-01-01-000000-${String(i).padStart(6, '0')}.png`); fs.mkdirSync(A, { recursive: true }); for (const f of l) fs.writeFileSync(path.join(A, f), PNG);
  tarea('Muchas', l.map(f => `![Foto](adjuntos/${f})`).join('\n') + '\n\nVer Una.md\n'); const s = await abre(t), x = (await s.tareas()).find(t => t.file === 'Muchas.md').archivos;
  ok.equal(x.filter(x => x.tipo === 'imagen').length, 40); ok.ok(x.some(x => x.cita === 'Una.md'));
});
test('una nota nueva: su archivo, su enlace y su texto cuando se vuelve a ella', async t => {
  tarea('Con notas', 'Texto\n'); const s = await abre(t), r = await s.manda('/api/notanueva', { file: 'Con notas.md', nombre: ' ../Ideas: el [panel] ', body: 'Primera\n' });
  ok.equal(r.c, 200, r.j.error); ok.equal(r.j.ruta, 'adjuntos/Ideas el panel.md'); ok.equal(r.j.body, '# Con notas\nTexto\n\n[Ideas el panel](adjuntos/Ideas%20el%20panel.md)\n'); const f = path.join(K, r.j.ruta); ok.equal(fs.readFileSync(f, 'utf8'), 'Primera\n');
  const x = (await s.tareas()).find(t => t.file === 'Con notas.md').archivos[0]; ok.deepEqual([x.cita, x.estado, x.tipo], [r.j.ruta, 'ok', 'md']);
  const g = await s.manda('/api/nota', { file: 'Con notas.md', id: x.id, old: 'Primera\n', body: 'Primera\nSegunda' }); ok.equal(g.c, 200, g.j.error); ok.deepEqual(g.j, { old: 'Primera\n', body: 'Primera\nSegunda\n' }); ok.equal(fs.readFileSync(f, 'utf8'), 'Primera\nSegunda\n');
  const o = await s.manda('/api/notanueva', { file: 'Con notas.md', nombre: 'ideas el panel', body: '' }); ok.equal(o.j.ruta, 'adjuntos/ideas el panel 2.md'); ok.equal(fs.readFileSync(f, 'utf8'), 'Primera\nSegunda\n');
  ok.equal((await s.tareas()).filter(t => /ideas/i.test(t.title)).length, 0, 'no es una tarea');
});
test('una nota que cambió mientras se escribía no se pisa', async t => {
  tarea('Choque'); const s = await abre(t), { j } = await s.manda('/api/notanueva', { file: 'Choque.md', nombre: 'Choque de dos', body: 'uno' }), f = path.join(K, j.ruta), x = (await s.tareas()).find(t => t.file === 'Choque.md').archivos[0], va = (old, body) => s.manda('/api/nota', { file: 'Choque.md', id: x.id, old, body });
  fs.writeFileSync(f, '\ufeffuno\r\ndos\r\n'); ok.equal((await va('uno\n', 'mío')).c, 409); ok.equal(fs.readFileSync(f, 'utf8'), '\ufeffuno\r\ndos\r\n');
  ok.equal((await va('uno\ndos\n', 'uno\ndos\ntres')).c, 200); ok.equal(fs.readFileSync(f, 'utf8'), '\ufeffuno\r\ndos\r\ntres\r\n', 'con su BOM y sus saltos');
  fs.writeFileSync(f, Buffer.from([0x75, 0xe9, 0x0a])); ok.equal((await va('u\ufffd\n', 'otra')).c, 415); ok.deepEqual([...fs.readFileSync(f)], [0x75, 0xe9, 0x0a]);
  fs.rmSync(f); ok.equal((await va('uno\n', 'otra')).c, 404); ok.ok(!fs.existsSync(f)); ok.ok(!fs.readdirSync(A).some(f => f.includes('tmp-tablero')));
});
test('solo se escribe en una nota de adjuntos que la tarea enlaza', async t => {
  fs.mkdirSync(path.join(A, 'sub'), { recursive: true }); fs.mkdirSync(path.join(K, 'docs'), { recursive: true }); const pon = (f, x = 'a\n') => fs.writeFileSync(path.join(K, f), x);
  for (const f of ['docs/plan.md', 'adjuntos/suelta.md', 'adjuntos/sub/honda.md', 'adjuntos/datos.txt']) pon(f); tarea('Otra', 'cuerpo\n'); fs.symlinkSync(path.join(K, 'docs', 'plan.md'), path.join(A, 'enlace.md'));
  tarea('Permisos', 'docs/plan.md [o](Otra.md) adjuntos/sub/honda.md adjuntos/datos.txt adjuntos/enlace.md adjuntos/../docs/plan.md adjuntos/no-esta.md\n'); const s = await abre(t), l = (await s.tareas()).find(t => t.file === 'Permisos.md').archivos; ok.ok(l.length >= 5, l.map(x => x.cita).join());
  for (const x of l) { const r = await s.manda('/api/nota', { file: 'Permisos.md', id: x.id, old: 'a\n', body: 'pisado' }); ok.ok([403, 404].includes(r.c), x.cita + ' ' + r.c); }
  for (const id of ['f-0123456789abcd', 'adjuntos/suelta.md', '../docs/plan.md', undefined]) ok.equal((await s.manda('/api/nota', { file: 'Permisos.md', id, old: 'a\n', body: 'pisado' })).c, 404);
  for (const f of ['docs/plan.md', 'adjuntos/suelta.md', 'adjuntos/sub/honda.md', 'adjuntos/datos.txt']) ok.equal(fs.readFileSync(path.join(K, f), 'utf8'), 'a\n', f); fs.rmSync(path.join(A, 'enlace.md'));
});
test('una nota que no se puede enlazar o leer no se queda por ahí', async t => {
  tarea('Sitio'); const s = await abre(t), l = await abre(t, '--solo-lectura'), antes = guardadas(), va = (nombre, file = 'Sitio.md') => s.manda('/api/notanueva', { file, nombre, body: 'x' });
  ok.equal((await va('Una', 'No existe.md')).c, 404); for (const n of ['', '...', '/', 'Contraseñas', undefined]) ok.equal((await va(n)).c, 400, n);
  for (const u of ['/api/notanueva', '/api/nota']) ok.equal((await l.manda(u, { file: 'Sitio.md', nombre: 'Una', body: 'x' })).c, 403); ok.deepEqual(guardadas(), antes);
  const x = await va('ñ'.repeat(300)); ok.equal(x.c, 200); ok.ok(path.basename(x.j.ruta).length < 90);
});
test('las fotos de una nota enlazada son de la tarea', async t => {
  tarea('Con fotos'); const s = await abre(t), { j: { ruta } } = await s.sube(PNG); await s.manda('/api/notanueva', { file: 'Con fotos.md', nombre: 'Con foto', body: `![Foto](${ruta.slice(9)}) y docs/plan.md` });
  const l = (await s.tareas()).find(t => t.file === 'Con fotos.md').archivos; ok.deepEqual(l.map(x => [x.cita, x.estado]), [['adjuntos/Con foto.md', 'ok'], [ruta, 'ok']]); ok.equal((await s.ve(`/api/archivo/crudo?file=Con%20fotos.md&id=${l[1].id}`)).c, 200);
});
