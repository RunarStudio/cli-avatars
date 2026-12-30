// Arranca el servidor y, si una versión nueva no llega a contestar, vuelve a la anterior sin borrar commits. No toca las notas.
const { spawn, execFile } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), crypto = require('crypto');

const dir = __dirname;
const ARRANQUE_MS = +(process.env.TABLERO_ARRANQUE_MS || 90000);
const SONDA_MS = +(process.env.TABLERO_SONDA_MS || 5000);
const marcaPath = () => path.join(os.homedir(), '.tablero-3d', 'arranque-' + crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10) + '.json');
const lee = () => { try { return JSON.parse(fs.readFileSync(marcaPath(), 'utf8')); } catch { return {}; } };
const guarda = m => { fs.mkdirSync(path.dirname(marcaPath()), { recursive: true }); fs.writeFileSync(marcaPath(), JSON.stringify(m)); };
const espera = ms => new Promise(r => setTimeout(r, ms));

function git(args) {
  return new Promise(ok => execFile('git', ['-c', 'core.quotePath=false', ...args], { cwd: dir, encoding: 'utf8', windowsHide: true }, (e, out) => ok({ bien: !e, out: String(out || '').trim() })));
}
async function head() { const r = await git(['rev-parse', 'HEAD']); return r.bien ? r.out : ''; }
async function rama() { const r = await git(['symbolic-ref', '--short', '-q', 'HEAD']); return r.bien ? r.out : ''; }
async function sucio() { const r = await git(['status', '--porcelain', '--untracked-files=no']); return !r.bien || r.out !== ''; }
async function ancestro(sha, de) {
  if (!sha || !de) return false;
  if (sha === de) return true;
  return (await git(['merge-base', '--is-ancestor', sha, de])).bien;
}
async function punta() {
  const n = (await rama()) || lee().rama || '';
  if (!n) return { rama: '', sha: '' };
  const r = await git(['rev-parse', '--verify', n]);
  return { rama: n, sha: r.bien ? r.out : '' };
}

function puerto() {
  try { return require('./config.js').port; } catch { return 8770; }
}

function pide(port, ms) {
  return new Promise(ok => {
    const q = http.get({ host: '127.0.0.1', port, path: '/api/state', timeout: ms }, r => { r.resume(); ok(r.statusCode === 200); });
    q.on('error', () => ok(false));
    q.on('timeout', () => { q.destroy(); ok(false); });
  });
}
function ocupado(port) {
  return new Promise(ok => {
    const s = net.connect({ host: '127.0.0.1', port }, () => { s.end(); ok(true); });
    s.on('error', () => ok(false));
  });
}

async function sano(port, proc, tope) {
  const t0 = Date.now();
  while (proc.exitCode == null && proc.signalCode == null) {
    if (await pide(port, SONDA_MS)) return true;
    if (tope && Date.now() - t0 > tope) return false;
    await espera(300);
  }
  return false;
}

async function puedeMover(sha) {
  if (!sha || await sucio()) return false;
  const actual = await head(), p = await punta();
  if (!actual || !p.sha) return false;
  if (!(await ancestro(actual, p.sha)) && actual !== p.sha) return false;
  if (!(await ancestro(sha, p.sha))) return false;
  return true;
}

async function vuelve(sha) {
  if (!(await puedeMover(sha))) return false;
  const actual = await head();
  if (!actual || sha === actual || !(await ancestro(sha, actual))) return false;
  const antes = await rama();
  const ok = await git(['checkout', '--detach', sha]);
  if (!ok.bien || await head() !== sha) return false;
  if (antes) guarda({ ...lee(), rama: antes });
  return true;
}

async function adelanteA(sha) {
  if (!(await puedeMover(sha))) return false;
  const actual = await head();
  if (!actual || sha === actual || !(await ancestro(actual, sha))) return false;
  const p = await punta();
  const cmd = p.sha === sha && p.rama ? ['checkout', p.rama] : ['checkout', '--detach', sha];
  const ok = await git(cmd);
  return ok.bien && await head() === sha;
}

function lanza() {
  return spawn(process.execPath, [...process.execArgv, path.join(dir, 'server.js'), ...process.argv.slice(2).filter(a => a !== '--adelante' && a !== '--volver')], {
    cwd: dir, stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, TABLERO_DENTRO: '1' }, windowsHide: true,
  });
}

let parando = false, hijo = null;
function corta() {
  parando = true;
  try { hijo?.kill(); } catch {}
  if (!hijo) process.exit(0);
}

async function corre() {
  process.on('SIGTERM', corta); process.on('SIGINT', corta);
  if (process.argv.includes('--adelante') || process.argv.includes('--volver')) {
    const m = lee(), ir = process.argv.includes('--adelante'), sha = ir ? m.siguiente : m.anterior;
    const bien = ir ? await adelanteA(sha) : await vuelve(sha);
    if (!bien) { console.error('No he podido cambiar de versión. Las notas no se han tocado. Si esta copia no tiene arranca.js, vuelve con: git switch ' + (m.rama || 'la-rama')); process.exit(1); }
    guarda({ ...lee(), bueno: await head(), intentando: '', siguiente: ir ? '' : (m.siguiente || sha) });
  }

  let m = lee(), h = await head();
  // Un «intentando» de un corte de luz no basta para volver atrás. Se prueba otra vez.
  if (m.intentando) { m = { ...m, intentando: '' }; guarda(m); }
  const conocido = !!(m.bueno && m.bueno === h);
  const anterior = !conocido && m.bueno && m.bueno !== h ? m.bueno : '';
  guarda({ ...m, intentando: conocido ? '' : h, rama: (await rama()) || m.rama || '' });

  const port = puerto();
  if (await ocupado(port)) {
    console.error('El puerto ' + port + ' ya está ocupado. No he arrancado otro ni he cambiado de versión.');
    process.exit(0);
  }

  const vigila = async (proc, nueva) => {
    hijo = proc;
    const fin = new Promise(ok => proc.on('exit', (c, senal) => ok({ c, senal })));
    // Una versión ya buena puede tardar en un Windows lento: no se mata por no contestar.
    const bien = sano(port, proc, nueva ? ARRANQUE_MS : 0).then(si => ({ si }));
    const r = await Promise.race([fin, bien]);
    if (r.si) {
      const ahora = await head(), prev = lee();
      guarda({ ...prev, bueno: ahora, intentando: '', anterior: prev.bueno && prev.bueno !== ahora ? prev.bueno : (prev.anterior || ''), siguiente: prev.siguiente && prev.siguiente !== ahora ? prev.siguiente : '' });
      return await fin;
    }
    if (r.si === false && proc.exitCode == null && proc.signalCode == null) { try { proc.kill(); } catch {} }
    return r.c != null || r.senal ? r : await fin;
  };

  let codigo = await vigila(lanza(), !conocido);
  let seguidos = 0, desde = Date.now();
  while (codigo.c === 75 && !parando) {
    if (Date.now() - desde > 20000) { seguidos = 0; desde = Date.now(); }
    if (++seguidos > 8) { console.error('El servidor ha pedido reiniciarse demasiadas veces seguidas. Espero y vuelvo a probar.'); await espera(2000); seguidos = 0; }
    const ahora = await head();
    codigo = await vigila(lanza(), ahora !== lee().bueno);
  }

  const ahora = await head();
  // Si esta versión ya contestó, una caída posterior no es un arranque fallido.
  const falloArranque = !parando && lee().bueno !== ahora && codigo.c !== 75 && codigo.c !== 0 && !codigo.senal;
  if (falloArranque && anterior && anterior !== ahora && !(await ocupado(port))) {
    if (await vuelve(anterior)) {
      const p = await punta();
      console.error('La versión nueva no ha arrancado bien. He vuelto a la anterior, sin borrar commits. Para volver a la nueva: node arranca.js --adelante' + (p.rama ? ', o git switch ' + p.rama : ''));
      guarda({ ...lee(), malo: ahora, intentando: '', bueno: anterior, anterior, siguiente: ahora, rama: p.rama || lee().rama || '' });
      codigo = await vigila(lanza(), false);
    }
  }
  process.exit(parando ? 0 : (codigo.c ?? 1));
}

let cache = null, cacheEn = 0;
async function estado() {
  if (cache && Date.now() - cacheEn < 4000) return cache;
  const m = lee(), h = await head(), limpio = !(await sucio());
  cache = { head: h, bueno: m.bueno || '', anterior: m.anterior || '', siguiente: m.siguiente || '', rama: m.rama || '', limpio, puedeVolver: !!(m.anterior && m.anterior !== h && limpio), puedeAdelante: !!(m.siguiente && m.siguiente !== h && limpio) };
  cacheEn = Date.now();
  return cache;
}

async function cambia(hacia) {
  cache = null;
  if (await sucio()) { const e = new Error('Hay cambios sin guardar en Git. No he tocado nada.'); e.code = 409; throw e; }
  const m = lee(), h = await head(), sha = hacia === 'adelante' ? m.siguiente : m.anterior;
  if (!sha || sha === h) { const e = new Error(hacia === 'adelante' ? 'No hay una versión más nueva a la que volver.' : 'No hay una versión anterior guardada.'); e.code = 409; throw e; }
  const bien = hacia === 'adelante' ? await adelanteA(sha) : await vuelve(sha);
  if (!bien) { const e = new Error('Git no ha podido cambiar de versión. No he tocado las notas.'); e.code = 409; throw e; }
  guarda({ ...m, anterior: hacia === 'adelante' ? h : m.anterior, siguiente: hacia === 'adelante' ? '' : h, bueno: sha, intentando: '' });
  return { ok: true, reinicia: true };
}

if (require.main === module) corre();
module.exports = { corre, estado, cambia, marcaPath, head, limpio: async () => !(await sucio()), puerto };
