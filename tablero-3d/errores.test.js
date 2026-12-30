// node --test : el registro de errores no guarda nada que venga de una nota, una dirección o un mensaje, cuenta los repetidos y no estorba si no puede escribir.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawn, spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), C = path.join(D, 'config.json'); fs.mkdirSync(T); fs.writeFileSync(C, '{}');
const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: C };
const guardado = require('./guardado.js')({ tasksDir: T, configPath: C }), F = path.join(guardado.dir, 'errores.json'), { apunta, lista, informe } = require('./errores.js')(guardado), { libre } = require('./puerto-libre.js');
test.beforeEach(() => fs.rmSync(guardado.dir, { recursive: true, force: true })); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
// Lo que nunca puede salir: un título, un mensaje, una consulta, una clave inventada y las rutas de este equipo
const NO = ['Titulo-Inventado', 'Mensaje-Inventado', 'consulta-inventada', 'sk-clave-inventada-123', 'CLAVE_INVENTADA', 'Tipo-Inventado', D, os.tmpdir(), __dirname, os.homedir()];
const limpio = s => { for (const x of NO) ok.ok(!s.toLowerCase().includes(x.toLowerCase()), `sale «${x}» en: ${s}`); }, raro = (e, mas) => Object.assign(e, mas);

test('nada de lo que trae el error llega al archivo ni al informe', () => {
  const m = `Mensaje-Inventado de «Titulo-Inventado» en ${path.join(T, 'Titulo-Inventado.md')} con sk-clave-inventada-123`, u = '/api/avances?file=consulta-inventada&clave=sk-clave-inventada-123';
  for (const e of [new Error(m), new TypeError(m), raro(new Error(m), { code: 'CLAVE_INVENTADA', name: 'Tipo-Inventado', path: T, extra: m }), raro(new Error(m), { code: 'ENOENT', stack: `Error: ${m}\n    at x (${path.join(__dirname, 'Titulo-Inventado.js')}:1:2)\n    at y (${path.join(D, 'server.js')}:3:4)` }), raro(new Error(`${m}\n    at z (${path.join(__dirname, 'server.js')}:9:9)`), { stack: undefined }), m, null, undefined, { name: m, code: m, stack: m }]) for (const url of [u, '/api/consulta-inventada', '/Titulo-Inventado?x=consulta-inventada', 'proceso', undefined]) apunta(e, url);
  const s = fs.readFileSync(F, 'utf8'); ok.ok(lista().length > 5); limpio(s); limpio(informe());
  for (const x of lista()) ok.deepEqual(Object.keys(x), ['ruta', 'estado', 'tipo', 'codigo', 'sitio', 'version', 'node', 'sistema', 'veces', 'primera', 'ultima']);
});
test('dice dónde, qué y cuántas veces; los repetidos se cuentan', () => {
  let e; try { require('./nombres.js').igual(); } catch (x) { e = x; } for (let i = 0; i < 3; i++) apunta(e, '/api/state'); const [x, ...mas] = lista(); ok.equal(mas.length, 0); ok.equal(x.veces, 3); ok.ok(x.ultima >= x.primera); ok.equal(x.ruta, '/api/state'); ok.match(x.sitio, /^nombres\.js:\d+:\d+$/);
  ok.match(informe(), /1\. TypeError en nombres\.js:\d+:\d+\n {3}Al pedir \/api\/state, respuesta 500\. 3 veces, (?:de )?\d{4}-/); apunta(Object.assign(new Error('x'), { code: 'ENOSPC' })); ok.match(informe(), /Error ENOSPC/); ok.equal(lista().length, 2);
});
test('no crece sin fin, y un archivo estropeado o tocado a mano no rompe ni se cuela', () => {
  for (let i = 0; i < 60; i++) apunta(raro(new Error(), { stack: `Error\n    at x (${path.join(__dirname, 'server.js')}:${i + 1}:1)` }), '/api/state'); ok.equal(lista().length, 50); ok.equal(lista()[0].sitio, 'server.js:60:1'); ok.ok(fs.statSync(F).size < 25e3);
  const l = lista(); fs.writeFileSync(F, JSON.stringify([{ ...l[0], sitio: 'Titulo-Inventado' }, { ...l[1], extra: 'sk-clave-inventada-123' }, null, 7])); ok.equal(lista().length, 1); limpio(informe()); apunta(new Error(), '/api/state'); limpio(fs.readFileSync(F, 'utf8'));
  fs.writeFileSync(F, '{roto'); ok.deepEqual(lista(), []); ok.match(informe(), /Ningún error apuntado/); apunta(new Error(), '/api/state'); ok.equal(lista().length, 1);
});
test('si no se puede guardar, calla y el informe lo cuenta', () => { const d = path.dirname(guardado.dir); fs.rmSync(d, { recursive: true, force: true }); fs.writeFileSync(d, 'no soy una carpeta'); ok.doesNotThrow(() => apunta(new Error('x'), '/api/state')); ok.match(informe(), /Y 1 vez no se pudo guardar/); fs.rmSync(d); });
test('en el servidor de verdad: lo inesperado se apunta, lo normal no, y si se cae también', async () => {
  fs.writeFileSync(path.join(T, 'Titulo-Inventado.md'), '---\ntype: task\nstatus: active\ntoca: Me\n---\n# Titulo-Inventado\n'); const pre = path.join(D, 'falla.js'), p = await libre(), url = `http://127.0.0.1:${p}`;
  // Un fallo de mentira al leer las versiones, y otro que tumba el proceso
  fs.writeFileSync(pre, `const fs=require('fs'),s=fs.statSync;fs.statSync=(f,...a)=>{if(/Titulo-Inventado\\.md$/.test(f)&&fs.existsSync(${JSON.stringify(path.join(D, 'rompe'))}))throw Object.assign(Error('Mensaje-Inventado '+f+' sk-clave-inventada-123'),{code:'EIO',path:f});return s(f,...a)};setInterval(()=>{if(fs.existsSync(${JSON.stringify(path.join(D, 'cae'))}))throw new RangeError('Mensaje-Inventado '+__filename)},50)`);
  const srv = spawn(process.execPath, ['-r', pre, path.join(__dirname, 'server.js'), '--port', p], { env: { ...env, TABLERO_DENTRO: '1' }, stdio: 'ignore' }), sale = new Promise(r => srv.on('exit', r)), pide = async (u, o) => { const r = await fetch(url + u, o); return [r.status, await r.json()]; }, manda = (u, body) => pide(u, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body });
  try {
    for (let i = 0; i < 100; i++) try { await fetch(url + '/api/state'); break; } catch { await new Promise(r => setTimeout(r, 50)); }
    ok.equal((await manda('/api/new', '{"title":"Titulo-Inventado"}'))[0], 409); ok.equal((await pide('/api/versiones?file=consulta-inventada'))[0], 404); ok.deepEqual(lista(), []);
    ok.equal((await manda('/api/task', '{"file":"Titulo-Inventado sk-clave-inventada-123'))[0], 500); fs.writeFileSync(path.join(D, 'rompe'), ''); ok.equal((await pide('/api/versiones?file=Titulo-Inventado.md'))[0], 500);
    const [c, { texto }] = await pide('/api/errores'); ok.equal(c, 200); ok.match(texto, /SyntaxError en server\.js:\d+:\d+\n {3}Al pedir \/api\/task, /); ok.match(texto, /Error EIO en versiones\.js:\d+:\d+\n {3}Al pedir \/api\/versiones, /); limpio(texto); limpio(fs.readFileSync(F, 'utf8')); fs.rmSync(path.join(D, 'rompe'));
    const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'errores'], { env, encoding: 'utf8' }); ok.equal(r.stdout, texto); ok.equal(JSON.parse(spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'errores', '--json'], { env, encoding: 'utf8' }).stdout).errores.length, 2);
    fs.writeFileSync(path.join(D, 'cae'), ''); ok.notEqual(await sale, 0); ok.match(informe(), /RangeError\n {3}El servidor se paró\. 1 vez/); limpio(informe());
  } finally { srv.kill(); }
});
