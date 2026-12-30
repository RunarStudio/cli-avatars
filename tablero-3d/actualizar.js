// Busca y trae lo último de la rama de esta copia (solo avance rápido) y vuelve a arrancar el servidor si su código cambió.
const { execFile, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const REINICIO = 75, hijo = !!process.env.TABLERO_HIJO && !!process.send, dentro = process.env.TABLERO_DENTRO === '1';
if (hijo || dentro) process.on('disconnect', () => process.exit(0));

// Git nunca pregunta contraseñas: o ya tiene la sesión, o falla
const ENV = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS_REQUIRE: 'never' };
const git = (args, timeout = 0, env = ENV) => new Promise(ok => execFile('git', ['-c', 'core.quotePath=false', ...args], { cwd: __dirname, env, timeout, windowsHide: true },
  (e, out, err) => ok({ bien: !e, falta: e?.code === 'ENOENT', tarde: !!e?.killed, out: out.trim(), err })));

class Aviso extends Error { constructor(m) { super(m); this.code = 409; } }
const no = (m, r) => { if (r?.err) console.error(r.err.trim()); throw new Aviso(m); };

function porQueNoBaja(r, rama) {
  if (r.tarde) return 'GitHub tarda demasiado en responder. Prueba otra vez en un rato.';
  if (/couldn't find remote ref/i.test(r.err)) return `La rama «${rama}» ya no existe en el repositorio.`;
  if (/could not resolve|failed to connect|couldn't connect|connection (timed out|refused|reset)|network is unreachable|operation timed out/i.test(r.err)) return 'No hay conexión con el repositorio. Revisa internet y prueba otra vez.';
  if (/authentication|could not read (username|password)|terminal prompts disabled|permission denied|repository not found|host key|error: 40[13]/i.test(r.err)) return 'Git no tiene la sesión iniciada para este repositorio. Haz un «git pull» una vez en una terminal, inicia sesión y vuelve aquí.';
  return 'Git no pudo descargar la rama. El detalle está en la ventana del tablero.';
}

// Descarga y cuenta lo que falta, sin aplicar nada
async function mirar() {
  const mia = await git(['ls-files', '--error-unmatch', 'server.js']);
  if (mia.falta) no('No encuentro Git en este PC. Instálalo y vuelve a abrir el tablero.');
  if (/dubious ownership/.test(mia.err)) no('Git no se fía de esta carpeta porque es de otro usuario del PC. El detalle está en la ventana del tablero.', mia);
  if (!mia.bien) no('Esta carpeta no es una copia de Git (¿la bajaste como zip?). Clona el repositorio para poder actualizar desde aquí.');
  const rama = (await git(['symbolic-ref', '--short', '-q', 'HEAD'])).out;
  if (!rama) no('Esta copia no está en ninguna rama, así que no sé qué traer.');
  const remoto = (await git(['config', `branch.${rama}.remote`])).out, ref = (await git(['config', `branch.${rama}.merge`])).out;
  if (!remoto || !ref) no(`Tu rama «${rama}» no está enlazada con ninguna del repositorio, así que no sé qué traer.`);

  const ssh = process.env.GIT_SSH_COMMAND || process.env.GIT_SSH || (await git(['config', 'core.sshCommand'])).out;
  const baja = await git(['fetch', '--quiet', '--no-recurse-submodules', remoto, ref], 60e3, ssh ? ENV : { ...ENV, GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' });
  if (!baja.bien) no(porQueNoBaja(baja, rama), baja);
  const nuevo = (await git(['rev-parse', '--verify', 'FETCH_HEAD'])).out;
  const cuenta = await git(['rev-list', '--left-right', '--count', `HEAD...${nuevo}`]);
  if (!cuenta.bien) no('Git no pudo comparar tu copia con la rama. El detalle está en la ventana del tablero.', cuenta);
  const [mios, cambios] = cuenta.out.split(/\s+/).map(Number);
  if (cambios && mios) no(`Tu copia y la rama «${rama}» han seguido caminos distintos: hay ${cambios} por traer y ${mios} solo en tu PC. No he tocado nada; hay que unirlos a mano.`);
  return { rama, cambios, nuevo };
}
async function traer() {
  const { rama, cambios, nuevo } = await mirar();
  if (!cambios) return { rama, cambios };
  const une = await git(['-c', 'merge.autoStash=false', 'merge', '--ff-only', '--no-overwrite-ignore', '--quiet', nuevo]);
  if (une.bien) return { rama, cambios };
  if (/would be (overwritten|removed|lost)|not uptodate/i.test(une.err)) {
    const f = [...une.err.matchAll(/^\t(.+)$/gm)].map(m => m[1]);
    no(`Tienes cambios tuyos sin guardar en Git que chocan con lo nuevo${f.length ? ': ' + f.slice(0, 3).join(', ') + (f.length > 3 ? ` y ${f.length - 3} más` : '') : ''}. No he tocado nada. Guárdalos o quítalos y vuelve a pulsar.`, une);
  }
  no('Git no pudo aplicar lo nuevo. El detalle está en la ventana del tablero.', une);
}

/* ---------- reinicio ---------- */
let srv, codigo, vivas = 0, cerrando = false, relevado = false, trabajando = false;
const leer = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
// Recuerda el código con el que arrancó este servidor y cuántas peticiones tiene a medias
function vigilar(s) {
  srv = s; codigo = Object.keys(require.cache).filter(f => path.dirname(f) === __dirname).map(f => [f, leer(f)]);
  s.prependListener('request', (q, r) => { vivas++; r.on('finish', () => { vivas--; if (cerrando && !vivas) relevo(); }); r.on('close', () => { if (!r.writableFinished) { vivas--; if (cerrando && !vivas) relevo(); } }); });
  return s;
}
// El primer proceso se queda en su consola y lanza al nuevo con los mismos flags; los siguientes le piden otro relevo al salir
function relevo() {
  if (relevado) return;
  relevado = true;
  // Bajo el vigilante, este proceso sale y él vuelve a lanzar y a comprobar. Así un arranque malo no se queda en bucle aquí.
  if (hijo || dentro) process.exit(REINICIO);
  srv.closeAllConnections?.();
  const lanzar = () => spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, TABLERO_HIJO: '1', TABLERO_DENTRO: '1' } })
    .on('exit', c => c === REINICIO ? lanzar() : process.exit(c ?? 1));
  lanzar();
}
function pideReinicio() {
  if (!srv || cerrando) return;
  cerrando = true;
  try { srv.close(); } catch {}
  // Espera a que la respuesta salga. El tope largo es solo por si nadie cierra la petición.
  setTimeout(() => { if (cerrando) relevo(); }, 8000);
}

const viejo = () => codigo.some(([f, t]) => leer(f) !== t);
async function deUnoEnUno(fn) {
  if (trabajando) throw new Aviso('Git ya está trabajando. Espera a que termine.');
  trabajando = true;
  try { return await fn(); } finally { trabajando = false; }
}
const buscar = () => deUnoEnUno(async () => { const { rama, cambios } = await mirar(); return { rama, cambios, reinicia: viejo() }; });
const actualizar = () => deUnoEnUno(async () => {
  const r = await traer(), reinicia = viejo();
  if (reinicia) pideReinicio(); // deja de escuchar ya: quien responda después es el nuevo
  return { ...r, reinicia };
});
module.exports = { buscar, actualizar, vigilar, viejo, pideReinicio };
