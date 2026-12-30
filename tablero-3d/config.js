// Optional local settings. CLI flags override env vars, which override config.json.
const fs = require('fs'), path = require('path');
const DIR = __dirname;

function argv(name) {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  return v && !String(v).startsWith('--') ? v : undefined;
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function resolveFrom(base, p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.resolve(base, p);
}

function load() {
  const configPath = path.resolve(argv('config') || process.env.TABLERO_CONFIG || path.join(DIR, 'config.json'));
  const file = fs.existsSync(configPath) ? (readJson(configPath) || {}) : {};
  const tasksCli = argv('tasks'), tasksEnv = process.env.TABLERO_TASKS_DIR;
  const tasksRaw = tasksCli || tasksEnv || file.tasksDir || './tasks';
  const tasksDir = resolveFrom(DIR, tasksRaw);
  // Una carpeta de config.json es un montaje real. Solo es prueba si se pisa ahora (flag o entorno) o se marca a propósito
  const prueba = !!(tasksCli || tasksEnv || file.prueba === true || file.test === true);
  const port = +(argv('port') || process.env.TABLERO_PORT || file.port || 8770);
  const owner = String(file.owner || 'Me').replace(/[\r\n]+/g, ' ').trim().slice(0, 40) || 'Me';
  const vaultName = String(file.vaultName || '').trim();
  const chatRegisterPath = file.chatRegisterPath ? resolveFrom(DIR, String(file.chatRegisterPath)) : '';
  const defaultArea = String(file.defaultArea || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
  const coordinator = String(file.coordinator || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const origin = argv('origin') || process.env.TABLERO_ORIGIN || file.origin || '';
  const claudeBin = String(process.env.CLAUDE_BIN || file.claudeBin || '').trim();
  const respaldoDir = file.respaldoDir ? resolveFrom(DIR, String(file.respaldoDir)) : '';
  const copiaOtra = file.copiaOtra ? resolveFrom(DIR, String(file.copiaOtra)) : '';
  const copiaOtraTope = Number.isFinite(+file.copiaOtraTope) && +file.copiaOtraTope > 0 ? Math.min(60, +file.copiaOtraTope) : 14;
  const copiaGitRepo = String(file.copiaGitRepo || '').trim();
  const copiaGitRama = String(file.copiaGitRama || '').trim();
  const claudeFolder = resolveFrom(DIR, String(file.claudeFolder || '').trim());
  const soloLectura = process.argv.includes('--solo-lectura') || file.soloLectura === true;
  const goblinBots = (Array.isArray(file.goblinBots) ? file.goblinBots : []).map(s => String(s).trim()).filter(Boolean);
  const trackers = Array.isArray(file.trackers) ? file.trackers.filter(t => t && Array.isArray(t.prefixes) && t.urlTemplate) : [];
  const prs = file.prs && typeof file.prs === 'object' ? {
    urlTemplate: String(file.prs.urlTemplate || '').trim(),
    prsFile: file.prs.prsFile ? resolveFrom(DIR, String(file.prs.prsFile)) : '',
  } : { urlTemplate: '', prsFile: '' };
  // Consumo por tarjeta: el registro va fuera del repositorio
  const home = require('os').homedir();
  const consumoRaw = process.env.TABLERO_CONSUMO_FILE || file.consumoFile;
  const consumoFile = consumoRaw ? resolveFrom(DIR, String(consumoRaw)) : path.join(home, '.claude', 'consumo-tarjetas.json');
  const projectsDir = path.join(home, '.claude', 'projects');
  return {
    consumoFile, projectsDir, dir: DIR, configPath, tasksDir, defaultTasksDir: path.resolve(DIR, './tasks'), prueba,
    port: Number.isFinite(port) && port > 0 ? port : 8770,
    owner, vaultName, chatRegisterPath, respaldoDir, copiaOtra, copiaOtraTope, copiaGitRepo, copiaGitRama, soloLectura, defaultArea, coordinator, origin, claudeBin, claudeFolder, goblinBots, trackers, prs,
  };
}

const cfg = load();
module.exports = cfg;
