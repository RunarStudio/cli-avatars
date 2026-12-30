// node --test : el ZIP de las notas. Lo abre otro programa y salen los mismos bytes. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn, spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), H = 'demo.example.ts.net', { libre } = require('./puerto-libre.js'); let port;
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { zip, notas, adjuntos } = require('./zip.js');
const LEE = 'import zipfile,sys,json,base64\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps({i.filename:base64.b64encode(z.read(i)).decode() for i in z.infolist()}))';
const python = ['python3', 'python'].find(p => spawnSync(p, ['--version']).status === 0);
function abre(b) { const f = path.join(D, 'x.zip'); fs.writeFileSync(f, b); const r = spawnSync(python, ['-I', '-c', LEE, f], { encoding: 'utf8' }); ok.equal(r.status, 0, r.stderr); return new Map(Object.entries(JSON.parse(r.stdout)).map(([k, v]) => [k, Buffer.from(v, 'base64')])); }
const NOTAS = { 'Año nuevo — canción 日本.md': '---\ntype: task\nstatus: active\n---\nCon tildes: ñ á 🎈\n', 'Archivada.md': '---\r\ntype: task\r\nstatus: done\r\narchivada: 2026-12-25T10:00:00\r\n---\r\nCRLF\r\n', 'Rota.md': '---\ntype: task\nnext: "sin cerrar\n', 'Vacía.md': '', 'Rara.md': Buffer.from([0xff, 0xfe, 0, 1, 2, 0xc3]), 'Larga.md': 'línea repetida\n'.repeat(20000) };
const pon = T => { fs.mkdirSync(T, { recursive: true }); for (const f in NOTAS) fs.writeFileSync(path.join(T, f), NOTAS[f]); fs.writeFileSync(path.join(T, 'foto.png'), 'x'); fs.mkdirSync(path.join(T, 'carpeta.md')); fs.writeFileSync(path.join(T, 'a.md.tmp-tablero'), 'x'); };
const iguales = m => { ok.deepEqual([...m.keys()].sort(), Object.keys(NOTAS).sort()); for (const f in NOTAS) ok.ok(m.get(f).equals(Buffer.from(NOTAS[f])), f); };

test('otro programa lo abre: todas las notas, con su nombre y los mismos bytes', { skip: !python && 'sin Python' }, () => {
  const T = path.join(D, 'una'); pon(T); const { l, faltan } = notas(T); ok.deepEqual(faltan, []); iguales(abre(zip(l)));
  ok.equal(abre(zip([])).size, 0);
});
test('dos nombres que en Windows serían el mismo no se pisan', { skip: !python && 'sin Python' }, () => {
  const m = abre(zip([{ nombre: 'Uno.md', datos: Buffer.from('1') }, { nombre: 'uno.md', datos: Buffer.from('2') }, { nombre: '..\\a:b?.md', datos: Buffer.from('3') }]));
  ok.deepEqual([...m].map(([k, v]) => k + v), ['Uno.md1', 'uno (2).md2', '.._a_b_.md3']);
});
test('una nota que no se puede leer se dice', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, () => {
  const T = path.join(D, 'cerrada'); fs.mkdirSync(T); fs.writeFileSync(path.join(T, 'A.md'), 'a'); fs.writeFileSync(path.join(T, 'B.md'), 'b', { mode: 0 });
  const r = notas(T); ok.deepEqual([r.l.map(x => x.nombre), r.faltan], [['A.md'], ['B.md']]);
});
test('por la web: se baja con su nombre, y a otro Host no', async t => {
  const T = path.join(D, 'web'), env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN; pon(T);
  port = await libre(); const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', path.join(D, 'config.json'), '--origin', 'https://' + H], { env, stdio: 'pipe' });
  t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = host => new Promise((si, no) => http.get({ port, host: '127.0.0.1', path: '/api/exportar', headers: { host, 'accept-encoding': 'gzip' } }, r => { const l = []; r.on('data', b => l.push(b)); r.on('end', () => si({ c: r.statusCode, h: r.headers, b: Buffer.concat(l) })); }).on('error', no));
  for (const h of ['localhost:' + port, H]) { const r = await pide(h); ok.equal(r.c, 200); ok.match(r.h['content-disposition'], /^attachment; filename="tablero-3d-notas-\d{4}-\d\d-\d\d-\d{6}\.zip"$/); ok.equal(r.h['content-type'], 'application/zip'); ok.equal(r.h['cache-control'], 'no-store'); if (python) iguales(abre(r.b)); }
  for (const h of ['malo.example', H + '.malo.example', 'localhost:1']) { const r = await pide(h); ok.equal(r.c, 403); ok.ok(!r.b.includes('PK')); }
  for (const f of fs.readdirSync(T)) fs.rmSync(path.join(T, f), { recursive: true }); const v = await pide('localhost:' + port); ok.equal(v.c, 404); ok.match(v.b.toString(), /No hay notas/);
});
test('las fotos van en su carpeta, y las copias de cada hora no las llevan', { skip: !python && 'sin Python' }, () => {
  const T = path.join(D, 'fotos'), A = path.join(T, 'adjuntos'); fs.mkdirSync(path.join(A, 'dentro'), { recursive: true }); fs.writeFileSync(path.join(T, 'A.md'), '![Foto](adjuntos/a.png)'); fs.writeFileSync(path.join(A, 'a.png'), Buffer.alloc(9000, 1)); fs.writeFileSync(path.join(A, 'A.md'), 'otra'); fs.writeFileSync(path.join(A, 'b.md.tmp-tablero'), 'x'); fs.writeFileSync(path.join(A, '.oculto'), 'x');
  const m = abre(zip([...notas(T).l, ...adjuntos(T).l])); ok.deepEqual([...m.keys()].sort(), ['A.md', 'adjuntos/A.md', 'adjuntos/a.png']); ok.equal(m.get('adjuntos/a.png').length, 9000);
  ok.ok(!notas(T).l.some(x => /png/.test(x.nombre))); ok.deepEqual(adjuntos(path.join(D, 'no-hay')), { l: [], faltan: [] });
});
