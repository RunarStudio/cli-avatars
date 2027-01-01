// node --test : vuelta atrás, copia extra, prueba de la copia y arreglo de una nota rota.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-m-')));
process.env.HOME = process.env.USERPROFILE = path.join(D, 'casa');
// Git, sin la configuración de este PC
process.env.GIT_CONFIG_NOSYSTEM = '1'; process.env.XDG_CONFIG_HOME = D; process.env.GIT_CONFIG_GLOBAL = path.join(D, 'gitconfig'); fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { propone } = require('./arregla.js');
const cabecera = require('./cabecera.js');
const guardado = require('./guardado.js');
const copiaOtra = require('./copia-otra.js');
const pruebaCopia = require('./prueba-copia.js');
const copias = require('./copias.js');

test('un arreglo sencillo cierra la cabecera y deja la nota legible', () => {
  const roto = '---\ntype: task\nstatus: active\ntoca: Me\n\n# T\n';
  ok.ok(cabecera.mira(Buffer.from(roto)));
  const p = propone(roto);
  ok.ok(p); ok.match(p.cambio, /---/); ok.equal(cabecera.mira(Buffer.from(p.despues)), null);
  ok.equal(propone('---\ntype: task\nstatus: active\n---\n# T\n'), null);
});

test('la copia extra no entra en las tareas, avisa si falta la carpeta y solo borra las suyas', () => {
  const T = path.join(D, 'tareas'), O = path.join(D, 'otra'); fs.mkdirSync(T, { recursive: true }); fs.mkdirSync(O);
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: active\n---\n# Una\n');
  const g = guardado({ tasksDir: T, configPath: path.join(D, 'config.json') });
  copias({ TASKS: T, guardado: g }).haz();
  const dentro = copiaOtra({ TASKS: T, destino: path.join(T, 'copias'), guardado: g });
  dentro.haz(); ok.match(dentro.estado().error, /carpeta de tareas/);
  const falta = copiaOtra({ TASKS: T, destino: path.join(D, 'no-esta'), guardado: g });
  falta.haz(); ok.match(falta.estado().aviso, /disco/);
  fs.writeFileSync(path.join(O, 'mia.zip'), 'no');
  let t = new Date(2026, 11, 1, 10);
  const c = copiaOtra({ TASKS: T, destino: O, guardado: g, ahora: () => t, tope: 2 });
  c.haz(); t = new Date(2026, 11, 2, 10); fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: active\n---\n# Una\nmas\n'); copias({ TASKS: T, guardado: g }).haz(); c.haz();
  t = new Date(2026, 11, 3, 10); fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: done\n---\n# Una\n'); copias({ TASKS: T, guardado: g }).haz(); c.haz();
  const l = fs.readdirSync(O).sort();
  ok.ok(l.includes('mia.zip')); ok.equal(l.filter(f => f.startsWith('tablero-copia-')).length, 2);
});

test('la prueba de la copia abre el zip en temporal y no toca las tareas', () => {
  const T = path.join(D, 'tareas2'); fs.mkdirSync(T, { recursive: true });
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: active\n---\n# Una\n');
  const g = guardado({ tasksDir: T, configPath: path.join(D, 'config2.json') });
  copias({ TASKS: T, guardado: g }).haz();
  const antes = fs.readFileSync(path.join(T, 'Una.md'), 'utf8');
  const p = pruebaCopia({ guardado: g });
  const r = p.haz({ forzar: true });
  ok.equal(r.bien, true); ok.match(r.que, /temporal/);
  ok.equal(fs.readFileSync(path.join(T, 'Una.md'), 'utf8'), antes);
});

test('si la versión nueva no arranca, vuelve a la anterior y no toca las notas', async () => {
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-vuelta-')), casa = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-vuelta-casa-'));
  fs.mkdirSync(path.join(R, 'tasks'));
  fs.writeFileSync(path.join(R, 'arranca.js'), fs.readFileSync(path.join(__dirname, 'arranca.js')));
  fs.writeFileSync(path.join(R, 'config.js'), fs.readFileSync(path.join(__dirname, 'config.js')));
  fs.writeFileSync(path.join(R, '.gitignore'), 'tasks/*.md\n');
  fs.writeFileSync(path.join(R, 'tasks', 'Nota.md'), 'no tocar\n');
  const bueno = `const http=require('http');const p=+process.argv[process.argv.indexOf('--port')+1];http.createServer((q,r)=>{r.writeHead(200);r.end('{}')}).listen(p,'127.0.0.1');`;
  fs.writeFileSync(path.join(R, 'server.js'), bueno);
  const git = (...a) => execFileSync('git', ['-c', 'user.email=demo@example.com', '-c', 'user.name=Demo', ...a], { cwd: R, encoding: 'utf8' });
  git('init'); git('add', 'arranca.js', 'config.js', 'server.js', '.gitignore'); git('commit', '-m', 'buena');
  const bien = git('rev-parse', 'HEAD').trim();
  const port = await require('./puerto-libre.js').libre();
  const env = { ...process.env, HOME: casa, USERPROFILE: casa };
  const lanza = () => spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  const marca = () => { try { const d = path.join(casa, '.tablero-3d'); const f = fs.readdirSync(d).find(n => n.startsWith('arranque-')); return f ? JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) : {}; } catch { return {}; } };
  const espera = async () => { const t0 = Date.now(); while (Date.now() - t0 < 8000) { try { const r = await fetch('http://127.0.0.1:' + port + '/api/state'); if (r.ok && marca().bueno) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('no contestó'); };
  let s = lanza(); await espera(); s.kill(); await new Promise(r => s.once('exit', r));
  fs.writeFileSync(path.join(R, 'server.js'), 'process.exit(1)\n');
  git('add', 'server.js'); git('commit', '-m', 'rota');
  const rota = git('rev-parse', 'HEAD').trim();
  s = lanza(); await espera();
  ok.equal(git('rev-parse', 'HEAD').trim(), bien);
  ok.equal(fs.readFileSync(path.join(R, 'tasks', 'Nota.md'), 'utf8'), 'no tocar\n');
  s.kill(); await new Promise(r => s.once('exit', r));
  process.env.HOME = process.env.USERPROFILE = casa;
  const V = require(path.join(R, 'arranca.js'));
  fs.writeFileSync(path.join(R, 'sucio.txt'), 'x');
  await V.cambia('adelante');
  ok.equal(git('rev-parse', 'HEAD').trim(), rota);
  ok.equal(fs.readFileSync(path.join(R, 'tasks', 'Nota.md'), 'utf8'), 'no tocar\n');
  ok.equal(fs.readFileSync(path.join(R, 'sucio.txt'), 'utf8'), 'x');
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true });
});
