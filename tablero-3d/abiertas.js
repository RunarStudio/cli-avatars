// Preguntas sin contestar: la que una IA dejó en la nota y la ventana de opciones abierta en un chat de Claude. Solo lectura.
const fs = require('fs');
const REC = /\s*\((?:recommended|recomendad[oa])\)\s*$/i, MAX = 5;
const opcion = s => ({ t: String(s).replace(REC, '').trim(), rec: REC.test(s) });
// La recomendada va delante; si nadie recomienda, no hay ninguna
const orden = l => { const o = l.filter(x => x.t).slice(0, MAX), i = o.findIndex(x => x.rec); return i < 0 ? o : [o[i], ...o.filter((_, n) => n !== i).map(x => ({ ...x, rec: false }))]; };
const respuestas = s => orden(String(s || '').split('|').map(opcion));

const cache = new Map();
// Última llamada a AskUserQuestion sin resultado. Si el chat siguió después, ya no está abierta.
function dialogo(f, m) {
  const hit = cache.get(f); if (hit && hit.m === m) return hit.v;
  let v = null;
  try {
    const n = Math.min(1 << 18, fs.statSync(f).size), b = Buffer.alloc(n), fd = fs.openSync(f, 'r');
    fs.readSync(fd, b, 0, n, fs.fstatSync(fd).size - n); fs.closeSync(fd);
    const s = b.toString('utf8');
    if (s.includes('"AskUserQuestion"')) for (const l of s.split('\n')) {
      let j; try { j = JSON.parse(l); } catch { continue; }
      if (j.isSidechain || !j.message) continue;
      const c = Array.isArray(j.message.content) ? j.message.content : [], ask = c.find(x => x.type === 'tool_use' && x.name === 'AskUserQuestion');
      if (ask) { const q = (ask.input && ask.input.questions) || [], p = q[0]; v = p && p.question ? { id: ask.id, msg: j.message.id, texto: String(p.question), t: +new Date(j.timestamp) || 0, ops: orden((p.options || []).map(o => ({ ...opcion(o.label), d: String(o.description || '') }))), mas: q.length - 1, varias: !!p.multiSelect } : null; }
      else if (v && (c.some(x => x.type === 'tool_result' && x.tool_use_id === v.id) || (j.type === 'assistant' ? j.message.id !== v.msg : !j.isMeta && !c.some(x => x.type === 'tool_result')))) v = null;
    }
  } catch { v = null; }
  cache.set(f, { m, v }); return v;
}
module.exports = { dialogo, respuestas, MAX };
