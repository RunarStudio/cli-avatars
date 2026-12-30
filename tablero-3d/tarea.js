// Firma de las IAs en el Tablero 3D. Uso:
//   node tarea.js lista [Claude|Cursor|Grok] [--tasks <dir>] [--config <file>]
//   node tarea.js empezar <Claude|Cursor|Grok> "<título>" [--bot <nombre>] [--next "<paso>"] [--criterio "<qué hace falta>"] [--puente Claude]
//   node tarea.js soltar  <Claude|Cursor|Grok> "<título>" [--toca <persona>] [--status active|waiting|parked|done] [--next "<paso>"] [--criterio "<qué hace falta>"] [--prueba] [--nota "<texto>"]
//   node tarea.js nueva   <Claude|Cursor|Grok> "<título>" [--bot <nombre>] [--next "<paso>"] [--criterio "<qué hace falta>"] [--priority high|medium|low] [--puente Claude] [--permanente] [--repite weekdays|times_per_week|every_n_days] [--weekdays 1,3,5] [--times-per-week 3] [--every-n-days 4]
//   node tarea.js preguntar <Claude|Cursor|Grok> "<título>" "<pregunta>" [--recomendada "<respuesta>"] [--otras "<respuesta> | <respuesta>"] [--bot <nombre>]
//   node tarea.js respuestas <Claude|Cursor|Grok> ["<título>"] [--bot <nombre>]
//   node tarea.js permanente <Claude|Cursor|Grok> "<título>" [--repite weekdays|times_per_week|every_n_days] [--weekdays 1,3,5] [--times-per-week 3] [--every-n-days 4] [--quita]
//   node tarea.js hecha   <Claude|Cursor|Grok> "<título>" [--nota "<texto>"] [--bot <nombre>]
//   node tarea.js ordenes <Claude|Cursor|Grok> [<archivo.json>] [--bot <nombre>]   varias de las de arriba en una lista JSON, del archivo o por la entrada: ver ordenes.js
//   node tarea.js errores   los errores del servidor, sin títulos, rutas ni claves: el mismo informe de «Ajustes»
// «respuestas» te da lo que te contestaron desde el móvil y lo apunta como recogido: sale una sola vez.
// «lista» con tu nombre apunta que la has leído: el tablero lo enseña. Sin él funciona igual.
// En lugar del título vale "id:xxxx", el campo «id» de su nota: no cambia aunque la tarea cambie de nombre.
// Repetir "empezar" renueva la señal: a las 4 h sin renovar, la caja deja de brillar.
// --json, en cualquiera: un objeto JSON en la salida y nada más, también si hay un error ({"ok":false,"error":…}, código 1).
// --puente Claude: solo Grok, mientras dirige a un Claude. Dura lo que la firma; repetir "empezar" sin él lo quita.
const fs = require('fs'), path = require('path'), { TASKS, IAS, parse, update, create, stamp, equipo, OWNER, papelera, entregas, iteracion, text, listNotes, leeNota, ensaya, errores } = require('./server.js'), otras = require('./otras-ias.js'), { igual: n, antiguos } = require('./nombres.js'), { lee, frase } = require('./cabecera.js'), { LIMITE } = require('./firmas.js'), { apunta } = require('./lecturas.js'), { crean } = require('./permisos.js'), dependencias = require('./dependencias.js'), { espera, suya } = require('./entregas.js'), permanentes = require('./permanentes.js'), ident = require('./ident.js'), lista = require('./ordenes.js');
const json = process.argv.includes('--json'), a = process.argv.slice(2).filter(x => x !== '--json'), pos = []; let opt = {};
for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); opt[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : '1'; } else pos.push(a[i]);
let [cmd, who, title, pregunta] = pos; const die = m => { throw new Error(m); };
// Lo que dice la orden: sus líneas y, con --json, sus datos. Sale todo junto al final
let L = [], R = {}; const di = s => { L.push(s); }, dato = fn => { if (json) Object.assign(R, fn()); }, suma = (k, x) => (R[k] ??= []).push(x), ojo = s => { di(s); suma('avisos', s); };
const all = () => { try { return listNotes().filter(f => f.endsWith('.md')).map(f => ({ f, t: f.slice(0, -3), ...(parse(leeNota(f)) || {}) })).filter(x => x.o && x.o.type === 'task'); } catch { return []; } };
const enPapelera = q => { const x = papelera.busca(q); if (x) die(`«${x.title}» está en la papelera del tablero: la eliminó ${OWNER}. No la crees otra vez; si hace falta, pregúntale.`); };
function porId(id) {
  const m = all().filter(x => ident.es(x.o, id)); if (!m.length) enPapelera('id:' + id);
  if (m.length !== 1) die(m.length ? `hay ${m.length} notas con id:${id}, copiadas a mano: ${m.map(x => x.t).join(' | ')}. Quita la línea «id» de la copia` : `no hay ninguna tarea con id:${id}. Mira la lista`);
  return m[0];
}
function find(q) {
  const id = ident.pide(q); if (id) return porId(id);
  const l = all(), con = f => l.filter(f), son = (x, f) => [x.t, ...antiguos(x.o)].some(f), exacta = [x => n(x.t) === n(q), x => son(x, t => n(t) === n(q))].map(con).find(r => r.length);
  if (!exacta) enPapelera(q);
  const m = exacta || con(x => son(x, t => n(t).includes(n(q))));
  const rota = !m.length && lee(path.join(TASKS, q.replace(/[\\/]/g, ' ') + '.md')).mal; if (rota) die(`«${q}»: ${frase(rota)}`);
  if (m.length !== 1) die(m.length ? 'hay varias: ' + m.map(x => x.t).join(' | ') : 'no existe «' + q + '». Mira la lista o usa "nueva".');
  if (!n(m[0].t).includes(n(q))) ojo(`«${q}» se llama ahora «${m[0].t}»: ${path.join(TASKS, m[0].f)}`);
  return m[0];
}
// Lo que esa tarea espera y aún no está hecho
function esperas(l = all()) {
  const m = dependencias.mira(l.map(({ f, t, o }) => ({ file: f, title: t, status: o.status, o }))), ia = new Map(l.map(x => [x.f, x.o.ia]));
  return x => { const c = x.o.espera && x.o.status !== 'done' && m.circulo(x.f); return { circulo: c ? dependencias.frase(c) : '', l: x.o.status === 'done' ? [] : m.de(x.o.espera).filter(d => d.f && m.estado(d.f) === 'abierta').map(d => ({ t: m.titulo(d.f), ia: ia.get(d.f) })) }; };
}
// Una tarea para --json: su id, su nombre y lo que enseña «lista». Vacío es ''
const cual = x => ({ id: x.o.id || '', title: x.t, file: x.f });
function ficha(x, de) {
  const { o } = x, e = o.status !== 'done' ? de(x) : { l: [] }, v = permanentes.es(o) ? permanentes.vista(o) : null, campos = ks => Object.fromEntries(ks.map(k => [k, o[k] || '']));
  return { ...cual(x), ...campos(['status', 'toca', 'priority', 'next', 'ia', 'ia_bot', 'ia_desde', 'puente']), equipo: equipo(o.equipo).map(({ ia, puente }) => ({ ia, puente })), espera: e.l.map(d => d.t), en_circulo: !!e.circulo, permanente: v && { cuando: v.badge, proxima: v.proxima, racha: v.racha, veces: v.veces } };
}
// La tarea como ha quedado
const queda = f => dato(() => { const l = all(), x = l.find(x => x.f === f); return x && { tarea: ficha(x, esperas(l)) }; });
const pick = (...ks) => Object.fromEntries(ks.filter(k => opt[k] !== undefined).map(k => [k, opt[k]]));
const flag = (...ks) => ks.map(k => opt[k] ?? opt[k.replace(/-/g, '_')]).find(v => v !== undefined);
function programaCli() {
  const quita = 'quita' in opt; if (quita) return { permanente: '' };
  const set = { permanente: '1' };
  const repite = flag('repite'); if (repite) set.repite = String(repite).replace(/-/g, '_');
  const weekdays = flag('weekdays'); if (weekdays) set.weekdays = weekdays;
  const veces = flag('times-per-week', 'times_per_week'); if (veces) set.times_per_week = veces;
  const cada = flag('every-n-days', 'every_n_days'); if (cada) set.every_n_days = cada;
  if (!set.repite) {
    if (set.weekdays) set.repite = 'weekdays';
    else if (set.times_per_week) set.repite = 'times_per_week';
    else if (set.every_n_days) set.repite = 'every_n_days';
  }
  if (!set.repite) die('indica --repite weekdays, times_per_week o every_n_days');
  return set;
}
function lineaPerm(o) {
  if (!permanentes.es(o)) return '';
  const v = permanentes.vista(o); return `permanente: ${v.badge} · ${v.cuando} · racha ${v.racha} · ${v.veces} veces`;
}
// Deja una pregunta en la nota. Una de otra IA sin contestar no se pisa.
function preguntar(x, ia) {
  const una = s => String(s || '').replace(/\s+/g, ' ').trim(), low = s => una(s).toLowerCase(), q = una(pregunta), b = ia === 'Grok' && opt.bot && otras.grok().find(b => low(b.title) === low(opt.bot)), de = b ? b.id : ia;
  if (!q || q.length > 600) die('escribe la pregunta detrás del título, en 600 caracteres como mucho');
  if (/\|/.test(opt.recomendada || '')) die('solo una respuesta puede ser la recomendada');
  const l = [opt.recomendada && una(opt.recomendada) + ' (recomendada)', ...una(opt.otras).split('|').map(una)].filter(Boolean);
  if (l.length > 5 || l.join(' | ').length > 600) die('como mucho 5 respuestas, y 600 caracteres entre todas');
  const [antes] = x.o.pregunta ? equipo(x.o.pregunta_de) : [];
  if (x.o.pregunta && (!antes || antes.id !== de)) die(`ya hay una pregunta sin contestar${antes ? ' de ' + antes.ia : ''}: «${x.o.pregunta}»`);
  update({ file: x.f, set: { pregunta: q, respuestas: l.join(' | '), pregunta_de: de + '@' + stamp() }, expect: { pregunta: x.o.pregunta || '' } });
  queda(x.f); di(`pregunta en: ${x.t}\nSi te contesta desde el móvil, la respuesta te espera aquí: node tarea.js respuestas ${ia} "${x.t}"${opt.bot ? ` --bot "${opt.bot}"` : ''}`);
}
// Las respuestas que te esperan en esas tareas, y con qué orden se recogen
function avisa(l, ia) {
  for (const x of l) for (const bot of new Set(espera(x.o, ia).map(e => e.bot || ''))) { suma('te_esperan', { ...cual(x), bot }); di(`TE ESPERA UNA RESPUESTA en «${x.t}»${bot && ` (para «${bot}»)`}: node tarea.js respuestas ${ia} "${x.t}"${bot && ` --bot "${bot}"`}`); }
}
function respuestas(ia) {
  const l = title ? [find(title)] : all(), bot = opt.bot || ''; let n = 0; R.respuestas = [];
  for (const x of l) {
    const r = espera(x.o, ia).some(e => suya(e, ia, bot)) ? entregas.recoge(x.f, ia, bot) : []; n += r.length; if (!r.length) continue;
    di(`«${x.t}» · ${path.join(TASKS, x.f)}`); for (const e of r) suma('respuestas', { ...cual(x), pregunta: e.q || '', de: e.de || '', para: e.l, respuesta: e.s, hora: stamp(new Date(e.t)) });
    for (const e of r) di(`${e.q ? `${e.de ? 'Pregunta de ' + e.de : 'Pregunta'}: «${e.q}»\nRespuesta` : 'Mensaje'} de ${OWNER}, ${stamp(new Date(e.t)).replace('T', ' ')}, para ${e.l}: ${e.s}`);
    if (r.length > 1) di('Van en orden: si dos se contradicen, vale la última.');
  }
  if (n) di('Recogido: el tablero ya lo dice y no volverá a salir.');
  const otras = l.map(x => ({ ...x, o: { entregas: JSON.stringify(espera(x.o, ia).filter(e => !suya(e, ia, bot))) } })); avisa(otras, ia);
  if (!n && !otras.some(x => espera(x.o, ia).length)) di(`No hay respuestas esperando a ${ia}.`);
}
// Varias de una vez: se ensayan todas y, si una no vale, no se escribe nada. Si luego falla una escritura, para ahí y dice qué quedó hecho
function ordenes() {
  const l = lista.lee(title, opt.bot), texto = [], hechas = [], cual = (x, i) => ({ n: i + 1, orden: x.cmd, tarea: x.title }); let i, escribe = false, e;
  const haz = hecha => { for (i = 0; i < l.length; i++) { ({ cmd, title, pregunta, opt } = l[i]); L = []; R = {}; main(); hecha(); } };
  try { ensaya(() => haz(() => {})); escribe = true; haz(() => { texto.push(`${i + 1}. ${L.join('\n').replace(/\n/g, '\n   ')}`); hechas.push({ ...cual(l[i], i), ...R }); }); } catch (x) { e = x; }
  cmd = 'ordenes'; L = texto; R = { hechas }; if (!e) return;
  const medias = escribe && !!e.medias, faltan = l.map(cual).slice(escribe ? i + medias : 0); Object.assign(R, { fallo: { ...cual(l[i], i), error: e.message, a_medias: medias }, sin_hacer: faltan });
  die(`orden ${i + 1} de ${l.length}, ${l[i].cmd} «${l[i].title}»: ${e.message.replace(/\.$/, '')}. ${escribe ? `${medias ? `La ${i + 1} está a medias: soltada, pero sin su nota. ` : ''}Hechas: ${hechas.map(x => x.n).join(', ') || 'ninguna'}. Sin hacer: ${faltan.map(x => x.n).join(', ') || 'ninguna'}` : 'No se ha escrito nada'}`);
}
// La nota del cierre va en otra escritura: si falla, lo demás ya está hecho
const apostilla = (file, add) => { try { text({ file, add }); } catch (e) { throw Object.assign(e, { medias: true }); } };
function main() {
  if (cmd === 'lista') { const yo = IAS.find(x => x.toLowerCase() === String(who).toLowerCase()); if (yo) apunta(yo); else if (who) { const s = `No conozco a «${who}»: tu lectura no queda apuntada. Usa ${IAS.join(', ')}.`; if (json) suma('avisos', s); else console.error(s); } const l = all(), de = esperas(l); dato(() => ({ tareas: l.filter(x => x.o.status !== 'done').map(x => ficha(x, de)) })); for (const { f, t, o } of l) if (o.status !== 'done') { const e = de({ f, o }); di([t, o.status, 'toca: ' + o.toca, o.priority, o.ia ? `IA: ${o.ia}${o.ia_bot ? ' · ' + o.ia_bot : ''} desde ${o.ia_desde}${o.puente ? ', dirige a ' + o.puente : ''}` : 'sin IA', o.equipo ? 'equipo: ' + equipo(o.equipo).map(m => m.ia + (m.puente && ' (dirige a ' + m.puente + ')')).join(', ') : '', ...(e.l.length ? ['espera a: ' + e.l.map(d => `«${d.t}»`).join(', ') + (e.circulo && ' (en círculo)')] : []), lineaPerm(o), o.next || ''].filter(Boolean).join(' | ')); } if (yo) avisa(l, yo); return; }
  if (cmd === 'errores') { dato(() => ({ errores: errores.lista() })); return di(errores.informe().trimEnd()); }
  if (!['empezar', 'soltar', 'nueva', 'preguntar', 'respuestas', 'permanente', 'hecha', 'ordenes'].includes(cmd)) die('usa lista, empezar, soltar, nueva, preguntar, respuestas, permanente, hecha, ordenes o errores');
  const ia = IAS.find(x => x.toLowerCase() === String(who).toLowerCase()); if (!ia) die('la IA debe ser ' + IAS.join(', ')); if (cmd === 'respuestas') return respuestas(ia); if (cmd === 'ordenes') return ordenes(); if (!title) die('falta el título');
  const por = { ia, bot: opt.bot || '' }, puente = 'puente' in opt ? 'Claude' : ''; if (puente && (ia !== 'Grok' || String(opt.puente).toLowerCase() !== 'claude')) die('--puente es para un Grok que dirige a Claude: --puente Claude');
  if (cmd === 'nueva' && !crean()[ia]) die(`${ia} no puede crear tareas: ${OWNER} lo ha apagado en «Ajustes». No la crees de otra forma. Puedes pedírsela en tu chat, o en una tarea tuya: node tarea.js preguntar ${ia} "<tu tarea>" "¿Creas la tarea «${title}»?"`);
  if (cmd === 'nueva') { const extra = ('permanente' in opt || opt.repite || opt.weekdays || flag('times-per-week') || flag('every-n-days')) ? programaCli() : {}; const r = create({ title, set: { status: 'active', toca: ia, ia, ia_desde: stamp(), ia_bot: opt.bot || '', puente, ...pick('next', 'priority', 'criterio'), ...extra } }, por); queda(r.file); di('creada: ' + r.file); return; }
  const x = find(title);
  if (cmd === 'permanente') { const set = programaCli(); update({ file: x.f, set }, por); const o = parse(fs.readFileSync(path.join(TASKS, x.f), 'utf8')).o; queda(x.f); di((permanentes.es(o) ? 'permanente: ' : 'ya no es permanente: ') + x.t + (permanentes.es(o) ? '\n' + lineaPerm(o) : '')); return; }
  if (cmd === 'hecha') { const r = iteracion({ file: x.f, nota: opt.nota || '', por: ia + (opt.bot && ' · ' + opt.bot) }, por); queda(x.f); di(`hecha esta vez: ${x.t}\npróxima: ${r.proxima} · racha ${r.racha} · ${r.veces} veces`); return; }
  if (cmd === 'soltar' && permanentes.es(x.o) && (opt.status === 'done' || pick('status').status === 'done')) die('una tarea permanente no pasa a «Hecho»: usa node tarea.js hecha ' + ia + ' "' + x.t + '"');
  const pende = cmd === 'empezar' ? esperas()(x) : { l: [] };
  if (pende.l.length) ojo(`OJO: «${x.t}» espera a ${pende.l.map(d => `«${d.t}»` + (d.ia ? ` (la lleva ${d.ia})` : '')).join(', ')}, sin terminar.${pende.circulo ? ` Se esperan en círculo: ${pende.circulo}.` : ''} Firmas igual, pero haz solo lo que no dependa de eso, o pregunta a ${OWNER}.`);
  if (cmd === 'empezar') avisa([x], ia);
  if (cmd === 'preguntar') return preguntar(x, ia);
  // Si el dueño añadió esta IA al equipo de la tarea, firma su hueco y no toca a la principal.
  const team = equipo(x.o.equipo), bots = ia === 'Grok' ? otras.grok() : [], low = s => String(s || '').toLowerCase().trim(), bot = opt.bot && bots.find(b => low(b.title) === low(opt.bot)), boss = bots.find(b => b.orq);
  const main = x.o.ia || (/^grok_/.test(x.o.chat) ? 'Grok' : /^cursor_/.test(x.o.chat) ? 'Cursor' : x.o.chat ? 'Claude' : ''), mainBot = main === ia && (ia !== 'Grok' || !opt.bot || low(x.o.ia_bot) === low(opt.bot) || (bot && x.o.chat === bot.id));
  const me = mainBot ? null : team.find(m => m.ia === ia && (ia !== 'Grok' || (bot && m.id === bot.id))) || team.find(m => m.ia === ia && (m.id === ia || (boss && m.id === boss.id)));
  if (me) {
    if (cmd === 'empezar') { me.firma = stamp(); me.puente = puente; if (bot && !team.some(m => m.id === bot.id)) me.id = bot.id; } else me.firma = '';
    const extra = cmd === 'soltar' && 'prueba' in opt ? { prueba: '1' } : {};
    update({ file: x.f, set: { equipo: team.map(m => m.id + (m.firma ? '@' + m.firma + (m.puente && '>' + m.puente) : '')).join(' '), ...(cmd === 'empezar' ? { ...(x.o.archivada && { status: 'active' }), ...pick('next', 'criterio') } : { ...pick('toca', 'status', 'next', 'criterio'), ...extra }) }, expect: { equipo: x.o.equipo || '' } }, por);
    if (cmd === 'soltar' && opt.nota) { const n = String(opt.nota).replace(/\s+/g, ' ').trim().slice(0, 200); if (n) apostilla(x.f, ((opt.status === 'done') ? 'Cierre: ' : '') + n); }
    queda(x.f); di((cmd === 'empezar' ? 'firmada en equipo: ' : 'soltada: ') + x.t); return;
  }
  if (x.o.ia && x.o.ia_desde && x.o.ia !== ia && Date.now() - new Date(x.o.ia_desde) < LIMITE) die(`la tiene ${x.o.ia} desde ${x.o.ia_desde}. Pregunta a ${OWNER}: puede añadirte al equipo desde el tablero.`);
  const set = cmd === 'empezar' ? { status: 'active', toca: ia, ia, ia_desde: stamp(), ia_bot: opt.bot || '', puente, ...pick('next', 'criterio') } : { ia: '', ...pick('toca', 'status', 'next', 'criterio') };
  if (cmd === 'soltar' && 'prueba' in opt) set.prueba = '1';
  update({ file: x.f, set, expect: { status: x.o.status || '', toca: x.o.toca || '', ia: x.o.ia || '' } }, por);
  if (cmd === 'soltar' && opt.nota) { const n = String(opt.nota).replace(/\s+/g, ' ').trim().slice(0, 200); if (n) apostilla(x.f, ((set.status === 'done' || x.o.status === 'done') ? 'Cierre: ' : '') + n); }
  queda(x.f); di((cmd === 'empezar' ? 'firmada: ' : 'soltada: ') + x.t);
}
let mal; try { main(); } catch (e) { mal = e.message; process.exitCode = 1; }
if (json) console.log(JSON.stringify({ ok: mal === undefined, ...(mal !== undefined && { error: mal }), orden: cmd || '', ...R }));
else { if (L.length) console.log(L.join('\n')); if (mal !== undefined) console.error('ERROR: ' + mal); }
