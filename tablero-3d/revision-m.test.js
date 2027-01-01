// node --test : revisión del vigilante, la vuelta atrás, el hijo y el reinicio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), net = require('net'), { spawn, execFileSync } = require('child_process');
const { libre } = require('./puerto-libre.js');
// Git, sin la configuración de este PC
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rev-m-git-')));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
process.env.GIT_CONFIG_NOSYSTEM = '1'; process.env.XDG_CONFIG_HOME = D; process.env.GIT_CONFIG_GLOBAL = path.join(D, 'gitconfig'); fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '');

const gitDe = R => (...a) => execFileSync('git', ['-c', 'user.email=demo@example.com', '-c', 'user.name=Demo', ...a], { cwd: R, encoding: 'utf8' });
const marcaDe = casa => { try { const d = path.join(casa, '.tablero-3d'); const f = fs.readdirSync(d).find(n => n.startsWith('arranque-')); return f ? JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) : {}; } catch { return {}; } };
const escribeMarca = (casa, R, m) => {
  const dir = path.join(casa, '.tablero-3d'); fs.mkdirSync(dir, { recursive: true });
  const hash = require('crypto').createHash('sha1').update(fs.realpathSync(R)).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'arranque-' + hash + '.json'), JSON.stringify(m));
};
async function esperaPuerto(port, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch('http://127.0.0.1:' + port + '/api/state'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error('no contestó ' + port);
}
async function puertoLibre(port, ms = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const ocupado = await new Promise(si => { const s = net.connect({ host: '127.0.0.1', port }, () => { s.end(); si(true); }); s.on('error', () => si(false)); });
    if (!ocupado) return;
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error('el puerto sigue ocupado');
}
function copiaVigilante(R) {
  fs.writeFileSync(path.join(R, 'arranca.js'), fs.readFileSync(path.join(__dirname, 'arranca.js')));
  fs.writeFileSync(path.join(R, 'config.js'), fs.readFileSync(path.join(__dirname, 'config.js')));
}
const buenoJs = `const http=require('http');const p=+process.argv[process.argv.indexOf('--port')+1];http.createServer((q,r)=>{r.writeHead(200);r.end('{}')}).listen(p,'127.0.0.1');`;
const lentoJs = `const http=require('http');const p=+process.argv[process.argv.indexOf('--port')+1];setTimeout(()=>http.createServer((q,r)=>{r.writeHead(200);r.end('{}')}).listen(p,'127.0.0.1'),2500);`;

async function repoBase() {
  const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rev-m-'))), casa = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rev-m-casa-')));
  copiaVigilante(R);
  fs.writeFileSync(path.join(R, 'server.js'), buenoJs);
  const git = gitDe(R);
  git('init'); git('add', 'arranca.js', 'config.js', 'server.js'); git('commit', '-m', 'buena');
  return { R, casa, git, bien: git('rev-parse', 'HEAD').trim(), env: { ...process.env, HOME: casa, USERPROFILE: casa } };
}

test('una versión ya buena no se mata aunque tarde más que la ventana de una nueva', async () => {
  const { R, casa, env } = await repoBase();
  const port = await libre();
  fs.writeFileSync(path.join(R, 'server.js'), lentoJs);
  const git = gitDe(R); git('add', 'server.js'); git('commit', '-m', 'lenta');
  const h = git('rev-parse', 'HEAD').trim();
  escribeMarca(casa, R, { bueno: h, anterior: '', siguiente: '' });
  const s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env: { ...env, TABLERO_ARRANQUE_MS: '800', TABLERO_SONDA_MS: '400' }, stdio: 'ignore' });
  try {
    await esperaPuerto(port, 8000);
    ok.equal(git('rev-parse', 'HEAD').trim(), h);
  } finally { s.kill(); await new Promise(r => s.once('exit', r)); fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true }); }
});

test('una versión nueva que no contesta vuelve atrás sin mover la rama ni tirar el commit', async () => {
  const { R, casa, git, bien, env } = await repoBase();
  const port = await libre();
  let s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  await esperaPuerto(port);
  const t0 = Date.now(); while (Date.now() - t0 < 4000 && !marcaDe(casa).bueno) await new Promise(r => setTimeout(r, 50));
  s.kill(); await new Promise(r => s.once('exit', r)); await puertoLibre(port);
  fs.writeFileSync(path.join(R, 'server.js'), 'process.exit(1)\n');
  git('add', 'server.js'); git('commit', '-m', 'rota');
  const rota = git('rev-parse', 'HEAD').trim();
  const rama = git('symbolic-ref', '--short', 'HEAD').trim();
  fs.writeFileSync(path.join(R, 'suelto.txt'), 'queda');
  s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env: { ...env, TABLERO_ARRANQUE_MS: '2000' }, stdio: 'ignore' });
  await esperaPuerto(port);
  ok.equal(git('rev-parse', 'HEAD').trim(), bien);
  ok.equal(git('rev-parse', rama).trim(), rota);
  ok.equal(git('cat-file', '-t', rota).trim(), 'commit');
  ok.equal(fs.readFileSync(path.join(R, 'suelto.txt'), 'utf8'), 'queda');
  ok.doesNotMatch(fs.readFileSync(path.join(R, 'arranca.js'), 'utf8'), /reset --hard/);
  s.kill(); await new Promise(r => s.once('exit', r));
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true });
});

test('puerto ocupado, parada del usuario, intentando viejo y caída tarde no vuelven atrás', async () => {
  const { R, casa, git, bien, env } = await repoBase();
  const port = await libre();
  let s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  await esperaPuerto(port);
  let t0 = Date.now(); while (Date.now() - t0 < 4000 && !marcaDe(casa).bueno) await new Promise(r => setTimeout(r, 50));
  s.kill(); await new Promise(r => s.once('exit', r)); await puertoLibre(port);

  fs.writeFileSync(path.join(R, 'server.js'), 'process.exit(1)\n');
  git('add', 'server.js'); git('commit', '-m', 'rota');
  const rota = git('rev-parse', 'HEAD').trim();
  const otro = http.createServer((q, r) => { r.writeHead(204); r.end(); });
  await new Promise(si => otro.listen(port, '127.0.0.1', si));
  s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  const codigo = await new Promise(r => s.once('exit', r));
  ok.equal(codigo, 0); ok.equal(git('rev-parse', 'HEAD').trim(), rota);
  await new Promise(si => otro.close(si));

  fs.writeFileSync(path.join(R, 'server.js'), lentoJs);
  git('add', 'server.js'); git('commit', '-m', 'lenta');
  const lenta = git('rev-parse', 'HEAD').trim();
  s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env: { ...env, TABLERO_ARRANQUE_MS: '8000' }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 400));
  s.kill(); await new Promise(r => s.once('exit', r));
  ok.equal(git('rev-parse', 'HEAD').trim(), lenta);

  escribeMarca(casa, R, { bueno: bien, intentando: lenta, anterior: bien });
  fs.writeFileSync(path.join(R, 'server.js'), buenoJs);
  git('add', 'server.js'); git('commit', '-m', 'otra-buena');
  const otra = git('rev-parse', 'HEAD').trim();
  escribeMarca(casa, R, { bueno: bien, intentando: otra, anterior: bien });
  s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  await esperaPuerto(port);
  ok.equal(git('rev-parse', 'HEAD').trim(), otra);
  s.kill(); await new Promise(r => s.once('exit', r)); await puertoLibre(port);

  fs.writeFileSync(path.join(R, 'server.js'), `const http=require('http');const p=+process.argv[process.argv.indexOf('--port')+1];const s=http.createServer((q,r)=>{r.writeHead(200);r.end('{}')});s.listen(p,'127.0.0.1',()=>setTimeout(()=>process.exit(1),700));`);
  git('add', 'server.js'); git('commit', '-m', 'cae-luego');
  const cae = git('rev-parse', 'HEAD').trim();
  s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  await esperaPuerto(port);
  await new Promise(r => s.once('exit', r));
  ok.equal(git('rev-parse', 'HEAD').trim(), cae);
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true });
});

test('nueve reinicios seguidos no apagan un tablero que luego contesta', async () => {
  const { R, casa, env } = await repoBase();
  const port = await libre();
  fs.writeFileSync(path.join(R, 'n.txt'), '0');
  fs.writeFileSync(path.join(R, 'server.js'), `const fs=require('fs');let n=+fs.readFileSync('n.txt','utf8')||0;n++;fs.writeFileSync('n.txt',String(n));if(n<=9)process.exit(75);const http=require('http');const p=+process.argv[process.argv.indexOf('--port')+1];http.createServer((q,r)=>{r.writeHead(200);r.end('{}')}).listen(p,'127.0.0.1');`);
  const s = spawn(process.execPath, ['arranca.js', '--port', String(port)], { cwd: R, env, stdio: 'ignore' });
  try { await esperaPuerto(port, 10000); ok.equal(fs.readFileSync(path.join(R, 'n.txt'), 'utf8'), '10'); }
  finally { s.kill(); await new Promise(r => s.once('exit', r)); fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true }); }
});

test('si matan al vigilante, el hijo suelta el puerto', async () => {
  const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rev-hijo-')));
  const T = path.join(D, 'tareas'); fs.mkdirSync(T);
  const port = await libre();
  const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D };
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', String(port), '--tasks', T, '--config', path.join(D, 'no.json')], { env, stdio: 'ignore' });
  try {
    await esperaPuerto(port, 12000);
    s.kill('SIGKILL');
    await puertoLibre(port, 5000);
  } finally { try { s.kill('SIGKILL'); } catch {} fs.rmSync(D, { recursive: true, force: true }); }
});

test('el reinicio entrega la respuesta antes de salir', async () => {
  const port = await libre();
  const hijo = path.join(os.tmpdir(), 'rev-reinicio-' + port + '.js');
  fs.writeFileSync(hijo, `process.env.TABLERO_DENTRO='1';const http=require('http');const a=require(${JSON.stringify(path.join(__dirname, 'actualizar.js'))});const s=http.createServer((q,r)=>{a.pideReinicio();setTimeout(()=>r.end('entregado'),1200)});a.vigilar(s);s.listen(${port},'127.0.0.1');`);
  const s = spawn(process.execPath, [hijo], { stdio: 'ignore' });
  try {
    await new Promise(r => setTimeout(r, 200));
    const cuerpo = await new Promise((si, no) => {
      http.get({ host: '127.0.0.1', port, path: '/' }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => si(b)); }).on('error', no);
    });
    ok.equal(cuerpo, 'entregado');
    const codigo = await new Promise(r => s.once('exit', r));
    ok.equal(codigo, 75);
  } finally { try { s.kill(); } catch {} fs.rmSync(hijo, { force: true }); }
});

test('un archivo seguido sin guardar impide cambiar de versión; uno suelto no', async () => {
  const { R, casa, git, bien, env } = await repoBase();
  process.env.HOME = process.env.USERPROFILE = casa;
  const V = require(path.join(R, 'arranca.js'));
  fs.writeFileSync(path.join(R, 'server.js'), buenoJs + '\n');
  git('add', 'server.js'); git('commit', '-m', 'segunda');
  const segunda = git('rev-parse', 'HEAD').trim();
  escribeMarca(casa, R, { bueno: segunda, anterior: bien, siguiente: '', rama: git('symbolic-ref', '--short', 'HEAD').trim() });
  fs.writeFileSync(path.join(R, 'server.js'), buenoJs + '\n// cambio\n');
  await ok.rejects(() => V.cambia('atras'), /sin guardar/);
  git('checkout', '--', 'server.js');
  fs.writeFileSync(path.join(R, 'suelto.txt'), 'x');
  await V.cambia('atras');
  ok.equal(git('rev-parse', 'HEAD').trim(), bien);
  ok.equal(git('rev-parse', marcaDe(casa).rama).trim(), segunda);
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(casa, { recursive: true, force: true });
});

test('el service worker borra los paquetes viejos y deja el actual', async () => {
  const guardado = new Map();
  const cache = {
    put: async (q, r) => { guardado.set(q.url || q, r); },
    keys: async () => [...guardado.keys()].map(url => ({ url })),
    delete: async k => guardado.delete(k.url || k),
    match: async () => null,
  };
  const listeners = {};
  const prev = { self: global.self, caches: global.caches, location: global.location, fetch: global.fetch };
  global.self = { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim: async () => {} } };
  global.caches = { open: async () => cache };
  global.location = { origin: 'http://tablero.test' };
  global.fetch = async q => ({ ok: true, status: 200, clone() { return this; }, headers: new Headers() });
  try {
    const src = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
    require('vm').runInNewContext(src, { self: global.self, caches: global.caches, location: global.location, fetch: global.fetch, URL, Headers, Response, console });
    const pide = async ruta => {
      let hecho;
      listeners.fetch({ request: { method: 'GET', url: 'http://tablero.test' + ruta, headers: new Headers(), mode: 'cors' }, respondWith(p) { hecho = p; } });
      await hecho;
    };
    await pide('/b/viejo/tablero.js');
    await pide('/b/nuevo/tablero.js');
    ok.equal([...guardado.keys()].some(u => u.includes('/b/viejo/')), false);
    ok.equal([...guardado.keys()].some(u => u.includes('/b/nuevo/')), true);
  } finally { global.self = prev.self; global.caches = prev.caches; global.location = prev.location; global.fetch = prev.fetch; }
});

test('el puerto del vigilante sale de config.js', () => {
  const src = fs.readFileSync(path.join(__dirname, 'arranca.js'), 'utf8');
  ok.match(src, /require\('\.\/config\.js'\)\.port/);
  ok.doesNotMatch(src, /execFileSync/);
  ok.doesNotMatch(src, /vueltas > 8/);
});
