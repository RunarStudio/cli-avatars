// Sube las notas a una rama aparte de un repositorio privado. Apagada si config.json no trae repo y rama. No se pone desde el tablero.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process'), { notas, adjuntos } = require('./zip.js');

const TOPE = 50 * 1024 * 1024, MARCA = 'TABLERO-COPIA', TIEMPO = 30000;
const ENV = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS_REQUIRE: 'never' };
const limpia = s => String(s || '').replace(/https?:\/\/[^/\s]+@/gi, 'https://').replace(/gh[pousr]_[A-Za-z0-9_]+/g, '…').replace(/github_pat_[A-Za-z0-9_]+/g, '…').slice(0, 240);

function leeRepo(url) {
  const s = String(url || '').trim();
  if (!s || s.startsWith('-') || /[\s\0\\]/.test(s)) return null;
  if (s.includes('://') && !/^https:\/\/github\.com\//.test(s) && !/^ssh:\/\/git@github\.com\//.test(s)) return null;
  if (/https:\/\/[^/]*@/.test(s)) return null;
  let m = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(s)
    || /^git@github\.com:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(s)
    || /^ssh:\/\/git@github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(s);
  if (!m) return null;
  const owner = m[1], repo = m[2].replace(/\.git$/i, '');
  if (!owner || !repo || owner === '.' || repo === '.') return null;
  return { owner, repo, clave: owner.toLowerCase() + '/' + repo.toLowerCase(), url: s.includes('git@') || s.startsWith('ssh:') ? `git@github.com:${owner}/${repo}.git` : `https://github.com/${owner}/${repo}.git` };
}
function ramaOk(r) {
  const s = String(r || '').trim();
  return !!s && !s.startsWith('-') && !s.startsWith('/') && !s.endsWith('/') && !s.includes('..') && !/[\s\0\\:~^?*\[]/.test(s) && s !== 'HEAD' && !/^(main|master)$/i.test(s);
}
function claveDe(url) {
  const g = leeRepo(url); if (g) return g.clave;
  const m = /github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(String(url || '').trim());
  return m ? m[1].toLowerCase() + '/' + m[2].toLowerCase().replace(/\.git$/, '') : '';
}

function corre(bin, args, opt = {}) {
  return new Promise(ok => execFile(bin, args, { cwd: opt.cwd, env: opt.env || ENV, timeout: opt.timeout || TIEMPO, windowsHide: true, encoding: 'utf8' },
    (e, out, err) => ok({ bien: !e, falta: e?.code === 'ENOENT', tarde: !!e?.killed, out: String(out || '').trim(), err: String(err || '') })));
}
const git = (args, cwd, timeout) => corre('git', ['-c', 'core.quotePath=false', '-c', 'user.email=tablero@localhost', '-c', 'user.name=Tablero', ...args], { cwd, timeout });

async function remotosDe(dir) {
  const r = await git(['remote', '-v'], dir);
  if (!r.bien) return [];
  return r.out.split('\n').map(l => claveDe(l.split(/\s+/)[1] || '')).filter(Boolean);
}

async function confirmaPrivado(dest) {
  const gh = await corre('gh', ['api', `repos/${dest.owner}/${dest.repo}`, '--jq', '.private'], { timeout: 15000 });
  if (gh.bien && gh.out === 'true') return;
  if (gh.bien && gh.out === 'false') throw new Error('El repositorio de la copia no es privado. No he subido nada.');
  let anon;
  try {
    anon = await fetch(`https://api.github.com/repos/${dest.owner}/${dest.repo}`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'tablero-3d' }, signal: AbortSignal.timeout(15000) });
  } catch { throw new Error('No he podido confirmar que el repositorio sea privado. No he subido nada.'); }
  if (anon.status === 200) throw new Error('El repositorio de la copia no es privado. No he subido nada.');
  if (anon.status !== 404) throw new Error('No he podido confirmar que el repositorio sea privado. No he subido nada.');
  const auth = await git(['ls-remote', '--heads', dest.url], undefined, 30000);
  if (!auth.bien) throw new Error('No he podido confirmar que el repositorio sea privado. No he subido nada.');
}

function recoge(TASKS) {
  const n = notas(TASKS), a = adjuntos(TASKS, /\.md$/i);
  return [...n.l.map(x => ({ ruta: x.nombre, datos: x.datos })), ...a.l.map(x => ({ ruta: 'adjuntos/' + x.nombre, datos: x.datos }))];
}

module.exports = function copiaGit({ TASKS, guardado, repo = '', rama = '', appDir = __dirname, ahora = () => new Date(), confirma = confirmaPrivado, remoto = '', permiteLocal = false, tope = TOPE }) {
  let error = '', ultima = 0, visto = '', trabajando = false;
  const dia = t => { const d = t instanceof Date ? t : new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dest = permiteLocal ? null : leeRepo(repo);
  const url = permiteLocal ? remoto : dest?.url || '';
  const dir = () => guardado.dir && path.join(guardado.dir, 'copia-git');
  const activa = !!(repo || remoto) && !!rama;

  async function miraRemoto() {
    if (!permiteLocal) {
      if (!dest) throw new Error('«copiaGitRepo» tiene que ser un repositorio de GitHub, por https o ssh.');
      if (!ramaOk(rama)) throw new Error('«copiaGitRama» no vale, o es la rama principal.');
      if (dest.repo.toLowerCase() === 'cli-avatars') throw new Error('La copia no puede ir a un repositorio cli-avatars.');
      const propios = await remotosDe(appDir);
      if (propios.includes(dest.clave)) throw new Error('La copia no puede ir al mismo repositorio que el tablero.');
      await confirma(dest);
    } else if (!ramaOk(rama)) throw new Error('«copiaGitRama» no vale, o es la rama principal.');
  }

  async function aseguraClon() {
    const d = dir(); if (!d) throw new Error('No hay carpeta de datos para la copia.');
    if (!fs.existsSync(path.join(d, '.git'))) {
      if (fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(d), { recursive: true });
      const c = await git(['clone', '--no-checkout', url, d], path.dirname(d), 60000);
      if (!c.bien) throw new Error('No he podido preparar la copia: ' + limpia(c.err || 'git clone'));
    }
    const fetchUrl = await git(['remote', 'get-url', 'origin'], d);
    const pushUrl = await git(['remote', 'get-url', '--push', 'origin'], d);
    const esperado = permiteLocal ? path.resolve(remoto) : dest.clave;
    const visto = u => permiteLocal ? path.resolve(u) === esperado || u === remoto : claveDe(u) === esperado;
    if (!fetchUrl.bien || !pushUrl.bien || !visto(fetchUrl.out) || !visto(pushUrl.out)) throw new Error('La dirección de subida no es la del repositorio configurado. No he subido nada.');
    const rew = await git(['config', '--get-regexp', '^url\\..*\\.(insteadof|pushinsteadof)$'], d);
    if (rew.bien && rew.out) {
      for (const linea of rew.out.split('\n')) {
        const base = linea.split(/\s+/).slice(1).join(' ');
        if (base && (url.startsWith(base) || fetchUrl.out.startsWith(base) || pushUrl.out.startsWith(base))) throw new Error('Hay una reescritura de la dirección de subida. No he subido nada.');
      }
    }
  }

  async function ramaPorDefecto() {
    const d = dir();
    const s = await git(['ls-remote', '--symref', 'origin', 'HEAD'], d, 30000);
    const m = /ref:\s+refs\/heads\/(\S+)\s+HEAD/.exec(s.out);
    return m ? m[1] : '';
  }

  async function preparaRama() {
    const d = dir(), def = await ramaPorDefecto();
    if (def && def === rama) throw new Error('La copia no puede ir a la rama principal del repositorio.');
    await git(['fetch', '--quiet', 'origin'], d, 60000);
    const remota = await git(['rev-parse', '--verify', 'refs/remotes/origin/' + rama], d);
    if (remota.bien) {
      const marca = await git(['cat-file', '-e', 'refs/remotes/origin/' + rama + ':' + MARCA], d);
      if (!marca.bien) throw new Error('Esa rama ya existe y no la creó esta copia. No he subido nada.');
      const co = await git(['checkout', '-B', rama, 'refs/remotes/origin/' + rama], d);
      if (!co.bien) throw new Error('No he podido abrir la rama de la copia.');
    } else {
      const co = await git(['checkout', '--orphan', rama], d);
      if (!co.bien) throw new Error('No he podido crear la rama de la copia.');
      await git(['rm', '-rf', '--ignore-unmatch', '.'], d);
    }
  }

  function escribeArchivos() {
    const d = dir(), l = recoge(TASKS);
    for (const x of l) if (x.datos.length > tope) throw new Error('Hay un archivo demasiado grande para subirlo. No he subido nada.');
    const queda = new Set([MARCA, ...l.map(x => x.ruta)]);
    const anda = (base, rel = '') => {
      for (const n of fs.readdirSync(base)) {
        if (n === '.git') continue;
        const r = rel ? rel + '/' + n : n, f = path.join(base, n);
        if (fs.statSync(f).isDirectory()) { anda(f, r); try { fs.rmdirSync(f); } catch {} }
        else if (!queda.has(r)) fs.rmSync(f, { force: true });
      }
    };
    anda(d);
    fs.writeFileSync(path.join(d, MARCA), 'Copia de notas del tablero. No es la rama de trabajo.\n');
    for (const x of l) { const f = path.join(d, x.ruta); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, x.datos); }
    return l.length;
  }

  async function sube() {
    await miraRemoto();
    await aseguraClon();
    await preparaRama();
    escribeArchivos();
    const d = dir();
    await git(['add', '-A'], d);
    const st = await git(['status', '--porcelain'], d);
    if (!st.out) return;
    const c = await git(['commit', '-m', 'Copia de notas'], d);
    if (!c.bien) throw new Error('No he podido guardar la copia: ' + limpia(c.err));
    if (!permiteLocal) await confirma(dest);
    const p = await git(['push', 'origin', 'HEAD:refs/heads/' + rama], d, 60000);
    if (!p.bien) throw new Error('No he podido subir la copia: ' + limpia(p.err));
    ultima = +ahora();
  }

  async function haz() {
    if (!activa || trabajando) return;
    const hoy = dia(ahora());
    if (visto === hoy && !error) return;
    trabajando = true;
    try { await sube(); error = ''; visto = hoy; }
    catch (e) { error = limpia(e.message); }
    finally { trabajando = false; }
  }
  function estado() {
    if (!activa) return { activa: false };
    return { activa: true, ultima, error, rama, notasPrivadas: false, adjuntos: 'solo las notas .md de adjuntos, no las fotos' };
  }
  return { haz, estado, leeRepo, ramaOk };
};
module.exports.leeRepo = leeRepo;
module.exports.ramaOk = ramaOk;
module.exports.claveDe = claveDe;
