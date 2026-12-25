// A qué otras tareas espera una tarea: el campo «espera» de su nota, con enlaces [[Título]]. Lo leen el servidor y tarea.js.
const marcas = require('./marcas.js'), { igual, antiguos } = require('./nombres.js');
const TOPE = 20;
const enlaces = s => [...s.matchAll(/(['"]?)\[\[\s*([^\[\]|#]+)/g)].map(([, q, n]) => (q === "'" ? n.replace(/''/g, "'") : n).trim().replace(/\.md$/i, '').replace(/^.*\//, '')).filter(Boolean);
// Una línea de la nota. Sin corchetes, lo escrito es el nombre
function lee(s) { const v = marcas.parte(s).v, l = enlaces(v), solo = v.replace(/^["'[\s]+|["'\],\s]+$/g, ''); return l.length ? l : solo ? [solo] : []; }
const junta = l => l.filter((n, i) => l.findIndex(x => igual(x) === igual(n)) === i).map(n => `[[${n}]]`).join(' ');
const escribe = v => ' ' + JSON.stringify(enlaces(v).map(n => `[[${n}]]`)).replace(/","/g, '", "');

// l: todas las tareas, { file, title, status, o }. Busca por nombre y, si no la hay, por el único que se llamó así
function mira(l) {
  const por = new Map(), antes = new Map(), de = new Map(l.map(t => [t.file, t]));
  for (const t of l) { const k = igual(t.title); if (!por.has(k)) por.set(k, t.file); for (const a of new Set(antiguos(t.o).map(igual))) antes.set(a, antes.has(a) ? '' : t.file); }
  const busca = n => por.get(igual(n)) || antes.get(igual(n)) || '', grafo = new Map(l.filter(t => t.o.espera).map(t => [t.file, enlaces(t.o.espera).map(busca).filter(Boolean)]));
  // El camino más corto de una a otra siguiendo a quién espera cada una
  function camino(a, b) {
    const vino = new Map([[a, '']]);
    for (const x of vino.keys()) { if (x === b) { const p = []; for (let y = b; y; y = vino.get(y)) p.unshift(y); return p; } for (const y of grafo.get(x) || []) if (!vino.has(y)) vino.set(y, x); }
    return null;
  }
  const titulo = f => de.get(f).title;
  function circulo(f) { let r = null; for (const d of grafo.get(f) || []) { const p = camino(d, f); if (p && (!r || p.length < r.length)) r = p; } return r && [f, ...r.slice(0, -1)].map(titulo); }
  return { busca, camino, circulo, titulo, estado: f => de.get(f).status === 'done' ? 'hecha' : 'abierta', de: s => enlaces(s || '').map(n => ({ n, f: busca(n) })) };
}
const frase = l => { const p = l.map((t, i) => `«${t}» espera a «${l[(i + 1) % l.length]}»`); return p.length > 1 ? p.slice(0, -1).join(', ') + ' y ' + p.at(-1) : p[0]; };

// Lo nuevo no puede cerrar un círculo; uno que ya estuviera se puede ir deshaciendo
function valida(l, file, antes, nueva, Bad) {
  const m = mira(l), ya = new Set(m.de(antes).map(x => x.f));
  for (const { f } of m.de(nueva)) {
    if (!f || ya.has(f)) continue; if (f === file) throw new Bad(422, 'una tarea no puede esperar a sí misma');
    const p = m.camino(f, file); if (p) throw new Bad(422, `se esperarían en círculo: ${frase([file, ...p.slice(0, -1)].map(m.titulo))}`);
  }
}
function limpia(s, Bad) { const v = junta(enlaces(s)); if (s.length > TOPE * 200 || enlaces(v).length > TOPE) throw new Bad(400, `una tarea puede esperar a ${TOPE} como mucho`); return v; }
module.exports = { lee, junta, escribe, limpia, mira, valida, frase };
