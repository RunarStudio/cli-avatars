// node --test : el lanzador de Windows. Puerto y carpeta de config.json, si el tablero ya escucha, unirse o arrancar, reintentos y el registro de inicio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const L = require('./lanzador.js'), { libre } = require('./puerto-libre.js');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-lanz-')));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('sin config.json: puerto 8770 y tareas en ./tasks', () => {
  const a = L.ajustes({ dir: D, env: {}, argv: [] });
  ok.equal(a.port, 8770); ok.equal(a.tasksDir, path.join(D, 'tasks')); ok.equal(a.url, 'http://127.0.0.1:8770/');
});

test('config.json: puerto y tasksDir fuera de la carpeta del código', () => {
  const fuera = path.join(D, 'notas-fuera'); fs.mkdirSync(fuera, { recursive: true });
  fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify({ port: 8799, tasksDir: fuera }));
  const a = L.ajustes({ dir: D, env: {}, argv: [] });
  ok.equal(a.port, 8799); ok.equal(a.tasksDir, fuera); ok.equal(a.url, 'http://127.0.0.1:8799/');
});

test('flags y entorno pisan config.json, como en config.js', () => {
  fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify({ port: 8799, tasksDir: './tasks' }));
  ok.equal(L.ajustes({ dir: D, env: { TABLERO_PORT: '8801' }, argv: [] }).port, 8801);
  ok.equal(L.ajustes({ dir: D, env: { TABLERO_PORT: '8801' }, argv: ['--port', '8802'] }).port, 8802);
  const otra = path.join(D, 'otra'); fs.mkdirSync(otra, { recursive: true });
  ok.equal(L.ajustes({ dir: D, env: { TABLERO_TASKS_DIR: otra }, argv: [] }).tasksDir, otra);
});

test('--config apunta a otro archivo, con su puerto', () => {
  const c = path.join(D, 'otro.json'); fs.writeFileSync(c, JSON.stringify({ port: 8810, tasksDir: './x' }));
  const a = L.ajustes({ dir: D, env: {}, argv: ['--config', c] });
  ok.equal(a.port, 8810); ok.equal(a.configPath, c); ok.equal(a.tasksDir, path.join(D, 'x'));
});

test('sonda: libre, tablero de verdad y puerto ocupado por otra cosa', async t => {
  const port = await libre();
  ok.equal((await L.sonda(port)).estado, 'libre');
  const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const T = path.join(D, 'tareas-sonda'); fs.mkdirSync(T, { recursive: true });
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', path.join(D, 'no.json')], { env, stdio: 'pipe' });
  t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  ok.equal((await L.sonda(port)).estado, 'tablero');
  s.kill(); await new Promise(r => s.once('exit', r));
  const otro = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end('hola'); });
  await new Promise(si => otro.listen(port, '127.0.0.1', si)); t.after(() => otro.close());
  ok.equal((await L.sonda(port)).estado, 'ocupado');
});

test('si el tablero ya escucha, se une y no arranca otro; en silencio no abre el navegador', () => {
  ok.deepEqual(L.decision({ estado: 'tablero' }), { accion: 'unir', abrir: true, propio: false });
  ok.deepEqual(L.decision({ estado: 'tablero', silencioso: true }), { accion: 'unir', abrir: false, propio: false });
  ok.deepEqual(L.decision({ estado: 'libre' }), { accion: 'arrancar', abrir: true, propio: true });
  ok.deepEqual(L.decision({ estado: 'libre', silencioso: true }), { accion: 'arrancar', abrir: false, propio: true });
  ok.deepEqual(L.decision({ estado: 'ocupado' }), { accion: 'fallo', abrir: false, propio: false });
  ok.equal(L.abreAlArrancar({ silencioso: true }), false); ok.equal(L.abreAlArrancar({ silencioso: false }), true);
});

test('la segunda instancia solo abre el tablero', () => {
  ok.deepEqual(L.decision({ estado: 'libre', segunda: true }), { accion: 'unir', abrir: true, propio: false });
  ok.deepEqual(L.decision({ estado: 'tablero', segunda: true, silencioso: true }), { accion: 'unir', abrir: false, propio: false });
});

test('reintentos: espera creciente, tope y se olvida si el servidor aguantó', () => {
  ok.equal(L.esperaMs(1), 1000); ok.equal(L.esperaMs(2), 2000); ok.equal(L.esperaMs(5), 16000);
  let caidas = [], ahora = 1000, r;
  for (let i = 0; i < L.REINTENTOS; i++) { r = L.siguienteReintento({ caidas, ahora, estableDesde: 0 }); ok.equal(r.reintentar, true); caidas = r.caidas; ahora += 10; }
  r = L.siguienteReintento({ caidas, ahora, estableDesde: 0 }); ok.equal(r.reintentar, false);
  r = L.siguienteReintento({ caidas, ahora: ahora + L.ESTABLE_MS, estableDesde: ahora }); ok.equal(r.reintentar, true); ok.equal(r.intento, 1);
});

test('inicio con Windows: ruta entre comillas y --silencioso; el registro se puede quitar', () => {
  ok.equal(L.comandoInicio('C:\\Tablero 3D\\Tablero3D.exe'), '"C:\\Tablero 3D\\Tablero3D.exe" --silencioso');
  ok.equal(L.comandoInicio('C:\\x\\Tablero3D.exe'), '"C:\\x\\Tablero3D.exe" --silencioso');
});

test('el registro no crece sin tope', () => {
  ok.equal(L.recortaLog('abc', 10), 'abc');
  ok.equal(L.recortaLog('0123456789abcd', 10), '456789abcd');
  ok.equal(L.LOG, 'tablero-lanzador.log');
});

test('CLI ajustes y sonda imprimen JSON con el puerto de config.json', async () => {
  const dir = fs.mkdtempSync(path.join(D, 'cli-'));
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ port: 8822, tasksDir: path.join(D, 'cli-tareas') }));
  fs.copyFileSync(path.join(__dirname, 'lanzador.js'), path.join(dir, 'lanzador.js'));
  const out = await new Promise((si, no) => {
    const p = spawn(process.execPath, [path.join(dir, 'lanzador.js'), 'ajustes'], { encoding: 'utf8' });
    let s = ''; p.stdout.on('data', d => s += d); p.on('exit', c => c ? no(new Error('exit ' + c)) : si(s));
  });
  const a = JSON.parse(out); ok.equal(a.port, 8822); ok.equal(a.tasksDir, path.join(D, 'cli-tareas'));
});

test('un servidor vivo que no responde se reinicia al tercer fallo', () => {
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: true, fallos: 2, visto: true }), { fallos: 0, reinicia: false, visto: true });
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 0, visto: true }), { fallos: 1, reinicia: false, visto: true });
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 2, visto: true }), { fallos: 3, reinicia: true, visto: true });
  ok.deepEqual(L.colgado({ propio: false, vivo: true, responde: false, fallos: 2, visto: true }), { fallos: 0, reinicia: false, visto: false });
});

test('un arranque lento o el despertar no reinician un servidor que aún no ha contestado', () => {
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 2, visto: false, desdeArranque: 20000 }), { fallos: 0, reinicia: false, visto: false });
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 2, visto: true, salto: true }), { fallos: 0, reinicia: false, visto: true });
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 2, visto: true, gracia: true }), { fallos: 0, reinicia: false, visto: true });
  ok.deepEqual(L.colgado({ propio: true, vivo: true, responde: false, fallos: 2, visto: false, desdeArranque: L.ARRANQUE_MS }), { fallos: 3, reinicia: true, visto: false });
});

test('el .cs del lanzador usa el mismo tope de reintentos y el menú en español', () => {
  const cs = fs.readFileSync(path.join(__dirname, 'windows', 'Tablero3D.cs'), 'utf8');
  ok.match(cs, /Reintentos\s*=\s*5/); ok.match(cs, /VentanaMs\s*=\s*120000/); ok.match(cs, /EstableMs\s*=\s*60000/);
  for (const t of ['Abrir tablero', 'Reiniciar', 'Iniciar con Windows', 'Salir']) ok.ok(cs.includes(t), t);
  ok.ok(cs.includes('--silencioso')); ok.ok(cs.includes('tablero-lanzador.log'));
  ok.ok(cs.includes('Kill')); ok.ok(cs.includes('taskkill')); ok.ok(cs.includes('/T'));
  ok.ok(cs.includes('MiraSiCuelga')); ok.ok(cs.includes('no responde'));
  ok.ok(cs.includes('90000')); ok.ok(cs.includes('15000')); ok.ok(cs.includes('30000')); ok.ok(cs.includes('graciaHasta'));
});
