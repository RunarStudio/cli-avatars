// Arranca el servidor y, si la versión nueva no llega a contestar, vuelve a la anterior. No toca las notas.
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');

const dir = __dirname;
const marcaPath = () => path.join(os.homedir(), '.tablero-3d', 'arranque-' + crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10) + '.json');
const lee = () => { try { return JSON.parse(fs.readFileSync(marcaPath(), 'utf8')); } catch { return {}; } };
const guarda = m => { fs.mkdirSync(path.dirname(marcaPath()), { recursive: true }); fs.writeFileSync(marcaPath(), JSON.stringify(m)); };
const git = args => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const head = () => { try { return git(['rev-parse', 'HEAD']); } catch { return ''; } };
const limpio = () => { try { return git(['status', '--porcelain']) === ''; } catch { return false; } };

function puerto() {
  const i = process.argv.indexOf('--port');
  if (i >= 0 && process.argv[i + 1]) return +process.argv[i + 1];
  if (process.env.TABLERO_PORT) return +process.env.TABLERO_PORT;
  try {
    const cfg = path.resolve(process.argv.includes('--config') ? process.argv[process.argv.indexOf('--config') + 1] : process.env.TABLERO_CONFIG || path.join(dir, 'config.json'));
    const j = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    if (j.port) return +j.port;
  } catch {}
  return 8770;
}

function sano(port, ms = 20000) {
  const t0 = Date.now();
  return new Promise(ok => {
    const mira = () => {
      const q = http.get({ host: '127.0.0.1', port, path: '/api/state', timeout: 800 }, r => {
        r.resume();
        if (r.statusCode === 200) return ok(true);
        Date.now() - t0 > ms ? ok(false) : setTimeout(mira, 250);
      });
      q.on('error', () => Date.now() - t0 > ms ? ok(false) : setTimeout(mira, 250));
      q.on('timeout', () => { q.destroy(); Date.now() - t0 > ms ? ok(false) : setTimeout(mira, 250); });
    };
    mira();
  });
}

function vuelve(sha) {
  if (!sha || !limpio()) return false;
  try { git(['reset', '--hard', sha]); return head() === sha; } catch { return false; }
}

function lanza() {
  return spawn(process.execPath, [...process.execArgv, path.join(dir, 'server.js'), ...process.argv.slice(2)], {
    cwd: dir, stdio: 'inherit', env: { ...process.env, TABLERO_DENTRO: '1' }, windowsHide: true,
  });
}

async function corre() {
  let m = lee(), h = head(), ya = false;
  if (h && m.intentando && m.intentando === h && m.bueno && m.bueno !== h && limpio()) {
    if (vuelve(m.bueno)) { m.malo = h; m.intentando = ''; guarda(m); h = head(); ya = true; console.error('La versión nueva no llegó a arrancar. He vuelto a la anterior.'); }
  } else if (h && m.malo && h === m.malo && m.bueno && m.bueno !== h && limpio()) {
    if (vuelve(m.bueno)) { h = head(); ya = true; }
  }
  const anterior = m.bueno && m.bueno !== h ? m.bueno : m.anterior || '';
  m = { ...lee(), intentando: h, anterior: anterior || m.anterior || '', bueno: m.bueno || '' };
  guarda(m);

  const vigila = async hijo => {
    const port = puerto();
    const fin = new Promise(ok => hijo.on('exit', c => ok({ c })));
    const bien = sano(port).then(si => ({ si }));
    const r = await Promise.race([fin, bien]);
    if (r.si) {
      const ahora = head(), prev = lee();
      guarda({ ...prev, bueno: ahora, intentando: '', anterior: prev.bueno && prev.bueno !== ahora ? prev.bueno : (prev.anterior || ''), siguiente: prev.siguiente && prev.siguiente !== ahora ? prev.siguiente : '' });
      const c = await fin;
      return c.c;
    }
    try { hijo.kill(); } catch {}
    await fin;
    return r.c ?? 1;
  };

  let hijo = lanza();
  const corta = () => { try { hijo.kill(); } catch {} };
  process.on('SIGTERM', corta); process.on('SIGINT', corta);
  let codigo = 1, vueltas = 0;
  for (;;) {
    codigo = await vigila(hijo);
    if (codigo !== 75) break;
    if (++vueltas > 8) { codigo = 1; break; } // un reinicio pedido, no un bucle
    hijo = lanza();
  }
  const ahora = head(), bueno = lee().bueno;
  if (codigo !== 0 && !ya && bueno && bueno !== ahora && limpio()) {
    if (vuelve(bueno)) {
      console.error('La versión nueva no ha arrancado bien. He vuelto a la anterior.');
      guarda({ ...lee(), malo: ahora, intentando: '', bueno, anterior: bueno, siguiente: ahora });
      hijo = lanza();
      codigo = await vigila(hijo);
    }
  }
  process.exit(codigo ?? 1);
}

function estado() {
  const m = lee(), h = head();
  return { head: h, bueno: m.bueno || '', anterior: m.anterior || '', siguiente: m.siguiente || '', limpio: limpio(), puedeVolver: !!(m.anterior && m.anterior !== h && limpio()), puedeAdelante: !!(m.siguiente && m.siguiente !== h && limpio()) };
}

function cambia(hacia) {
  if (!limpio()) { const e = new Error('Hay cambios sin guardar en Git. No he tocado nada.'); e.code = 409; throw e; }
  const m = lee(), h = head(), sha = hacia === 'adelante' ? m.siguiente : m.anterior;
  if (!sha || sha === h) { const e = new Error(hacia === 'adelante' ? 'No hay una versión más nueva a la que volver.' : 'No hay una versión anterior guardada.'); e.code = 409; throw e; }
  if (!vuelve(sha)) { const e = new Error('Git no ha podido cambiar de versión. No he tocado las notas.'); e.code = 409; throw e; }
  guarda({ ...m, anterior: hacia === 'adelante' ? h : m.anterior, siguiente: hacia === 'adelante' ? '' : h, bueno: sha, intentando: '' });
  return { ok: true, reinicia: true };
}

if (require.main === module) corre();
module.exports = { corre, estado, cambia, marcaPath, head, limpio };
