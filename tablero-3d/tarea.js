// Firma de las IAs en el Tablero 3D. Uso:
//   node tarea.js lista [--tasks <dir>] [--config <file>]
//   node tarea.js empezar <Claude|Cursor|Grok> "<título>" [--bot <nombre>] [--next "<paso>"]
//   node tarea.js soltar  <Claude|Cursor|Grok> "<título>" [--toca <persona>] [--status active|waiting|parked|done] [--next "<paso>"]
//   node tarea.js nueva   <Claude|Cursor|Grok> "<título>" [--bot <nombre>] [--next "<paso>"] [--priority high|medium|low]
// Repetir "empezar" renueva la señal: a las 4 h sin renovar, la caja deja de brillar.
const fs = require('fs'), path = require('path'), { TASKS, IAS, parse, update, create, stamp, equipo, OWNER } = require('./server.js'), otras = require('./otras-ias.js');
const a = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? opt[a[i].slice(2)] = a[++i] : pos.push(a[i]);
const [cmd, who, title] = pos, die = m => { console.error('ERROR: ' + m); process.exit(1); };
const all = () => { try { return fs.readdirSync(TASKS).filter(f => f.endsWith('.md')).map(f => ({ f, t: f.slice(0, -3), ...(parse(fs.readFileSync(path.join(TASKS, f), 'utf8')) || {}) })).filter(x => x.o && x.o.type === 'task'); } catch { return []; } };
function find(q) {
  const n = s => s.toLowerCase().normalize('NFC').trim(), l = all(), e = l.filter(x => n(x.t) === n(q)), m = e.length ? e : l.filter(x => n(x.t).includes(n(q)));
  if (m.length !== 1) die(m.length ? 'hay varias: ' + m.map(x => x.t).join(' | ') : 'no existe «' + q + '». Mira la lista o usa "nueva".');
  return m[0];
}
const pick = (...ks) => Object.fromEntries(ks.filter(k => opt[k] !== undefined).map(k => [k, opt[k]]));
function main() {
  if (cmd === 'lista') { for (const { t, o } of all()) if (o.status !== 'done') console.log([t, o.status, 'toca: ' + o.toca, o.priority, o.ia ? `IA: ${o.ia}${o.ia_bot ? ' · ' + o.ia_bot : ''} desde ${o.ia_desde}` : 'sin IA', o.equipo ? 'equipo: ' + equipo(o.equipo).map(m => m.ia).join(', ') : '', o.next || ''].join(' | ')); return; }
  if (!['empezar', 'soltar', 'nueva'].includes(cmd)) die('usa lista, empezar, soltar o nueva');
  const ia = IAS.find(x => x.toLowerCase() === String(who).toLowerCase()); if (!ia) die('la IA debe ser ' + IAS.join(', ')); if (!title) die('falta el título');
  if (cmd === 'nueva') { const r = create({ title, set: { status: 'active', toca: ia, ia, ia_desde: stamp(), ia_bot: opt.bot || '', ...pick('next', 'priority') } }); console.log('creada: ' + r.file); return; }
  const x = find(title);
  // Si el dueño añadió esta IA al equipo de la tarea, firma su hueco y no toca a la principal.
  const team = equipo(x.o.equipo), bots = ia === 'Grok' ? otras.grok() : [], low = s => String(s || '').toLowerCase().trim(), bot = opt.bot && bots.find(b => low(b.title) === low(opt.bot)), boss = bots.find(b => b.orq);
  const main = x.o.ia || (/^grok_/.test(x.o.chat) ? 'Grok' : /^cursor_/.test(x.o.chat) ? 'Cursor' : x.o.chat ? 'Claude' : ''), mainBot = main === ia && (ia !== 'Grok' || !opt.bot || low(x.o.ia_bot) === low(opt.bot) || (bot && x.o.chat === bot.id));
  const me = mainBot ? null : team.find(m => m.ia === ia && (ia !== 'Grok' || (bot && m.id === bot.id))) || team.find(m => m.ia === ia && (m.id === ia || (boss && m.id === boss.id)));
  if (me) {
    if (cmd === 'empezar') { me.firma = stamp(); if (bot && !team.some(m => m.id === bot.id)) me.id = bot.id; } else me.firma = '';
    update({ file: x.f, set: { equipo: team.map(m => m.id + (m.firma ? '@' + m.firma : '')).join(' '), ...(cmd === 'empezar' ? pick('next') : pick('toca', 'status', 'next')) }, expect: { equipo: x.o.equipo || '' } });
    console.log((cmd === 'empezar' ? 'firmada en equipo: ' : 'soltada: ') + x.t); return;
  }
  if (x.o.ia && x.o.ia_desde && x.o.ia !== ia && Date.now() - new Date(x.o.ia_desde) < 4 * 36e5) die(`la tiene ${x.o.ia} desde ${x.o.ia_desde}. Pregunta a ${OWNER}: puede añadirte al equipo desde el tablero.`);
  const set = cmd === 'empezar' ? { status: 'active', toca: ia, ia, ia_desde: stamp(), ia_bot: opt.bot || '', ...pick('next') } : { ia: '', ...pick('toca', 'status', 'next') };
  update({ file: x.f, set, expect: { status: x.o.status || '', toca: x.o.toca || '', ia: x.o.ia || '' } });
  console.log((cmd === 'empezar' ? 'firmada: ' : 'soltada: ') + x.t);
}
try { main(); } catch (e) { die(e.message); }
