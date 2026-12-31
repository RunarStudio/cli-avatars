// Tablero 3D: local server with no dependencies. Listens only on 127.0.0.1.
if (require.main === module && process.env.TABLERO_DENTRO !== '1') { require('./arranca.js').corre(); return; }
if (require.main === module && process.env.TABLERO_DENTRO === '1') process.on('disconnect', () => process.exit(0));
// Reads: task notes, optional chat register, chat metadata and token usage.
// Writes: task notes. Sends: messages to open Claude chats (mensajes.js), only when the owner presses Send.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cfg = require('./config.js'), otras = require('./otras-ias.js'), { enviar } = require('./mensajes.js'), refs = require('./refs.js'), { buscar, actualizar, vigilar, viejo, pideReinicio } = require('./actualizar.js'), { conexiones } = require('./conexiones.js'), abiertas = require('./abiertas.js'), archivos = require('./archivos.js'), acceso = require('./acceso.js'), ligero = require('./ligero.js'), { carpetasSesiones } = require('./sesiones.js'), nombres = require('./nombres.js'), hechas = require('./hechas.js'), marcas = require('./marcas.js'), cabecera = require('./cabecera.js'), dependencias = require('./dependencias.js'), historial = require('./firmas.js'), lecturas = require('./lecturas.js'), permisos = require('./permisos.js'), frecuentes = require('./frecuentes.js'), guardados = require('./filtros-guardados.js'), entregas = require('./entregas.js'), permanentes = require('./permanentes.js'), organiza = require('./organiza.js'), { zip, notas: todas, adjuntos: conFotos } = require('./zip.js'), guardado = require('./guardado.js')(cfg), errores = require('./errores.js')(guardado);
const ROOT = cfg.dir;
const TASKS = cfg.tasksDir;
const VERSION = (() => { try { return fs.readFileSync(path.join(__dirname, 'VERSION'), 'utf8').trim(); } catch { return ''; } })();
const copiaOtra = require('./copia-otra.js')({ TASKS: cfg.tasksDir, destino: cfg.copiaOtra, guardado, tope: cfg.copiaOtraTope });
const pruebaCopia = require('./prueba-copia.js')({ guardado });
const copiaGit = require('./copia-git.js')({ TASKS: cfg.tasksDir, guardado, repo: cfg.copiaGitRepo, rama: cfg.copiaGitRama });
const versionesGit = require('./arranca.js');
let arreglos;
// Dónde se abre un chat nuevo de Claude: la de la configuración, si existe
const CLAUDE = cfg.claudeFolder && fs.statSync(cfg.claudeFolder, { throwIfNoEntry: false })?.isDirectory() ? cfg.claudeFolder : ROOT;
const PORT = cfg.port;
const REGISTER = cfg.chatRegisterPath;
const OWNER = cfg.owner;
const PROJ = path.join(os.homedir(), '.claude', 'projects');
const KEYS = ['status', 'toca', 'priority', 'next', 'due', 'chat', 'ia', 'ia_bot', 'ia_desde', 'puente', 'equipo', 'refs', 'pregunta', 'respuestas', 'pregunta_de', 'archivos', 'cerrada', 'archivada', 'etiquetas', 'fijada', 'espera', 'permanente', 'repite', 'weekdays', 'times_per_week', 'every_n_days', 'proxima', 'racha', 'veces', 'iteraciones', 'pospuesta', 'aparque', 'prueba', 'toca_desde', 'aparcada', 'area', 'criterio', ...organiza.CAMPOS];
const IAS = ['Claude', 'Cursor', 'Grok'], copias = require('./copias.js')({ TASKS, guardado });
const ALLOWED = { status: ['active', 'waiting', 'parked', 'done'], priority: ['high', 'medium', 'low'], ia: ['', ...IAS], puente: ['', 'Claude'], aparque: ['', 'luego', 'bloqueada', 'descartada'], prueba: ['', '1'] };
const tocaMarcas = require('./toca-marcas.js'), rastro = require('./rastro.js'), ident = require('./ident.js');

function ensureTasks() { try { fs.mkdirSync(TASKS, { recursive: true }); } catch {} }
ensureTasks();

const consumo = require('./consumo.js');

/* ---------- notas ---------- */
const FM = /^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?)(\r?\n---[ \t]*(?:\r?\n|$))/;
const unq = v => { v = v.trim(); if (v[0] === '"') { try { return JSON.parse(v); } catch { return v.slice(1, -1); } } return v[0] === "'" ? v.slice(1, -1).replace(/''/g, "'") : v; };
const enc = v => v === '' ? '' : /^[\p{L}\d][\p{L}\d _.\-]*$/u.test(v) ? ' ' + v : ' ' + JSON.stringify(v);
const ITEM = /^\s*-(?:\s+|$)/; // una línea de lista: solo se leen en «etiquetas» y «espera»
const rastroLog = require('./rastro-log.js')({ guardado, parse: (...a) => parse(...a), OWNER });
function parse(txt) {
  const m = FM.exec(txt); if (!m) return null;
  const o = {}, lista = l => l.map(unq).filter(Boolean).join(' | '); let ult, abre = '';
  const etis = s => { const { v, abierta } = marcas.parte(s); abre = abierta ? v : ''; return v[0] === '[' && !abierta ? lista(marcas.enLinea(v)) : unq(v); };
  for (const l of m[2].split(/\r?\n/)) {
    const k = /^([\w-]+):(.*)$/.exec(l), v = k?.[2].trim();
    if (k) o[ult = k[1]] = ult === 'etiquetas' ? etis(v) : ult === 'espera' ? dependencias.junta(dependencias.lee(v)) : organiza.CAMPOS.includes(ult) ? organiza.lee(ult, unq(v)) : unq(v);
    else if (ult === 'espera' && (ITEM.test(l) || /^\s+\S/.test(l))) o[ult] = dependencias.junta([...dependencias.lee(o[ult]), ...dependencias.lee(l.replace(ITEM, ''))]);
    else if (ult === 'etiquetas' && abre) o[ult] = etis(abre + ' ' + l);
    else if (ult === 'etiquetas' && ITEM.test(l)) o[ult] = lista([o[ult], marcas.parte(l.replace(ITEM, '')).v]);
  }
  return { o, body: txt.slice(m[0].length) };
}
function patch(txt, set) {
  const m = FM.exec(txt), nl = m[1].includes('\r\n') ? '\r\n' : '\n';
  const lines = m[2].split(/\r?\n/);
  for (const k in set) {
    const i = lines.findIndex(l => l.startsWith(k + ':')), lista = k === 'etiquetas' || k === 'espera', nota = lista && i >= 0 && marcas.parte(lines[i].slice(k.length + 1)).nota, line = k + ':' + (k === 'espera' && set[k] ? dependencias.escribe(set[k]) : enc(set[k])) + (nota ? ' ' + nota : '');
    if (lista && i >= 0) while (ITEM.test(lines[i + 1] ?? 'x')) lines.splice(i + 1, 1);
    const sig = i >= 0 ? lines.slice(i + 1).find(l => !/^\s*(?:#.*)?$/.test(l)) : lines.find(l => new RegExp(`^(?:"${k}"|'${k}'|${k})\\s*:`).test(l));
    if (sig && (i < 0 || /^(?:\s|-(?:\s|$))/.test(sig))) throw new Bad(422, `«${k}» ${i < 0 ? 'está escrito de otra forma' : 'ocupa varias líneas'} en la nota: cámbialo allí`);
    if (i >= 0) { if ((/^(chat|ia|ia_bot|ia_desde|puente|equipo|refs|pregunta|respuestas|pregunta_de|archivos|antes|cerrada|archivada|etiquetas|fijada|firmas|renovaciones|espera|entregas|permanente|repite|weekdays|times_per_week|every_n_days|proxima|racha|veces|iteraciones|pospuesta|aparque|prueba|toca_desde|aparcada|criterio)$/.test(k) || organiza.CAMPOS.includes(k)) && set[k] === '') lines.splice(i, 1); else lines[i] = line; }
    else if (set[k] !== '') lines.push(line);
  }
  return m[1] + lines.join(nl) + m[3] + txt.slice(m[0].length);
}
// Un ensayo, para «tarea.js ordenes»: lo que fn escribiría en las notas se queda aquí y se lee de aquí; al disco no llega nada
let ensayo = null;
const ensaya = fn => { ensayo = new Map(); try { return fn(); } finally { ensayo = null; } }, leeNota = f => ensayo?.get(f) ?? fs.readFileSync(path.join(TASKS, f), 'utf8');
// Para escribir en ella: con la cabecera rota, no
function abre(f) { const e = ensayo?.get(path.basename(f)); if (e !== undefined) return e; const b = fs.readFileSync(f), mal = cabecera.mira(b); if (mal) throw new Bad(422, cabecera.frase(mal)); return b.toString('utf8'); }
const conId = ident.crear({ parse, patch });
function save(file, txt, por) { txt = conId(txt); const t = file + '.tmp-tablero', n = path.basename(file); if (ensayo) return void ensayo.set(n, txt); let antes = ''; try { antes = fs.readFileSync(file, 'utf8'); } catch {} versiones.previa(n); fs.writeFileSync(t, txt); fs.renameSync(t, file); versiones.luego(n, txt, por); rastroLog.apunta(n, txt, por, antes); }

/* ---------- chats ---------- */
const cache = new Map(), ctxCache = new Map();
function ctxTokens(j) {
  if (!j.cliSessionId || !/^[\w-]+$/.test(j.cliSessionId)) return null;
  for (const c of new Set([j.cwd, j.originCwd])) {
    if (!c) continue;
    const f = path.join(PROJ, c.replace(/[^a-zA-Z0-9]/g, '-'), j.cliSessionId + '.jsonl');
    let st; try { st = fs.statSync(f); } catch { continue; }
    const hit = ctxCache.get(f); if (hit && hit.m === st.mtimeMs) return hit;
    let v = null;
    for (const size of [1 << 20, 1 << 24]) {
      const n = Math.min(size, st.size), b = Buffer.alloc(n), fd = fs.openSync(f, 'r');
      fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd);
      const L = b.toString('utf8').split('\n');
      for (let i = L.length - 1; i >= 0 && v === null; i--) {
        if (!L[i].includes('"usage"')) continue;
        try {
          const o = JSON.parse(L[i]), u = o.type === 'assistant' && !o.isSidechain && o.message && o.message.usage;
          const t = u && (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
          if (t) v = t;
        } catch {}
      }
      if (v !== null || n === st.size) break;
    }
    const o = { m: st.mtimeMs, v, f }; ctxCache.set(f, o); return o;
  }
  return null;
}
function sessionFiles(d, depth = 0) {
  let r = []; let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return r; }
  for (const e of es) {
    const p = path.join(d, e.name);
    if (e.isDirectory() && depth < 2) r = r.concat(sessionFiles(p, depth + 1));
    else if (/^local_[\w-]+\.json$/.test(e.name)) r.push(p);
  }
  return r;
}
function chats() {
  const out = new Map();
  for (const f of carpetasSesiones().flatMap(d => sessionFiles(d))) {
    try {
      const m = fs.statSync(f).mtimeMs; let c = cache.get(f);
      if (!c || c.m !== m) {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        c = { m, j: { sessionId: j.sessionId, cliSessionId: j.cliSessionId, cwd: j.cwd, originCwd: j.originCwd, title: j.title || 'Sin título', archived: !!j.isArchived,
          created: j.createdAt, last: j.lastActivityAt, model: j.model,
          recap: (j.turnWrapUp && j.turnWrapUp.description) || (j.postTurnSummary && j.postTurnSummary.status_detail) || '',
          asks: (j.turnWrapUp && j.turnWrapUp.asksUser && j.turnWrapUp.needsUser) || '' } };
        cache.set(f, c);
      }
      if (c.j.sessionId && !(out.get(c.j.sessionId)?.last >= c.j.last)) out.set(c.j.sessionId, c.j);
    } catch {}
  }
  return [...out.values()];
}
// equipo: las otras IAs de la tarea, separadas por espacios. Cada una es un chat (local_…, grok_…, cursor_…) o solo el nombre de la IA, con @hora si ha firmado y >Claude si lo dirige.
const TOKEN = /^((?:local|grok|cursor)_[0-9a-f-]{8,36}|Claude|Cursor|Grok)(?:@(\d{4}-\d\d-\d\dT\d\d:\d\d)(?:>(Claude))?)?$/;
const equipo = s => String(s || '').split(/\s+/).map(x => TOKEN.exec(x)).filter(Boolean).map(m => ({ id: m[1], firma: m[2] || '', puente: m[3] || '', ia: IAS.includes(m[1]) ? m[1] : m[1].startsWith('grok') ? 'Grok' : m[1].startsWith('cursor') ? 'Cursor' : 'Claude' }));
// La pregunta que una IA dejó en la nota con tarea.js
const duda = o => { const [m] = equipo(o.pregunta_de); return o.pregunta ? { texto: o.pregunta, ops: abiertas.respuestas(o.respuestas), de: m ? m.id : '', ia: m ? m.ia : '', t: m && m.firma ? +new Date(m.firma) : 0 } : null; };
// Las carpetas de una tarea: la de las notas y las de sus chats de Claude. Grok y Cursor no dicen en cuál trabajan
const carpetas = (c, team, all) => archivos.raices([{ d: path.resolve(TASKS), n: 'Carpeta de tareas' }, ...[c && c.sessionId, ...team.map(m => m.id)].map(i => i && all.find(x => x.sessionId === i)).filter(Boolean).flatMap(j => [j.cwd, j.originCwd].map(d => ({ d, n: `Carpeta de «${j.title}»` })))]);
const norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
function listNotes() {
  ensureTasks();
  try { return [...new Set([...fs.readdirSync(TASKS), ...(ensayo?.keys() || [])])]; } catch { return []; }
}
const vigia = cabecera.crearVigia();
// Por IA: lo último que hizo (sus chats, sus firmas y sus preguntas) y cuándo leyó la lista. 0: no se sabe
function actividad(chats, actos) {
  const ya = Date.now() + 36e5, leyo = lecturas.leidas(), hizo = ia => Math.max(0, ...[...chats[ia].map(c => +c.last), ...actos.filter(x => x.ia === ia).map(x => x.t)].filter(t => t <= ya));
  return Object.fromEntries(IAS.map(ia => [ia, { hizo: hizo(ia), leyo: +leyo[ia] || 0 }]));
}
// Versiones guardadas de una nota, de la más vieja a la más nueva. Solo se leen: no se escribe ninguna fecha en la nota.
function historialDe(file) {
  if (!guardado.dir) return [];
  const dir = path.join(guardado.dir, 'versiones', file), out = [];
  let names = []; try { names = fs.readdirSync(dir).sort(); } catch { return []; }
  for (const n of names) {
    const m = /^(\d{13})_/.exec(n); if (!m) continue;
    try { const o = parse(fs.readFileSync(path.join(dir, n), 'utf8'))?.o || {}; out.push({ t: +m[1], status: o.status || 'active', toca: o.toca || '' }); } catch {}
  }
  return out;
}
function state(conRuta) {
  const all = chats(), live = [], used = new Set(), tasks = [], rotas = [];
  let reg = []; if (REGISTER) try { reg = fs.readFileSync(REGISTER, 'utf8').split(/\r?\n/).filter(l => l.startsWith('|')); } catch {}
  const deGrok = otras.grok(), deCursor = otras.cursor(Date.now(), 60), extra = [...deGrok, ...deCursor], firmadas = [], dudas = [];
  const pub = c => c.ia ? c : ({ ia: 'Claude', id: c.sessionId, title: c.title, archived: c.archived, created: c.created, last: c.last, recap: c.recap, ...(x => { const d = x && !c.archived && abiertas.dialogo(x.f, x.m); return { asks: d ? d.texto : c.asks, ...(d && { dialogo: d }), ctx: x ? x.v : null, working: !!x && !c.archived && Date.now() - x.m < 180e3 }; })(ctxTokens(c)) });
  const notas = listNotes(); vigia.limpia(notas);
  for (const name of notas) {
    if (!name.endsWith('.md')) continue;
    let p; const file = path.join(TASKS, name);
    const l = cabecera.lee(file), v = vigia.pasa(name, l, l.txt !== undefined && parse(l.txt)?.o.type === 'task');
    if (v.mal) rotas.push({ file: name, ...v.mal });
    p = v.txt === undefined ? null : parse(v.txt);
    if (!p || p.o.type !== 'task') continue;
    const title = name.slice(0, -3); let ids = [], origin = ''; const antes = nombres.antiguos(p.o);
    if (p.o.chat) { ids = [p.o.chat]; origin = 'nota'; }
    else { const l = /^- Chat:.*$/m.exec(p.body); if (l) { ids = l[0].match(/local_[0-9a-f-]{8,}/g) || []; origin = 'nota'; } }
    let found = ids.map(i => /^(grok|cursor)_/.test(i) ? extra.find(c => c.id === i) : all.find(c => c.sessionId.startsWith(i))).filter(Boolean);
    if (p.o.ia === 'Grok' && p.o.ia_bot && !found.some(c => c.ia === 'Grok' && !c.orq)) { const b = extra.find(c => c.ia === 'Grok' && norm(c.title) === norm(p.o.ia_bot)); if (b) { found = [b]; origin = 'firma'; } }
    if (!ids.length && REGISTER) {
      const row = [title, ...antes.filter(n => !notas.includes(n + '.md'))].map(n => reg.find(l => l.includes('[[' + n + ']]') || l.includes('[[' + n + '|'))).find(Boolean);
      const t = row && norm(row.split('|')[2] || '');
      const c = t && all.filter(c => norm(c.title) === t).sort((a, b) => b.last - a.last)[0];
      if (c) { found = [c]; origin = 'Chat Register'; }
    }
    for (const f of firmas.actos(p.o)) firmadas.push({ ...f, title }); if (duda(p.o)) dudas.push(duda(p.o));
    const c = found.find(c => !c.archived) || found[found.length - 1];
    if (c) used.add(c.sessionId || c.id);
    const team = equipo(p.o.equipo).filter(m => !c || m.id !== (c.sessionId || c.id)).map(m => {
      if (m.id === m.ia) return { ...m, title: m.ia, nochat: true };
      const x = m.id.startsWith('local_') ? all.find(c => c.sessionId === m.id) : extra.find(c => c.id === m.id);
      if (!x) return { ...m, title: 'Chat no encontrado', missing: true };
      used.add(m.id); return { ...pub(x), firma: m.firma, puente: m.puente };
    });
    const texto = title + '\n' + (p.o.next || '') + '\n' + p.body, suyos = archivos.deTarea(texto, p.o.archivos, carpetas(c, team, all));
    let mtime = 0; try { mtime = Math.floor(fs.statSync(file).mtimeMs); } catch {}
    tasks.push({ file: name, title, antes, status: p.o.status || 'active', toca: p.o.toca || '', priority: p.o.priority || 'medium', next: p.o.next || '', due: p.o.due || '', cerrada: p.o.cerrada || '', archivada: p.o.archivada || '', etiquetas: p.o.etiquetas || '', fijada: p.o.fijada || '', ...organiza.publico(p.o), espera: p.o.espera || '', ...permanentes.publico(p.o), firmas: firmas.ver(p.o), ...(p.o.status === 'done' ? cuando(file, p.o) : { cierre: 0, aprox: false }),
      ia: IAS.includes(p.o.ia) ? p.o.ia : '', ia_bot: p.o.ia_bot || '', ia_desde: p.o.ia_desde || '', puente: p.o.puente || '', created: p.o.created || '', creada_por: p.o.creada_por || '', creada_hora: /^\d\d:\d\d$/.test(p.o.creada_hora) ? p.o.creada_hora : '', criterio: p.o.criterio || '', body: p.body, rastro: (() => { try { const p = rastroLog.lee(name); return rastro.de(p.length ? p : versiones.pasos(name), { dueño: OWNER }); } catch { return rastro.de([]); } })(), chatRef: p.o.chat || '', equipo: p.o.equipo || '', team, pins: p.o.refs || '', pregunta: p.o.pregunta || '', respuestas: p.o.respuestas || '', pregunta_de: p.o.pregunta_de || '', pospuesta: p.o.pospuesta || '', aparque: p.o.aparque || '', prueba: p.o.prueba || '', toca_desde: p.o.toca_desde || '', aparcada: p.o.aparcada || '', ...tocaMarcas.evidencia({ o: p.o, firmas: firmas.ver(p.o), mtime, owner: OWNER, historial: historialDe(name) }), area: p.o.area || '', duda: duda(p.o), entregas: entregas.lista(p.o), refs: refs.deTarea(texto, p.o.refs), fijados: p.o.archivos || '', archivos: conRuta ? suyos : suyos.map(archivos.publica), missing: !!(ids.length && !c), chat: c ? { ...pub(c), origin } : null, path: file, mtime });
  }
  // A quién espera cada una, y si se esperan en círculo
  const red = dependencias.mira(tasks.map(t => ({ file: t.file, title: t.title, status: t.status, o: { espera: t.espera, antes: [...t.antes].reverse().join(' | ') } }))); let tiradas;
  for (const t of tasks) {
    t.esperas = red.de(t.espera).map(x => ({ ...x, como: x.f ? red.estado(x.f) : (tiradas ??= new Set(papelera.lista().map(p => nombres.igual(p.title)))).has(nombres.igual(x.n)) ? 'papelera' : 'falta' }));
    if (t.madre) t.deMadre = organiza.madre(red, t);
    const c = t.espera && red.circulo(t.file); if (c) t.circulo = c;
  }
  // Consumo acumulado de Claude por tarjeta: si falla, el tablero sigue
  let consumoError = '';
  try {
    const mapa = consumo.calcula(consumo.leeRegistro(cfg.consumoFile), cfg.projectsDir), titulos = new Set(tasks.map(t => t.title));
    for (const t of tasks) t.consumo = consumo.deTarea(mapa, t.title, t.antes, titulos);
  } catch (e) { consumoError = 'No se pudo leer el registro de consumo'; }
  const seen = new Set();
  for (const c of all.filter(c => !c.archived && !used.has(c.sessionId)).sort((a, b) => b.last - a.last)) {
    if (seen.has(c.title)) continue; seen.add(c.title); live.push(pub(c));  // tareas programadas repetidas: solo la última
  }
  const bots = extra.filter(c => c.ia === 'Grok').sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  live.push(...extra.filter(c => c.ia === 'Cursor' && !used.has(c.id) && Date.now() - c.last < 14 * 864e5));
  live.sort((a, b) => b.working - a.working || b.last - a.last);
  return { tasks, consumoError, crean: permisos.crean(), frecuentes: frecuentes.lista(), filtros: guardados.lista(), rotas, bots, chats: live, limite: historial.LIMITE, actividad: actividad({ Claude: all, Grok: deGrok, Cursor: deCursor }, [...firmadas, ...dudas]), root: ROOT, claudeFolder: CLAUDE, goblinBots: cfg.goblinBots, version: VERSION, test: !!cfg.prueba, owner: OWNER, origen: entra?.fuera || '', soloLectura: cfg.soloLectura, vaultName: cfg.vaultName, refs: refs.publico(), conexiones: conexiones({ Claude: all, Grok: deGrok, Cursor: deCursor }, firmadas, { SESS: carpetasSesiones().at(-1), PROJ }, OWNER) };
}

/* ---------- avances ---------- */
const recaps = new Map(); // lee cada historial una vez y luego solo lo nuevo
function claudeAvances(f) {
  let st; try { st = fs.statSync(f); } catch { return []; }
  let c = recaps.get(f); if (!c || st.size < c.pos) recaps.set(f, c = { pos: 0, l: [] });
  if (st.size > c.pos) {
    const b = Buffer.alloc(st.size - c.pos), fd = fs.openSync(f, 'r'); fs.readSync(fd, b, 0, b.length, c.pos); fs.closeSync(fd);
    const end = b.lastIndexOf(10) + 1; c.pos += end;
    for (let i = 0; i < end;) { const n = b.indexOf(10, i), line = b.subarray(i, n); i = n + 1;
      if (line.indexOf('__wrap_up"') < 0) continue;
      try { const j = JSON.parse(line.toString('utf8')); if (j.isSidechain) continue; for (const x of j.message.content) if (x.type === 'tool_use' && /__wrap_up$/.test(x.name) && x.input.recap) c.l.push({ t: +new Date(j.timestamp), text: String(x.input.recap).slice(0, 400), r: refs.buscar(x.input.recap) }); } catch {} }
  }
  return c.l;
}
function avances(file) {
  file = actual(file); const t = state().tasks.find(t => t.file === file); if (!t) throw new Bad(404, 'La nota ya no existe');
  const out = [], since = t.created ? +new Date(t.created + 'T00:00') : 0, all = chats();
  for (const [i, c] of [t.chat, ...t.team].entries()) {
    if (!c || c.nochat || c.missing) continue;
    let l = []; if (c.ia === 'Claude') { const j = all.find(x => x.sessionId === c.id), x = j && ctxTokens(j); if (x) l = claudeAvances(x.f); } else if (c.ia === 'Grok') l = otras.grokAvances(c.id.slice(5));
    for (const e of l) if (e.t >= since) out.push({ ...e, ia: c.ia, who: c.title });
  }
  const y = new Date().getFullYear();
  for (const m of t.body.matchAll(/^\s*[-*] (\d\d)\/(\d\d) (\d\d):(\d\d): (.+(?:\n  .+)*)/gm)) { let d = new Date(y, m[2] - 1, m[1], m[3], m[4]); if (d - Date.now() > 864e5) d = new Date(y - 1, m[2] - 1, m[1], m[3], m[4]); out.push({ t: +d, text: m[5].slice(0, 400), ia: '', who: 'Nota' }); }
  const l = out.sort((a, b) => b.t - a.t).slice(0, 60), own = new Set(t.refs.map(x => x.id)), n = new Map();
  for (const e of l) for (const i of e.r || []) if (!own.has(i)) n.set(i, (n.get(i) || 0) + 1);
  return { l: l.map(({ r, ...e }) => e), refs: [...n].slice(0, 24).map(([i, veces]) => ({ ...refs.ficha(i), veces })) };
}
// Lo que la nota y los avances dicen de un PR, ticket o archivo: su línea, tal cual
function citas(t, esta) {
  const out = []; if (esta(t.next)) out.push({ en: 'Siguiente paso', texto: t.next });
  for (const l of t.body.split(/\r?\n/)) if (out.length < 8 && esta(l)) out.push({ en: 'Nota', texto: l.replace(/^\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?|#{1,6}\s+|>\s?)/, '').slice(0, 400) });
  return out;
}
const tareaDe = file => { file = actual(file); const t = state(1).tasks.find(t => t.file === file); if (!t) throw new Bad(404, 'La nota ya no existe'); return t; };
// Siempre por tarea y elemento: la lista se vuelve a calcular aquí y del navegador nunca llega una ruta
function archivo(file, id) {
  const t = tareaDe(file), { x, b } = archivos.lee(t.archivos, id);
  return { ...archivos.publica(x), abs: x.q, ...(!['imagen', 'audio'].includes(x.tipo) && { texto: b.toString('utf8').replace(/^\uFEFF/, '') }), citas: citas(t, l => archivos.buscar(l).some(c => c.s === x.cita)) };
}
function ref(file, id) {
  const t = tareaDe(file), dice = l => refs.buscar(l).includes(id);
  return { citas: [...citas(t, dice), ...avances(file).l.filter(e => e.who !== 'Nota' && dice(e.text)).slice(0, 6).map(e => ({ en: e.who, t: e.t, texto: e.text }))] };
}
function exportar() {
  ensureTasks(); const { l, faltan } = todas(TASKS), a = conFotos(TASKS); faltan.push(...a.faltan); if (!l.length) throw new Bad(404, faltan.length ? 'No he podido leer ninguna nota' : 'No hay notas en la carpeta de tareas');
  return { b: zip([...l, ...a.l]), adjuntos: a.l.length, nombre: `tablero-3d-notas-${hechas.sello().replace('T', '-').replace(/:/g, '')}.zip`, n: l.length, faltan };
}
async function mensaje({ id, text }) {
  text = String(text || '').trim(); if (!text) throw new Bad(400, 'No hay texto'); if (text.length > 4000) throw new Bad(400, 'Máximo 4000 caracteres');
  const c = chats().find(c => c.sessionId === id && !c.archived); if (!c) throw new Bad(404, 'Ese chat ya no está abierto');
  try { return await enviar(c.title, text); } catch (e) { throw new Bad(502, e.message); }
}

/* ---------- escritura ---------- */
class Bad extends Error { constructor(code, m) { super(m); this.code = code; } }
arreglos = require('./arregla.js')({ TASKS, guardado, Bad });
const stamp = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const firmas = historial.crear({ IAS, equipo, stamp, bots: otras.grok });
// Con «firmas» escrito a mano en varias líneas, la firma se guarda igual, sin historial
const conHistorial = (txt, l) => { if (l === null) return txt; try { const o = parse(txt)?.o || {}; return patch(txt, { firmas: l, renovaciones: historial.renovaciones(o.renovaciones, o.firmas, l) }); } catch (e) { if (e.code !== 422) throw e; return txt; } };
const { TOPE_VOZ, crear: crearAdjuntos } = require('./adjuntos.js'), adjuntos = crearAdjuntos({ TASKS, Bad, stamp, minis: guardado.dir ? path.join(guardado.dir, 'miniaturas') : '' });
const { cuando, sella, alCambiar } = hechas.crear({ parse, patch });
function alPermanente(o, set) {
  const n = { ...o, ...set };
  if ('permanente' in set && !permanentes.si(set.permanente)) return Object.fromEntries(permanentes.CAMPOS.map(k => [k, '']));
  if (!permanentes.si(n.permanente) && !permanentes.CONFIG.some(k => k !== 'permanente' && k in set)) return {};
  if (permanentes.CONFIG.some(k => k in set) || permanentes.si(n.permanente) && !o.proxima) {
    try { return permanentes.programa({ ...n, permanente: '1', iteraciones: n.iteraciones || o.iteraciones || '' }); }
    catch (e) { throw new Bad(e.code || 400, e.message); }
  }
  return {};
}
function iteracion({ file, nota, por }, quien) {
  file = actual(file);
  const f = path.join(TASKS, file), txt = abre(f), p = parse(txt);
  if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
  if (!permanentes.es(p.o)) throw new Bad(400, 'Esta tarea no es permanente');
  let r; try { r = permanentes.completar(p.o, { por: por || (quien ? quien.ia + (quien.bot && ' · ' + quien.bot) : OWNER), nota }); } catch (e) { throw new Bad(e.code || 400, e.message); }
  const prev = {}; for (const k of Object.keys(r.set)) prev[k] = p.o[k] || '';
  save(f, patch(txt, r.set), quien); return { prev, ...r };
}
const privada = require('./privada.js')({ guardado, Bad, actual: f => actual(f) });
const versiones = privada.sigue(require('./versiones.js')({ TASKS, OWNER, Bad, guardado, parse, antiguos: nombres.antiguos, titular: nombres.titular }));
const { actual, renombrar, duplicar, descopiar } = nombres.crear({ versiones, TASKS, OWNER, FM, Bad, parse, patch, save, sella, listNotes, stamp, rastroLog, conId });
const papelera = require('./papelera.js')({ TASKS, Bad, guardado, versiones, actual, parse, igual: nombres.igual, antiguos: nombres.antiguos });
// Las notas que son tareas, con lo que hace falta para saber quién espera a quién
const tareas = () => listNotes().filter(f => f.endsWith('.md')).flatMap(file => { try { const { o } = parse(fs.readFileSync(path.join(TASKS, file), 'utf8')); return o.type === 'task' ? [{ file, title: file.slice(0, -3), status: o.status, o }] : []; } catch { return []; } });
function clean(set) {
  const o = {};
  for (const k in set) {
    if (!KEYS.includes(k)) throw new Bad(400, 'Campo no permitido: ' + k);
    if (k === 'espera') { o[k] = dependencias.limpia(String(set[k] ?? ''), Bad); continue; }
    const v = k === 'next' ? String(set[k] ?? '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 600) : String(set[k] ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 600);
    if (ALLOWED[k] && !ALLOWED[k].includes(v)) throw new Bad(400, 'Valor no válido para ' + k);
    if (k === 'chat' && v && !/^(local|grok|cursor)_[0-9a-f-]{8,36}$/.test(v)) throw new Bad(400, 'Chat no válido');
    if (k === 'equipo' && v && (v.split(/\s+/).length > 6 || v.split(/\s+/).some(x => !TOKEN.test(x)))) throw new Bad(400, 'Equipo no válido (máximo 6)');
    if (k === 'respuestas' && v.split('|').length > abiertas.MAX) throw new Bad(400, 'Máximo 5 respuestas');
    if (k === 'pregunta_de' && v && equipo(v).length !== 1) throw new Bad(400, 'Autor de la pregunta no válido');
    if (k === 'refs' && String(set[k] ?? '').length > 600) throw new Bad(400, 'Demasiados PRs y tickets fijados');
    if (k === 'refs' && v && (v.split(/\s+/).length > 30 || v.split(/\s+/).some(x => !refs.VALID.test(x)))) throw new Bad(400, 'PR o ticket no válido');
    if (k === 'archivos' && v && (String(set[k]).length > 600 || v.split('|').length > archivos.MAX || v.split('|').some(x => !archivos.valido(x.trim())))) throw new Bad(400, 'Archivo no válido: solo texto e imágenes');
    if (k === 'due' && v && !/^\d{4}-\d\d-\d\d$/.test(v)) throw new Bad(400, 'Fecha no válida');
    if (k === 'pospuesta' && v && v[0] !== '{' && !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)) throw new Bad(400, 'Hora de posponer no válida');
    if (k === 'pospuesta' && v[0] === '{') { try { const o = JSON.parse(v); if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0; } catch { throw new Bad(400, 'Hora de posponer no válida'); } }
    if (k === 'ia_desde' && v && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)) throw new Bad(400, 'Hora no válida');
    if (k === 'cerrada' && v && !hechas.FECHA.test(v)) throw new Bad(400, 'Fecha de cierre no válida');
    if (k === 'archivada' && v && v !== '1' && !hechas.FECHA.test(v)) throw new Bad(400, 'Fecha de archivo no válida');
    if (k === 'fijada' && v) { if (v !== '1' && !hechas.FECHA.test(v)) throw new Bad(400, 'Fecha no válida'); o[k] = v === '1' ? hechas.sello() : v; continue; }
    if (k === 'etiquetas') { const l = marcas.limpias(v); if (l.length > marcas.TOPE) throw new Bad(400, `Máximo ${marcas.TOPE} etiquetas`); o[k] = l.join(' | '); continue; }
    if (organiza.CAMPOS.includes(k)) { o[k] = organiza.limpia(k, v, Bad); continue; }
    if (k === 'ia_bot' && v.length > 40) throw new Bad(400, 'Nombre de bot demasiado largo');
    if (k === 'prueba' || k === 'toca_desde' || k === 'aparcada') { tocaMarcas.valida(k, v, Bad); o[k] = v; continue; }
    if (k === 'area' && v.length > 80) throw new Bad(400, 'Área demasiado larga');
    if (k === 'criterio' && v.length > 600) throw new Bad(400, 'El criterio de hecho es demasiado largo');
    if (k === 'iteraciones') { const raw = String(set[k] ?? '').replace(/[\r\n]+/g, ' ').trim(); if (raw.length > 20000) throw new Bad(400, 'Registro de iteraciones demasiado largo'); permanentes.valida({ iteraciones: raw }, Bad); o[k] = raw; continue; }
    if (permanentes.CAMPOS.includes(k)) { permanentes.valida({ [k]: v }, Bad); o[k] = k === 'weekdays' && v ? permanentes.weekdaysTxt(v) : k === 'permanente' && v ? '1' : v; continue; }
    o[k] = v;
  }
  // Asignar una IA no es firmar: ia_desde solo lo pone tarea.js, cuando la IA empieza de verdad, y el dueño al renovarla (firma).
  if ('ia' in o) { o.ia_bot = o.ia ? o.ia_bot || '' : ''; o.ia_desde = o.ia ? o.ia_desde || '' : ''; o.puente = o.ia ? o.puente || '' : ''; }
  return o;
}
// por: { ia, bot } si escribe una IA con tarea.js; sin él, es el dueño desde la página
function update({ file, set, expect }, por) {
  file = actual(file);
  set = clean(set || {});
  const f = path.join(TASKS, file); let txt = abre(f), p = parse(txt);
  if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
  for (const k in expect || {}) if ((p.o[k] || '') !== expect[k]) throw new Bad(409, 'Otro chat cambió esta nota antes que tú');
  if (set.espera) dependencias.valida(tareas(), file, p.o.espera, set.espera, Bad);
  if (set.madre && set.madre !== p.o.madre) organiza.validaMadre(tareas(), file, set.madre, Bad);
  if (permanentes.es(p.o) && set.status === 'done') throw new Bad(400, 'Una tarea permanente no pasa a «Hecho»: márcala con «Hecha esta vez»');
  txt = sella(f, txt); p = parse(txt); Object.assign(set, alCambiar(p.o, set), alPermanente(p.o, set), tocaMarcas.alCambiar(p.o, set, OWNER, stamp));
  const prev = {}; for (const k in set) prev[k] = p.o[k] || '';
  save(f, conHistorial(patch(txt, set), firmas.tras(p.o, { ...p.o, ...set }, por)), por); return { prev };
}
// «Renovar» y «Liberar», del dueño: solo la firma que se le enseñó (su sitio y su hora), y la IA sigue en la tarea
function firma({ file, en, hora, que }) {
  if (!['renovar', 'liberar'].includes(que)) throw new Bad(400, 'No sé qué hacer con la firma');
  const o = parse(abre(path.join(TASKS, actual(file))))?.o || {}, t = que === 'renovar' ? stamp() : '', team = equipo(o.equipo), m = en ? team.find(m => m.id === en) : { firma: o.ia_desde };
  if (!m?.firma || +new Date(m.firma) !== hora) throw new Bad(409, 'esa firma ya ha cambiado');
  if (!en) return update({ file, set: { ia_desde: t, ...(!t && { puente: '' }) }, expect: { ia_desde: o.ia_desde } });
  m.firma = t; return update({ file, set: { equipo: team.map(m => m.id + (m.firma && '@' + m.firma + (m.puente && '>' + m.puente))).join(' ') }, expect: { equipo: o.equipo } });
}
// Varias hechas de una vez, con el mismo sello: «quita» deshace solo las de esa vez
function archivar({ files, quita }) {
  if (!Array.isArray(files) || quita && !hechas.FECHA.test(quita)) throw new Bad(400, 'Faltan las tareas');
  const s = quita || hechas.sello(), l = []; let sin = 0;
  for (const file of files) try {
    const o = parse(fs.readFileSync(path.join(TASKS, actual(file)), 'utf8')).o;
    if (quita ? o.archivada === quita : o.status === 'done' && !o.archivada) { update({ file, set: { archivada: quita ? '' : s }, expect: { archivada: o.archivada || '' } }); l.push(file); }
  } catch { sin++; }
  return { files: l, sello: s, sin };
}
const conLinea = (body, s) => {
  const t = s.trim(); if (!t) throw new Bad(400, 'No hay texto');
  const [, m, d] = stamp().slice(0, 10).split('-');
  return body.replace(/\n*$/, '\n') + `- ${d}/${m} ${stamp().slice(11)}: ${t.replace(/\n+/g, '\n  ')}\n`;
};
// Pregunta contestada: deja su línea con fecha y la quita, en una sola escritura. Si ya hay otra en la nota, esa se queda.
function contestada({ file, pregunta, linea }) {
  file = actual(file);
  const f = path.join(TASKS, file), txt = sella(f, abre(f)), p = parse(txt);
  if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
  const nl = txt.includes('\r\n') ? '\r\n' : '\n', prev = {}, set = {};
  if (p.o.pregunta === pregunta) for (const k of ['pregunta', 'respuestas', 'pregunta_de']) { prev[k] = p.o[k] || ''; set[k] = ''; }
  const body = conLinea(p.body.replace(/\r\n?/g, '\n'), String(linea || '').replace(/\r\n?/g, '\n'));
  save(f, patch(txt.slice(0, txt.length - p.body.length) + body.replace(/\n/g, nl), set)); return { prev };
}
// La nota abierta para «entregas.js»: sus campos, su texto y cómo guardarla de una vez
const respuestas = entregas.crear({ IAS, Bad, conLinea, abrir(file) {
  const f = path.join(TASKS, actual(file)), txt = sella(f, abre(f)), p = parse(txt), nl = txt.includes('\r\n') ? '\r\n' : '\n'; if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
  return { o: p.o, body: p.body.replace(/\r\n?/g, '\n'), guarda: (set, body, por) => save(f, patch(body === undefined ? txt : txt.slice(0, txt.length - p.body.length) + body.replace(/\n/g, nl), set), por) };
} });
// Texto de la nota. "add" añade una línea con fecha al final; "cola", un párrafo tal cual; "body" sustituye el texto si nadie lo cambió antes (old).
function text({ file, add, cola, old, body }) {
  file = actual(file);
  const f = path.join(TASKS, file), txt = sella(f, abre(f)), p = parse(txt);
  if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
  const nl = txt.includes('\r\n') ? '\r\n' : '\n', lf = x => String(x).replace(/\r\n?/g, '\n');
  let next;
  if (add !== undefined) {
    next = conLinea(lf(p.body), lf(add));
  } else if (typeof cola === 'string' && cola.trim()) {
    next = lf(p.body).replace(/\n*$/, '\n\n').replace(/^\n+/, '') + lf(cola).trim() + '\n';
  } else {
    if (typeof body !== 'string' || typeof old !== 'string') throw new Bad(400, 'Falta el texto');
    if (lf(p.body) !== lf(old)) throw new Bad(409, 'Otro chat cambió esta nota mientras la editabas');
    next = lf(body).replace(/\n*$/, '\n');
  }
  save(f, txt.slice(0, txt.length - p.body.length) + next.replace(/\n/g, nl));
  return { old: lf(p.body), body: next };
}
// Vuelve a una versión («v»), o deshace esa vuelta («pon»): el texto y los campos del dueño, nada más
function volver({ file, v, pon, ahora }) {
  file = actual(file); const m = versiones.una(file, v), que = pon || m.antes || {};
  if (m.firma !== ahora) throw new Bad(409, 'Otro chat cambió esta nota antes que tú');
  if (typeof que.body !== 'string') throw new Bad(400, 'Falta el texto');
  const f = path.join(TASKS, file), txt = sella(f, abre(f)), p = parse(txt), nl = txt.includes('\r\n') ? '\r\n' : '\n', set = {}, sin = [];
  for (const k of versiones.CAMPOS) if (k in que && que[k] !== m.ahora[k]) try { Object.assign(set, clean({ [k]: que[k] })); } catch { sin.push(k); } // un valor escrito a mano que el tablero no admite
  save(f, patch(txt.slice(0, txt.length - p.body.length) + que.body.replace(/\r\n?/g, '\n').replace(/\n/g, nl), set)); return { prev: m.ahora, firma: versiones.lista(file).ahora.firma, sin };
}
function create({ title, set }, por) {
  title = nombres.limpiaTitulo(title);
  if (!title) throw new Bad(400, 'Falta el título');
  ensureTasks();
  const s = { status: 'active', toca: OWNER, priority: 'medium', next: '', ...clean(set || {}) }, d = new Date();
  Object.assign(s, alCambiar({}, s), alPermanente({}, s), tocaMarcas.alCambiar({}, s, OWNER, stamp)); if (permanentes.es(s) && s.status === 'done') throw new Bad(400, 'Una tarea permanente no nace en «Hecho»');
  if (s.madre) organiza.validaMadre(tareas(), '', s.madre, Bad);
  s.firmas = firmas.tras({}, s, por); s.creada_por = por ? por.ia + (por.bot && ' · ' + por.bot) : OWNER; s.creada_hora = stamp().slice(11); s.id = ident.nuevo();
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const area = cfg.defaultArea ? `\narea: ${JSON.stringify(cfg.defaultArea)}` : '';
  const txt = `---\ntype: task\nstatus: ${s.status}\ntoca:${enc(s.toca)}\npriority: ${s.priority}${area}\nnext:${enc(s.next)}\ndue:${s.due ? enc(s.due) : ''}\ncreated: ${day}\n${['chat', 'ia', 'ia_bot', 'ia_desde', 'puente', 'equipo', 'cerrada', 'etiquetas', 'fijada', 'firmas', 'creada_por', 'creada_hora', 'permanente', 'repite', 'weekdays', 'times_per_week', 'every_n_days', 'proxima', 'racha', 'veces', 'iteraciones', 'toca_desde', 'prueba', 'aparcada', 'criterio', ...organiza.CAMPOS, 'id'].filter(k => s[k]).map(k => k + ':' + enc(s[k]) + '\n').join('')}---\n# ${title}\n`;
  if (ensayo) { const n = title + '.md'; if (listNotes().includes(n) || fs.existsSync(path.join(TASKS, n))) throw new Bad(409, 'Ya hay una tarea con ese nombre'); ensayo.set(n, txt); return { file: n }; }
  try { fs.writeFileSync(path.join(TASKS, title + '.md'), txt, { flag: 'wx' }); } catch (e) { throw e.code === 'EEXIST' ? new Bad(409, 'Ya hay una tarea con ese nombre') : e; }
  versiones.nueva(title + '.md', txt, por); rastroLog.apunta(title + '.md', txt, por); return { file: title + '.md' };
}

/* ---------- http ---------- */
let entra; if (require.main === module) try { entra = acceso(PORT, cfg.origin); } catch (e) { console.error(e.message); process.exit(1); }
module.exports = { equipo, stamp, TASKS, IAS, parse, update, firma, archivar, text, contestada, create, renombrar, duplicar, descopiar, versiones, volver, papelera, entregas: respuestas, state, OWNER, iteracion, permanentes, listNotes, leeNota, ensaya, errores };
if (require.main === module && cfg.claudeFolder && CLAUDE !== cfg.claudeFolder) console.error(`"claudeFolder" no es una carpeta: ${cfg.claudeFolder}. Los chats nuevos de Claude se abrirán en ${ROOT}`);
// Si el servidor se cae, queda apuntado; se cae igual
if (require.main === module) process.on('uncaughtExceptionMonitor', e => { if (e?.code !== 'EADDRINUSE') errores.apunta(e, 'proceso'); });
const salud = require('./salud.js'), pagina = require('./pagina.js').crearPagina({ dir: __dirname, viejo });
const paquetes = require('./paquetes.js').crear({ dir: __dirname });
const { aligera, recorte } = require('./aligera.js'), vivo = require('./vivo.js').crearVivo(), { huella, vigila } = require('./huella.js');
const lecturasEstado = new Map();
function revDe(s) {
  const { rev, ...resto } = s;
  return require('crypto').createHash('sha1').update(JSON.stringify(resto)).digest('hex');
}
function estadoPara(q) {
  const u = new URL(q.url, 'http://x'), ligero = u.searchParams.get('ligero') === '1';
  let s = { ...state(), ...pagina.estado(), desde: salud.desde };
  if (!ligero) return s;
  s = aligera(s);
  let rev = revDe(s);
  const ya = lecturasEstado.get(rev);
  if (ya && revDe(ya) !== revDe(s)) rev = rev + '-' + require('crypto').randomBytes(4).toString('hex');
  s = { ...s, rev }; vivo.mira(rev);
  const desde = u.searchParams.get('desde'), antes = desde && lecturasEstado.get(desde);
  lecturasEstado.set(rev, s); if (lecturasEstado.size > 12) lecturasEstado.delete(lecturasEstado.keys().next().value);
  return antes ? recorte(antes, s) : s;
}
let sucio = true, ultimaHuella = '', ultimoEstado = 0;
function miraCambios() {
  vigila(TASKS, () => { sucio = true; });
  setInterval(() => {
    try {
      if (!vivo.n) return;
      const ahora = Date.now();
      if (!sucio && ahora - ultimoEstado < 4000) return;
      const h = huella({ TASKS, REGISTER, extra: [guardado.dir].filter(Boolean) });
      if (h === ultimaHuella && ahora - ultimoEstado < 4000) { sucio = false; return; }
      ultimaHuella = h; sucio = false; ultimoEstado = ahora;
      const s = aligera({ ...state(), ...pagina.estado(), desde: salud.desde });
      vivo.mira(revDe(s));
    } catch {}
  }, 1000).unref?.();
}
let idem; const idemDe = () => idem ||= (() => { try { return require('./idem.js').crear({ dir: guardado.carpeta('idem') }); } catch (e) { console.error(e.message); return require('./idem.js').crear({ dir: path.join(os.tmpdir(), 'tablero-idem') }); } })();
const enPagina = f => require('./pagina.js').archivos(__dirname).some(([n]) => n === f);
if (require.main === module) vigilar(http.createServer((q, r) => {
  const send = (c, b, t = 'application/json') => { const largo = /^\/b\/[0-9a-f]{12}\//.test(q.url); const h = { 'Content-Type': t + (t.startsWith('image/') ? '' : '; charset=utf-8'), 'Cache-Control': largo ? 'public, max-age=31536000, immutable' : 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }; if (t === 'application/json') b = JSON.stringify(b); if (entra.deFuera(q)) [c, b] = ligero(q, c, h, b); else if (largo && c === 200) h['Cache-Control'] = 'public, max-age=31536000, immutable'; r.writeHead(c, h); r.end(b); };
  const run = async fn => { try { send(200, await fn()); } catch (e) { if (!e.code || typeof e.code !== 'number') console.error(e); send(mal(e), { error: e.message }); } };
  const mal = e => { if (typeof e.code === 'number') return e.code; errores.apunta(e, q.url); return 500; };
  if (!entra.host(q)) return send(403, { error: 'host' });
  if (q.method === 'GET') {
    if (q.url === '/') return send(200, paquetes.html(pagina.html()), 'text/html');
    { const p = paquetes.archivo(q.url); if (p) return send(200, p.b, p.t); }
    if (q.url === '/sw.js') return send(200, fs.readFileSync(path.join(__dirname, 'sw.js')), 'text/javascript');
    if (q.url === '/avatares.js') return send(200, fs.readFileSync(path.join(__dirname, 'avatares.js')), 'text/javascript');
    if (q.url === '/poule.js') return send(200, fs.readFileSync(path.join(__dirname, 'poule.js')), 'text/javascript');
    if (q.url === '/lava.js') return send(200, fs.readFileSync(path.join(__dirname, 'lava.js')), 'text/javascript');
    if (q.url === '/picar.js') return send(200, fs.readFileSync(path.join(__dirname, 'picar.js')), 'text/javascript');
    if (q.url === '/sonido.js') return send(200, fs.readFileSync(path.join(__dirname, 'sonido.js')), 'text/javascript');
    if (q.url === '/hora.js') return send(200, fs.readFileSync(path.join(__dirname, 'hora.js')), 'text/javascript');
    if (q.url === '/paseo.js') return send(200, fs.readFileSync(path.join(__dirname, 'paseo.js')), 'text/javascript');
    if (q.url === '/boton-actualizar.js') return send(200, fs.readFileSync(path.join(__dirname, 'boton-actualizar.js')), 'text/javascript');
    if (q.url === '/vestidor.js') return send(200, fs.readFileSync(path.join(__dirname, 'vestidor.js')), 'text/javascript');
    if (q.url === '/ajustes.js') return send(200, fs.readFileSync(path.join(__dirname, 'ajustes.js')), 'text/javascript');
    if (q.url === '/novedades.js') return send(200, fs.readFileSync(path.join(__dirname, 'novedades.js')), 'text/javascript');
    if (/^\/(resultados|plegadas|imprime|ocupada|reabre|ayuda-tarea|cambios-nota|sin-titulo|quien-antes|aperturas|de-hoy|primera|ritmo|calidad|ahorro|rendimiento|reparto|edad|fecha-paso|anterior|leidas|dato-caja|de-bot|hoja-paso|columnas-lista|nueva-proyecto|proyectos|skins-vista|mis-filtros|enlaces-nota|junta|capturas|resalta|foto-columna|mis-respuestas|cartel|presenta|tocadas|gestos|plena|alta|distintivos|subtareas|recordar|nota-privada|organizar|elenco|elenco-neon|elenco-clasicos|neon|neon1|neon2|clasicos|clasicos1|clasicos2|puente|forja|mazmorra|mimic|cyberpunk|ciber|koi|playa|orilla|castillo|escultor|cuerpos1|cuerpos2|taller|skins|columna|plegar|foto|mapa|lista|pregunta|invocar|franja|visor|movil|filtros|teclas|plantillas|acciones|vista|archivadas|etiquetas|pausa|fijar|libres|vuelve-icono|vista-guardada|volver|seguir|seleccion|grupo|orden|preguntas|preguntas-extra|bandeja|avisos|casillas|conexion|rotas|medio|cerrar|enlace|firma|actividad|bajar|respaldo|anteriores|eliminadas|solo|espera|hilos|varias|relevos|crean|dia|resumen|comparar|por-entregar|fotos|voz|notas|turno|marca-turno|ficha|movimiento|fundido|viaje|brillo|cambios|estela|aro|signo|pisos|camara|compositor|sugeridas|foco|envio|indice|microsonidos|presencia|pila|tocada|tactil|ultimas|calma|trabajan|leyenda|seguimiento|linea-tiempo|enlace-filtro|consumo-ui|elegida|letra|contraste|pasos|version-nueva|salud-ajustes|avatares-caja|caja-marcas|limpieza|cierre-nota|ias-historial|lote-h|fuera)\.js$/.test(q.url)) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'text/javascript');
    if (q.url === '/preguntas-extra.css') return send(200, fs.readFileSync(path.join(__dirname, 'preguntas-extra.css')), 'text/css');
    if (/^\/(telefono|gestos|hoja-paso|de-bot|plena|organizar|skins|columna|plegar|mapa|lista|pregunta|visor|movil|filtros|vista|etiquetas|bandeja|conexion|firma|espera|varias|dia|comparar|por-entregar|fotos|voz|notas|turno|ficha|hud|seguimiento|letra|contraste|pasos|presenta|mis-respuestas|junta|presencia|tactil)\.css$/.test(q.url)) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'text/css');
    if (q.url === '/caja-marcas.css') return send(200, fs.readFileSync(path.join(__dirname, 'caja-marcas.css')), 'text/css');
    if (q.url === '/ias-historial.css') return send(200, fs.readFileSync(path.join(__dirname, 'ias-historial.css')), 'text/css');
    if (q.url === '/lote-h.css') return send(200, fs.readFileSync(path.join(__dirname, 'lote-h.css')), 'text/css');
    if (/^\/icono-(180|192|512|maskable)\.png$/.test(q.url)) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'image/png');
    if (q.url === '/manifest.webmanifest') return send(200, fs.readFileSync(path.join(__dirname, 'manifest.webmanifest')), 'application/manifest+json');
    if (/^\/(elenco|skins)\.webp$/.test(q.url)) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'image/webp');
    if (/^\/[\w.-]+\.js$/.test(q.url) && enPagina(q.url.slice(1))) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'text/javascript');
    if (/^\/[\w.-]+\.css$/.test(q.url) && enPagina(q.url.slice(1))) return send(200, fs.readFileSync(path.join(__dirname, q.url)), 'text/css');
    if (q.url === '/api/avisos' || q.url.startsWith('/api/avisos?')) return vivo.abre(q, r);
    if (q.url === '/api/state' || q.url.startsWith('/api/state?')) return run(() => estadoPara(q));
    if (q.url.startsWith('/api/tarea?')) return run(() => { const f = new URL(q.url, 'http://x').searchParams.get('file'); const t = state().tasks.find(x => x.file === f); if (!t) throw Object.assign(Error('no está'), { code: 404 }); return t; });
    if (q.url.startsWith('/api/avances?')) return run(() => avances(new URL(q.url, 'http://x').searchParams.get('file')));
    if (!q.url.startsWith('/api/')) return send(404, { error: 'no existe' });
    const u = new URL(q.url, 'http://x'), de = fn => fn(u.searchParams.get('file'), u.searchParams.get('id'));
    if (u.pathname === '/api/archivo') return run(() => de(archivo));
    if (u.pathname === '/api/ref') return run(() => de(ref));
    if (u.pathname === '/api/versiones') return run(() => de((f, v) => v ? versiones.una(actual(f), v) : versiones.lista(actual(f))));
    if (u.pathname === '/api/cambios') return run(() => de(f => { const n = actual(f), l = rastroLog.lee(n); return rastro.cambios(l.length ? l : versiones.pasos(n), OWNER); }));
    if (u.pathname === '/api/privada') return run(() => de(privada.lee));
    if (u.pathname === '/api/ayuda') return run(() => ({ texto: fs.readFileSync(path.join(__dirname, 'tarea.js'), 'utf8').split(/\r?\n/).filter((x, i, l) => l.slice(0, i + 1).every(y => y.startsWith('//'))).map(x => x.slice(3)).join('\n') }));
    if (u.pathname === '/api/errores') return run(() => ({ texto: errores.informe() }));
    if (u.pathname === '/api/papelera') return run(() => papelera.lista());
    if (u.pathname === '/api/respaldo') return run(() => ({ dir: guardado.dir, aviso: guardado.aviso, versiones: versiones.error(), copias: copias.estado(), otra: copiaOtra.estado(), prueba: pruebaCopia.estado(), git: copiaGit.estado() }));
    if (u.pathname === '/api/version') return run(() => versionesGit.estado());
    if (u.pathname === '/api/rota-arreglo') return run(() => arreglos.mira(u.searchParams.get('file')));
    if (u.pathname === '/api/exportar') try { const { b, nombre, n, adjuntos, faltan } = exportar();
      r.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${nombre}"`, 'X-Notas': encodeURIComponent(JSON.stringify({ n, adjuntos, sin: faltan.length, faltan: faltan.slice(0, 5) })), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); return r.end(b);
    } catch (e) { return send(mal(e), { error: e.message }); }
    // El archivo tal cual, para verlo en su propia pestaña: imagen, nota de voz o texto plano, nunca una página que se ejecute
    if (u.pathname === '/api/archivo/crudo') try { const mini = u.searchParams.get('mini') === '1'; const { b, mime } = de((f, i) => mini ? (adjuntos.mini(tareaDe(f).archivos, i) || archivos.lee(tareaDe(f).archivos, i)) : archivos.lee(tareaDe(f).archivos, i));
      r.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' }); return r.end(b);
    } catch (e) { return send(mal(e), { error: e.message }); }
    return send(404, { error: 'no existe' });
  }
  // Escribir solo desde esta misma página
  const foto = q.url === '/api/foto', voz = q.url === '/api/voz', mini = q.url.startsWith('/api/foto-mini'); if (q.method !== 'POST' || !entra.origen(q) || q.headers['content-type'] !== (foto || voz || mini ? 'application/octet-stream' : 'application/json')) return send(403, { error: 'origen' });
  if (cfg.soloLectura) return send(403, { error: 'el tablero está en solo lectura' });
  if (foto) return run(async () => adjuntos.foto(await adjuntos.recibe(q)));
  if (mini) return run(async () => adjuntos.guardaMini(new URL(q.url, 'http://x').searchParams.get('ruta'), await adjuntos.recibe(q, 400000, 'La miniatura')));
  if (voz) return run(async () => adjuntos.voz(await adjuntos.recibe(q, TOPE_VOZ, 'La nota de voz')));
  let b = ''; q.on('data', d => { b += d; if (b.length > 1e6) q.destroy(); });
  q.on('end', () => run(async () => { const j = JSON.parse(b); const caja = idemDe(); const ik = caja.clave(j, q); if (ik) { const ya = caja.lee(ik); if (ya !== undefined) return ya; } const r = await (async () => { if (q.url === '/api/salud') return salud.prueba({ tasks: TASKS, config: cfg.configPath }); if (q.url === '/api/task') return update(j); if (q.url === '/api/iteracion') return iteracion(j); if (q.url === '/api/firma') return firma(j); if (q.url === '/api/archivar') return archivar(j); if (q.url === '/api/text') return text(j); if (q.url === '/api/privada') return privada.pon(j); if (q.url === '/api/notanueva') return adjuntos.nueva(j, cola => text({ file: j.file, cola })); if (q.url === '/api/nota') return adjuntos.guarda(tareaDe(j.file).archivos.find(x => x.id === j.id), j); if (q.url === '/api/contestada') return contestada(j); if (q.url === '/api/guardada') return respuestas.guarda(j); if (q.url === '/api/entrega') return respuestas.cambia(j); if (q.url === '/api/new') return create(j); if (q.url === '/api/renombrar') return renombrar(j); if (q.url === '/api/duplicar') return duplicar(j); if (q.url === '/api/descopiar') return descopiar(j); if (q.url === '/api/volver') return volver(j); if (q.url === '/api/eliminar') return papelera.elimina(j); if (q.url === '/api/restaurar') return papelera.restaura(j); if (q.url === '/api/borrar') return papelera.borra(j); if (q.url === '/api/enviar') return mensaje(j); if (q.url === '/api/permiso') return permisos.pon(j); if (q.url === '/api/frecuente') return frecuentes.pon(j); if (q.url === '/api/filtro') return guardados.pon(j); if (q.url === '/api/buscar') return buscar(); if (q.url === '/api/actualizar') return actualizar(); if (q.url === '/api/volver-version' || q.url === '/api/adelante-version') { const r = await versionesGit.cambia(q.url === '/api/adelante-version' ? 'adelante' : 'atras'); if (r.reinicia) pideReinicio(); return r; } if (q.url === '/api/rota-arreglo') return arreglos.aplica(j.file); if (q.url === '/api/rota-deshace') return arreglos.deshace(j.file); if (q.url === '/api/prueba-copia') return pruebaCopia.haz({ forzar: true }); throw new Bad(404, 'no existe'); })(); if (ik && q.url !== '/api/privada' && q.url !== '/api/salud') caja.pon(ik, r); return r; }));
})).listen(PORT, '127.0.0.1', () => { console.log(`Tablero 3D en http://localhost:${PORT}  (tareas: ${TASKS})${entra.fuera ? `\nTambién en ${entra.fuera}, a través de tailscale serve` : ''}`); copias.haz(); copiaOtra.haz(); pruebaCopia.haz(); copiaGit.haz(); setInterval(() => { copias.haz(); copiaOtra.haz(); pruebaCopia.haz(); copiaGit.haz(); }, 36e5); miraCambios(); });
