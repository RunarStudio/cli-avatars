// Estado de la conexión con cada IA: qué ve el tablero, qué falla y cómo se arregla. Solo lectura.
const fs = require('fs'), path = require('path'), cfg = require('./config.js'), { GROK, CURSOR, b32 } = require('./otras-ias.js'), { claudeBin, onPath } = require('./mensajes.js');
const HORA = 36e5, DIA = 24 * HORA, CALMA = 8e3;
const barras = p => p.replace(/\\/g, '/');

const lee = d => { try { return { l: fs.readdirSync(d) }; } catch (e) { return e.code === 'ENOENT' ? { falta: true } : { error: e.code || e.message }; } };
const ilegible = (que, e) => ({ estado: 'ilegible', linea: `No puedo leer ${que} (${e}). Puede ser un permiso de la carpeta.` });
const formato = que => ({ estado: 'formato', linea: `${que}, pero no los entiendo: una actualización de la app habrá cambiado su formato.` });
const sinApp = linea => ({ estado: 'sin-app', linea }), sinSesion = linea => ({ estado: 'sin-sesion', linea }), quieta = linea => ({ estado: 'quieta', linea });
const hayClaude = () => { const b = claudeBin(); return /[\\/]/.test(b) ? fs.existsSync(b) : onPath(b); };

// Hay archivos de chats que el lector no sacó: '' si no hay, 'raro' si se leen y no se entienden, o el código del error
function juzga(d, n) {
  let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return e.code; }
  for (const e of l) {
    const p = path.join(d, e.name), r = e.isDirectory() ? n && juzga(p, n - 1) : /\.json$/.test(e.name) && (() => { try { fs.readFileSync(p); return 'raro'; } catch (x) { return x.code; } })();
    if (r) return r;
  }
  return '';
}

// Cada una recibe lo que su lector ya sacó; solo si vino vacío mira por qué
function claude(chats, { SESS, PROJ }) {
  const h = lee(PROJ);
  if (chats.length) {
    if (h.l) return null;
    return { estado: 'sin-historial', linea: `Veo sus chats, pero no ${h.falta ? 'encuentro' : 'puedo leer'} su historial: no sé cuándo trabaja ni cuánto contexto lleva.` };
  }
  const s = lee(SESS);
  if (s.error) return ilegible('los chats de Claude', s.error);
  if (s.falta) {
    if (h.l || hayClaude()) return { estado: 'solo-terminal', linea: 'Claude Code está en este PC, pero no veo chats de la app de escritorio, que son los que lee el tablero.' };
    return lee(path.join(SESS, '..')).falta ? sinApp('No encuentro Claude en este PC. Instala la app de escritorio, inicia sesión y abre un chat de Code.')
      : sinSesion('La app de Claude está, pero aún sin chats de Code. Ábrela, inicia sesión y empieza uno.');
  }
  const r = juzga(SESS, 3);
  return r === 'raro' ? formato('Hay chats de Claude guardados') : r ? ilegible('los chats de Claude', r) : quieta('Conectada. Todavía no tiene chats de Code.');
}
function grok(bots) {
  if (bots.length) return null;
  const d = lee(GROK);
  if (d.error) return ilegible('los bots de Grok Bot', d.error);
  if (d.falta) return lee(path.join(GROK, '..')).falta ? sinApp('No encuentro Grok Bot en este PC. Instálalo e inicia sesión.') : sinSesion('Grok Bot está, pero aún no ha guardado sus bots. Ábrelo e inicia sesión.');
  const f = d.l.filter(f => b32(f.replace(/\.blob$/, '')).endsWith('roster.last-roster')).map(f => path.join(GROK, f));
  if (!f.length) return sinSesion('Grok Bot no ha guardado su lista de bots. Ábrelo e inicia sesión; si ya la tenías, habrá cambiado de formato.');
  let txt; try { txt = f.map(x => [fs.statSync(x).mtimeMs, x]).sort((a, b) => b[0] - a[0]).map(x => fs.readFileSync(x[1], 'utf8'))[0]; } catch (e) { return ilegible('los bots de Grok Bot', e.code); }
  try { const r = JSON.parse(txt).value.rows; if (!r.length || r.some(x => x.id && x.name)) return quieta('Conectada. Todavía no tiene bots.'); } catch {}
  return formato('Grok Bot tiene bots guardados');
}
function cursor(chats) {
  if (chats.length) return null;
  const d = lee(CURSOR);
  if (d.error) return ilegible('los chats de Cursor', d.error);
  if (d.falta) return lee(path.join(CURSOR, '..')).falta ? sinApp('No encuentro Cursor en este PC. Instálalo, inicia sesión y abre un proyecto.') : sinSesion('Cursor está, pero aún sin proyectos. Ábrelo, inicia sesión y abre uno.');
  let raros = 0;
  for (const p of d.l) {
    const t = path.join(CURSOR, p, 'agent-transcripts'), r = lee(t);
    if (r.error && r.error !== 'ENOTDIR') return ilegible('los chats de Cursor', r.error);
    for (const id of r.l || []) { if (fs.existsSync(path.join(t, id, id + '.jsonl'))) return quieta('Conectada. Sin chats de agente en los últimos 60 días.'); raros++; }
  }
  return raros ? formato('Cursor tiene chats guardados') : quieta('Conectada. Todavía no veo chats de agente.');
}

// Texto para pegar en esa IA: firma con tarea.js aunque el tablero no pueda leer su app
function encargo(ia, dueño) {
  const propia = cfg.configPath !== path.join(cfg.dir, 'config.json') && fs.existsSync(cfg.configPath);
  const cmd = resto => `node "${barras(path.join(__dirname, 'tarea.js'))}" ${resto} --tasks "${barras(path.resolve(cfg.tasksDir))}"${propia ? ` --config "${barras(cfg.configPath)}"` : ''}`, bot = ia === 'Grok' ? ' --bot "<tu nombre exacto>"' : '';
  return `Quiero ver en mi tablero de tareas en qué trabajas. Firma ahí cada tarea con estos comandos, en este PC:
- Ver las tareas: ${cmd('lista ' + ia)}
- Al empezar una: ${cmd(`empezar ${ia} "<título>"${bot}`)}
- Si no está en la lista: ${cmd(`nueva ${ia} "<título>"${bot} --next "<siguiente paso>"`)}
- Si necesitas que decida algo: ${cmd(`preguntar ${ia} "<título>" "<pregunta>"${bot} --recomendada "<respuesta>" --otras "<otra> | <otra>"`)}
- Al terminar o parar: ${cmd(`soltar ${ia} "<título>" --status waiting --toca "${dueño}" --next "<siguiente paso>"`)}
Si una tarea dura más de 4 horas, repite «empezar» para renovar la firma. No edites las notas a mano para firmar.
Guarda esto en tus instrucciones fijas${{ Claude: ' (CLAUDE.md)', Cursor: ' (reglas de Cursor)' }[ia] || ''} para hacerlo también en los próximos chats.
Ahora ejecuta el primer comando y dime si ha funcionado. Si no puedes ejecutar comandos en este PC, dímelo.`;
}

const firmas = {}, previo = {};
const cuando = t => { const d = new Date(t), n = x => String(x).padStart(2, '0'); return `${n(d.getDate())}/${n(d.getMonth() + 1)} a las ${n(d.getHours())}:${n(d.getMinutes())}`; };
// Una app que está escribiendo su archivo falla un instante: un fallo nuevo no cuenta hasta que dura CALMA
function estable(ia, r, now) {
  const p = previo[ia] ??= { r };
  if (r.conectada || !p.r.conectada) { p.r = r; p.desde = 0; } else if (now - (p.desde ||= now) >= CALMA) p.r = r;
  return p.r;
}
// chats: lo que devolvió cada lector. firmadas: [{ ia, t, title }] de las notas. Devuelve por IA { estado, conectada, linea, ultima, prompt? }
function conexiones(chats, firmadas, carpetas, dueño, now = Date.now()) {
  const mira = { Claude: () => claude(chats.Claude, carpetas), Grok: () => grok(chats.Grok), Cursor: () => cursor(chats.Cursor) };
  for (const f of firmadas) if (f.t <= now + HORA && !(firmas[f.ia]?.t >= f.t)) firmas[f.ia] = f;
  return Object.fromEntries(Object.keys(mira).map(ia => {
    const ultima = Math.max(0, ...chats[ia].map(c => +c.last || 0)), firma = firmas[ia] && now - firmas[ia].t < DIA ? firmas[ia] : null;
    let r = mira[ia]() || (now - ultima < DIA ? { estado: 'bien', linea: `Conectada. Última actividad: ${cuando(ultima)}.` } : quieta(`Conectada, en calma${ultima ? ` desde el ${cuando(ultima)}` : ''}.`));
    if (firma && !['bien', 'quieta'].includes(r.estado)) r = { estado: 'firma', linea: `Firma sus tareas aquí: «${firma.title}», el ${cuando(firma.t)}. Sus chats no los puedo leer.` };
    r = { ...r, conectada: ['bien', 'quieta', 'firma'].includes(r.estado), ultima: Math.max(ultima, firma?.t || 0) };
    if (['ilegible', 'formato', 'sin-historial', 'solo-terminal'].includes(r.estado)) r.prompt = encargo(ia, dueño);
    if (ia === 'Claude' && r.conectada && !hayClaude()) r.nota = 'Para enviarle mensajes desde el tablero falta el comando «claude» de Claude Code.';
    return [ia, estable(ia, r, now)];
  }));
}
module.exports = { conexiones };
