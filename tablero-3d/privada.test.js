// node --test : la nota privada sigue a su tarea y no sale por ningún otro sitio. Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), zlib = require('zlib'), { spawn, execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const SECRETO = 'zarzamora-7731', PASOS = '# Una\n- [ ] paso\n[Ideas](adjuntos/Ideas.md)\n';
let n = 0; async function lanza(t, ...args) {
  const B = path.join(D, 'c' + n++), T = path.join(B, 'tareas'), config = path.join(B, 'config.json'), port = await require('./puerto-libre.js').libre(); fs.mkdirSync(path.join(T, 'adjuntos'), { recursive: true }); fs.writeFileSync(config, '{}');
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: active\ntoca: Me\nnext: seguir\n---\n' + PASOS); fs.writeFileSync(path.join(T, 'adjuntos', 'Ideas.md'), 'una idea');
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', config, ...args], { env, stdio: 'pipe' }); t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (method, ruta, body, h = {}) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: ruta, headers: { host: 'localhost:' + port, ...(method === 'POST' && { origin: 'http://localhost:' + port, 'content-type': 'application/json' }), ...h } }, r => { const l = []; r.on('data', b => l.push(b)); r.on('end', () => si({ c: r.statusCode, b: Buffer.concat(l) })); }); q.on('error', no); q.end(body && JSON.stringify(body)); });
  const json = async (...a) => { const r = await pide(...a); ok.equal(r.c, 200, a[1] + ' ' + r.b); return JSON.parse(r.b); };
  const lee = async f => (await json('GET', '/api/privada?file=' + encodeURIComponent(f))).texto, pon = (file, texto, old = '') => pide('POST', '/api/privada', { file, old, texto });
  const tarea = (...a) => execFileSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a, '--tasks', T, '--config', config], { env, encoding: 'utf8' });
  return { B, T, pide, json, lee, pon, tarea };
}
const todos = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? todos(path.join(d, e.name)) : [path.join(d, e.name)]);
const limpio = (que, x) => ok.ok(!Buffer.from(x).includes(SECRETO), que);
// Todo lo que lleva un ZIP, ya descomprimido, por su índice
function abreZip(b) {
  const l = [], fin = b.lastIndexOf('PK\x05\x06', undefined, 'latin1'); let i = b.readUInt32LE(fin + 16);
  for (let k = b.readUInt16LE(fin + 10); k--;) { const m = b.readUInt16LE(i + 10), c = b.readUInt32LE(i + 20), nn = b.readUInt16LE(i + 28), h = b.readUInt32LE(i + 42), d = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28), x = b.subarray(d, d + c); l.push({ nombre: b.toString('utf8', i + 46, i + 46 + nn), datos: m ? zlib.inflateRawSync(x) : x }); i += 46 + nn + b.readUInt16LE(i + 30) + b.readUInt16LE(i + 32); }
  return l;
}

test('no está en la nota, ni en nada de lo que contesta el servidor', async t => {
  const { T, pide, json, lee, pon } = await lanza(t); ok.equal((await pon('Una.md', SECRETO)).c, 200); ok.equal(await lee('Una.md'), SECRETO);
  await json('POST', '/api/task', { file: 'Una.md', set: { priority: 'high' } }); await json('POST', '/api/text', { file: 'Una.md', old: PASOS, body: PASOS + 'más\n' });
  for (const f of todos(T)) limpio(f, fs.readFileSync(f));
  const s = await json('GET', '/api/state'); ok.equal(s.tasks.length, 1); limpio('estado', JSON.stringify(s));
  const v = await json('GET', '/api/versiones?file=Una.md'); ok.ok(v.l.length); limpio('versiones', JSON.stringify(v));
  for (const x of v.l) limpio('una versión', (await pide('GET', '/api/versiones?file=Una.md&v=' + encodeURIComponent(x.v))).b);
  const rutas = [...fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8').matchAll(/u\.pathname === '(\/api\/[\w/]+)'/g)].map(m => m[1]).filter(r => r !== '/api/privada'); ok.ok(['/api/papelera', '/api/respaldo', '/api/exportar'].every(r => rutas.includes(r)));
  for (const r of rutas) limpio(r, (await pide('GET', r + '?file=Una.md')).b);
});
test('no está en el ZIP ni en las copias de cada hora', async t => {
  const { B, pide, pon, T } = await lanza(t); await pon('Una.md', SECRETO);
  const r = await pide('GET', '/api/exportar'), l = abreZip(r.b); ok.equal(r.c, 200); ok.deepEqual(l.map(x => x.nombre).sort(), ['Una.md', 'adjuntos/Ideas.md']); ok.match(l.find(x => x.nombre === 'Una.md').datos.toString(), /paso/); for (const x of l) limpio(x.nombre, x.datos);
  const R = path.join(B, '.respaldo'), dir = path.join(R, fs.readdirSync(R)[0]); fs.rmSync(path.join(dir, 'copias'), { recursive: true, force: true });
  require('./copias.js')({ TASKS: T, guardado: { dir, carpeta: (...x) => { const d = path.join(dir, ...x); fs.mkdirSync(d, { recursive: true }); return d; }, escribe: (f, b) => fs.writeFileSync(f, b) } }).haz();
  const zips = todos(path.join(dir, 'copias')).filter(f => f.endsWith('.zip')); ok.equal(zips.length, 1); const c = abreZip(fs.readFileSync(zips[0])); ok.deepEqual(c.map(x => x.nombre).sort(), ['Una.md', 'adjuntos/Ideas.md']); for (const x of c) limpio('copia', x.datos);
});
test('«tarea.js» no la enseña con ninguna orden', async t => {
  const { T, json, pon, tarea } = await lanza(t); await pon('Una.md', SECRETO); const di = (...a) => { const s = tarea(...a); limpio('tarea.js ' + a[0], s); return s; };
  ok.match(di('lista'), /Una/); di('lista', 'Claude'); di('empezar', 'Claude', 'Una', '--next', 'mirar'); di('preguntar', 'Claude', 'Una', '¿Sí?', '--otras', 'Sí | No');
  await json('POST', '/api/contestada', { file: 'Una.md', pregunta: '¿Sí?', respuesta: 'Sí' }).catch(() => {}); di('respuestas', 'Claude', 'Una'); di('soltar', 'Claude', 'Una', '--status', 'active'); di('permanente', 'Claude', 'Una', '--repite', 'every_n_days', '--every-n-days', '2'); di('hecha', 'Claude', 'Una', '--nota', 'bien'); di('nueva', 'Claude', 'Dos');
  for (const f of todos(T)) limpio(f, fs.readFileSync(f)); const js = fs.readFileSync(path.join(__dirname, 'tarea.js'), 'utf8'); ok.doesNotMatch(js, /privada/);
});
test('ni la búsqueda, ni «Copiar índice», ni «Comparar», ni lo que recibe una IA', async t => {
  const { json, pon } = await lanza(t); await pon('Una.md', SECRETO); const s = await json('GET', '/api/state'), [u] = s.tasks;
  const [{ indiceTarea }, { cuerpo }, { promptPaso }, { textoMias }, { porProyecto, textoProyecto }] = await Promise.all(['indice', 'comparar', 'compositor', 'seguimiento', 'proyectos'].map(m => import(`./${m}.js`)));
  for (const [que, x] of [['índice', indiceTarea(u, { raiz: s.raiz })], ['comparar', cuerpo(u)], ['encargo', promptPaso(u, { raiz: s.raiz })], ['lo que me toca', textoMias(s.tasks)], ['proyecto', textoProyecto(porProyecto(s.tasks)[0], { zonas: { z: { t: 'Z' } }, zona: () => 'z', dueño: 'Me', ia: () => '' })]]) { ok.ok(x.length > 5, que); limpio(que, x); }
  // Todo eso sale de los datos de la tarea. La privada la pide un solo módulo, que no la pone en ellos ni la guarda en el navegador
  const pagina = fs.readdirSync(__dirname).filter(f => /\.(js|html)$/.test(f) && !/\.test\.js$/.test(f)), con = q => pagina.filter(f => q.test(fs.readFileSync(path.join(__dirname, f), 'utf8'))).sort();
  ok.deepEqual(con(/api\/privada/), ['nota-privada.js', 'server.js']); ok.deepEqual(con(/ppriv/), ['nota-privada.js', 'novedades.js']);
  ok.doesNotMatch(fs.readFileSync(path.join(__dirname, 'nota-privada.js'), 'utf8'), /localStorage|sessionStorage|store\b|clipboard/);
  const usa = [...fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').matchAll(/(?<!-)\bprivada\.(\w+)/g)].map(m => m[1]).sort(); ok.deepEqual(usa, ['aMedias', 'cierra', 'enlaza', 'html', 'muda']);
});
test('sigue a la tarea al cambiar de nombre, a la papelera y de vuelta', async t => {
  const { B, T, json, lee, pon } = await lanza(t); await pon('Una.md', SECRETO);
  const { file: b } = await json('POST', '/api/renombrar', { file: 'Una.md', title: 'Otra' }); ok.equal(b, 'Otra.md'); ok.equal(await lee('Otra.md'), SECRETO); ok.equal(await lee('Una.md'), SECRETO); // por su nombre de antes
  const { file: c } = await json('POST', '/api/renombrar', { file: b, title: 'OTRA' }); ok.equal(await lee(c), SECRETO);
  const { id } = await json('POST', '/api/eliminar', { file: c }); ok.deepEqual(fs.readdirSync(T), ['adjuntos']); limpio('papelera', JSON.stringify(await json('GET', '/api/papelera')));
  const nueva = (await json('POST', '/api/new', { title: 'OTRA' })).file; ok.equal(await lee(nueva), ''); await pon(nueva, 'la de la nueva');
  const { file: d } = await json('POST', '/api/restaurar', { id }); ok.equal(d, 'OTRA (2).md'); ok.equal(await lee(d), SECRETO); ok.equal(await lee(nueva), 'la de la nueva');
  const R = path.join(B, '.respaldo'), P = path.join(R, fs.readdirSync(R)[0], 'papelera'); ok.deepEqual(fs.readdirSync(P), []);
  const x = await json('POST', '/api/eliminar', { file: d }); await json('POST', '/api/borrar', { ids: [x.id] }); ok.ok(!todos(R).some(f => fs.readFileSync(f).includes(SECRETO)), 'borrada para siempre, también su privada');
});
test('una copia nace sin ella', async t => {
  const { json, lee, pon } = await lanza(t); await pon('Una.md', SECRETO); const r = await json('POST', '/api/duplicar', { file: 'Una.md' }); const f = r.file || r.files?.[0]; ok.ok(f, JSON.stringify(r)); ok.equal(await lee(f), ''); ok.equal(await lee('Una.md'), SECRETO);
});
test('dos pestañas no se pisan, vacía se quita y solo escribe la página', async t => {
  const { B, pide, lee, pon } = await lanza(t); ok.equal((await pon('Una.md', 'uno')).c, 200); ok.equal((await pon('Una.md', 'dos')).c, 409); ok.equal(await lee('Una.md'), 'uno'); ok.equal((await pon('Una.md', 'a\r\nb', 'uno')).c, 200); ok.equal(await lee('Una.md'), 'a\nb');
  ok.equal((await pon('Una.md', 'x'.repeat(20001), 'a\nb')).c, 400); ok.equal((await pon('../config.md', 'x')).c >= 400, true); ok.equal((await pide('GET', '/api/privada?file=' + encodeURIComponent('../config.md'))).c >= 400, true);
  for (const h of [{ origin: 'https://malo.example' }, { host: 'malo.example' }]) ok.equal((await pide('POST', '/api/privada', { file: 'Una.md', old: 'a\nb', texto: 'x' }, h)).c, 403);
  ok.equal((await pide('GET', '/api/privada?file=Una.md', null, { host: 'malo.example' })).c, 403); ok.equal((await pon('Una.md', '  \n', 'a\nb')).c, 200); ok.equal(await lee('Una.md'), ''); const R = path.join(B, '.respaldo'); ok.deepEqual(fs.readdirSync(path.join(R, fs.readdirSync(R)[0], 'privadas')), []);
});
test('en solo lectura se lee y no se escribe', async t => {
  const { pide, lee, pon } = await lanza(t, '--solo-lectura'); ok.equal((await pon('Una.md', 'x')).c, 403); ok.equal(await lee('Una.md'), '');
});
