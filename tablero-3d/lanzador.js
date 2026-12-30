// Lógica del lanzador de Windows: puerto y carpeta de config.json, si el tablero ya escucha, reintentos y textos.
// Tablero3D.exe la usa; `node --test` la cubre. No abre ventanas ni toca el registro.
const fs = require('fs'), path = require('path'), http = require('http'), net = require('net');

const REINTENTOS = 5, VENTANA_MS = 120000, ESTABLE_MS = 60000, LOG_TOPE = 200000, LOG = 'tablero-lanzador.log';
const esperaMs = n => Math.min(16000, 1000 * Math.pow(2, Math.max(0, n - 1)));

function flag(argv, name) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return undefined;
  const v = argv[i + 1];
  return v && !String(v).startsWith('--') ? v : undefined;
}

function leeJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function resolveFrom(base, p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.resolve(base, p);
}

// Misma prioridad que config.js: flags, entorno, config.json, valores por defecto. tasksDir puede estar fuera de la carpeta del código.
function ajustes({ dir = __dirname, env = process.env, argv = [] } = {}) {
  const configPath = path.resolve(flag(argv, 'config') || env.TABLERO_CONFIG || path.join(dir, 'config.json'));
  const file = fs.existsSync(configPath) ? (leeJson(configPath) || {}) : {};
  const tasksRaw = flag(argv, 'tasks') || env.TABLERO_TASKS_DIR || file.tasksDir || './tasks';
  const port = +(flag(argv, 'port') || env.TABLERO_PORT || file.port || 8770);
  const n = Number.isFinite(port) && port > 0 ? port : 8770;
  return {
    dir, configPath, tasksDir: resolveFrom(dir, tasksRaw),
    port: n, url: 'http://127.0.0.1:' + n + '/',
  };
}

function puertoOido(port, host = '127.0.0.1', ms = 400) {
  return new Promise(ok => {
    const s = net.connect({ port, host });
    const fin = v => { s.removeAllListeners(); s.destroy(); ok(v); };
    s.setTimeout(ms, () => fin(false));
    s.once('connect', () => fin(true));
    s.once('error', () => fin(false));
  });
}

function pide(port, ruta, ms = 800) {
  return new Promise(ok => {
    const req = http.get({ host: '127.0.0.1', port, path: ruta, headers: { host: '127.0.0.1:' + port }, timeout: ms }, r => {
      const trozos = [];
      r.on('data', c => { if (Buffer.concat(trozos).length < 8000) trozos.push(c); });
      r.on('end', () => ok({ c: r.statusCode, t: r.headers['content-type'] || '', b: Buffer.concat(trozos).toString('utf8') }));
    });
    req.on('error', () => ok(null));
    req.on('timeout', () => { req.destroy(); ok(null); });
  });
}

// libre: nadie escucha. tablero: es este tablero. ocupado: hay algo, pero no es el tablero.
async function sonda(port) {
  if (!await puertoOido(port)) return { estado: 'libre', port };
  const st = await pide(port, '/api/state');
  if (st && st.c === 200 && /json/.test(st.t)) {
    try { const j = JSON.parse(st.b); if (j && Array.isArray(j.tasks)) return { estado: 'tablero', port }; } catch { /* no es el tablero */ }
  }
  const pag = await pide(port, '/');
  if (pag && pag.c === 200 && /Tablero 3D/.test(pag.b)) return { estado: 'tablero', port };
  return { estado: 'ocupado', port };
}

function decision({ estado, silencioso = false, segunda = false }) {
  if (estado === 'ocupado') return { accion: 'fallo', abrir: false, propio: false };
  if (estado === 'tablero') return { accion: 'unir', abrir: !silencioso, propio: false };
  if (segunda) return { accion: 'unir', abrir: !silencioso, propio: false };
  return { accion: 'arrancar', abrir: !silencioso, propio: true };
}

function abreAlArrancar({ silencioso }) { return !silencioso; }

function comandoInicio(exe) {
  const p = String(exe || '').replace(/"/g, '');
  return '"' + p + '" --silencioso';
}

function siguienteReintento({ caidas, ahora, primera, estableDesde }) {
  if (estableDesde && ahora - estableDesde >= ESTABLE_MS) caidas = [];
  caidas = (caidas || []).filter(t => ahora - t < VENTANA_MS);
  if (caidas.length >= REINTENTOS) return { reintentar: false, espera: 0, caidas };
  const n = caidas.length + 1;
  return { reintentar: true, espera: esperaMs(n), caidas: caidas.concat(ahora), intento: n, primera: primera || ahora };
}

// El proceso sigue vivo pero no contesta. Tres fallos seguidos: hay que reiniciarlo.
// Un arranque lento, o el rato justo después de despertar, no cuenta: el servidor sano aún puede tardar.
const ARRANQUE_MS = 90000, SALTO_MS = 15000, GRACIA_MS = 30000;
function colgado({ propio, vivo, responde, fallos = 0, visto = false, desdeArranque = ARRANQUE_MS, salto = false, gracia = false }) {
  if (!propio || !vivo) return { fallos: 0, reinicia: false, visto: false };
  if (responde) return { fallos: 0, reinicia: false, visto: true };
  if ((!visto && desdeArranque < ARRANQUE_MS) || salto || gracia) return { fallos: 0, reinicia: false, visto };
  fallos += 1;
  return { fallos, reinicia: fallos >= 3, visto };
}

function recortaLog(texto, tope = LOG_TOPE) {
  const s = String(texto || '');
  return s.length <= tope ? s : s.slice(s.length - tope);
}

function carpetaTablero(desde) {
  const d = path.resolve(desde || __dirname);
  if (fs.existsSync(path.join(d, 'server.js'))) return d;
  const padre = path.dirname(d);
  if (fs.existsSync(path.join(padre, 'server.js'))) return padre;
  return d;
}

async function cli(argv) {
  const dir = carpetaTablero(__dirname);
  const a = ajustes({ dir, argv });
  const cmd = argv[0];
  if (cmd === 'ajustes') return process.stdout.write(JSON.stringify(a) + '\n');
  if (cmd === 'sonda') return process.stdout.write(JSON.stringify({ ...(await sonda(a.port)), url: a.url, tasksDir: a.tasksDir }) + '\n');
  process.stderr.write('Uso: node lanzador.js ajustes|sonda [--port N] [--config archivo] [--tasks carpeta]\n');
  process.exit(2);
}

module.exports = {
  REINTENTOS, VENTANA_MS, ESTABLE_MS, LOG, LOG_TOPE, ARRANQUE_MS, SALTO_MS, GRACIA_MS, esperaMs,
  ajustes, sonda, decision, abreAlArrancar, comandoInicio, siguienteReintento, colgado, recortaLog, carpetaTablero, puertoOido,
};
if (require.main === module) cli(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
