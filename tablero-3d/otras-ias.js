// Actividad local de Grok Bot y Cursor. Solo lectura.
// Son archivos internos de cada app: si cambian de formato, esto devuelve [] y el tablero sigue funcionando.
const fs = require('fs'), path = require('path'), os = require('os'), { buscar } = require('./refs.js'), cfg = require('./config.js');
const GROK = path.join(process.env.APPDATA || '', 'Grok Bot', 'sand-client-persistence');
const CURSOR = path.join(os.homedir(), '.cursor', 'projects');
const MIN = 60e3, DAY = 864e5;
const one = (s, n) => String(s || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
function b32(s) { // los nombres de archivo de Grok Bot van en base32
  const A = 'abcdefghijklmnopqrstuvwxyz234567', o = []; let v = 0, n = 0;
  for (const c of s) { const i = A.indexOf(c); if (i < 0) return ''; v = v << 5 | i; n += 5; if (n >= 8) { n -= 8; o.push(v >> n & 255); v &= (1 << n) - 1; } }
  return Buffer.from(o).toString();
}
const JEFES = [cfg.coordinator, 'Grok Bot', 'Grok'].filter(Boolean).map(s => s.toLowerCase()); // el primero que exista coordina
let gc = {};
function grok(now = Date.now()) {
  try {
    const all = fs.readdirSync(GROK).filter(f => f.endsWith('.blob')).map(f => ({ f, n: b32(f.slice(0, -5)) })), R = 'roster.last-roster';
    const f = all.filter(x => x.n.endsWith(R)).map(({ f, n }) => ({ f, n, m: fs.statSync(path.join(GROK, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0]; // la cuenta usada más recientemente
    if (!f) return [];
    if (gc.f !== f.f || gc.m !== f.m) gc = { ...f, rows: JSON.parse(fs.readFileSync(path.join(GROK, f.f), 'utf8')).value.rows };
    // Grupos de la barra lateral de Grok, de la misma cuenta
    let pos = {}; try { const g = all.find(x => x.n === f.n.slice(0, -R.length) + 'sidebar.last-sections'); let i = 0; for (const s of JSON.parse(fs.readFileSync(path.join(GROK, g.f), 'utf8')).value.sections) for (const id of s.agentIds) pos[id] = { group: s.id === '__agents__' ? '' : one(s.name, 40), order: i++ }; } catch {}
    const rows = gc.rows.filter(r => r.id && r.name && !r.isRemovedFromSidebar), es = n => r => one(r.name, 60).toLowerCase() === n, jefe = JEFES.map(n => rows.find(es(n))).find(Boolean);
    return rows.map(r => ({ id: 'grok_' + r.id, ia: 'Grok', orq: r === jefe, group: '', order: 999, ...pos[r.id], title: one(r.name, 60), archived: false, created: r.createdAt, last: r.lastActivityAt || 0,
      recap: r.lastEntry && r.lastEntry.kind === 'text' ? one(r.lastEntry.text, 320) : '', asks: '', ctx: null, working: now - r.lastActivityAt < 10 * MIN }));
  } catch { return []; }
}
const cc = new Map();
function cursor(now = Date.now(), days = 14) {
  const out = [];
  try {
    for (const p of fs.readdirSync(CURSOR)) {
      const d = path.join(CURSOR, p, 'agent-transcripts'); let ids; try { ids = fs.readdirSync(d); } catch { continue; }
      for (const id of ids) {
        const f = path.join(d, id, id + '.jsonl'); let st; try { st = fs.statSync(f); } catch { continue; }
        if (now - st.mtimeMs > days * DAY) continue;
        if (!cc.has(f)) {
          let t = ''; try { const fd = fs.openSync(f, 'r'), b = Buffer.alloc(16384), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
            const s = b.toString('utf8', 0, n), m = /<user_query>(?:\\n|\s)*([\s\S]*?)(?:<\/user_query>|$)/.exec(s) || /"text":"((?:[^"\\]|\\.)*)/.exec(s); t = one(m && m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"'), 60); } catch {}
          cc.set(f, t || 'Chat de Cursor');
        }
        out.push({ id: 'cursor_' + id, ia: 'Cursor', title: cc.get(f), archived: false, created: st.birthtimeMs, last: st.mtimeMs, recap: '', asks: '', ctx: null, working: now - st.mtimeMs < 3 * MIN });
      }
    }
  } catch {}
  return out;
}
// Mensajes de un bot al dueño (no los que se cruzan los bots), del historial reciente que guarda la app
const av = new Map();
function grokAvances(id) {
  try {
    if (!gc.f) grok(); const f = fs.readdirSync(GROK).filter(f => f.endsWith('.blob') && b32(f.slice(0, -5)).endsWith('transcript.replicas.' + id)).map(f => ({ f, m: fs.statSync(path.join(GROK, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0];
    if (!f) return []; const hit = av.get(id); if (hit && hit.m === f.m) return hit.l;
    const l = JSON.parse(fs.readFileSync(path.join(GROK, f.f), 'utf8')).value.entries.filter(e => e.kind === 'send-message' && e.message && e.message.type === 'text').map(e => ({ t: e.timestampMs, text: one(e.message.content, 400), r: buscar(e.message.content) })).filter(e => e.text);
    av.set(id, { m: f.m, l }); return l;
  } catch { return []; }
}
module.exports = { grok, cursor, grokAvances, GROK, CURSOR, b32 };
