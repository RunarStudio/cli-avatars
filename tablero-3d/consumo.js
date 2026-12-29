// Cuánto Claude consume cada tarjeta. El registro (sesión → tarjeta) es local y vive fuera del repo.
// node consumo.js asociar <session_id> "<título exacto>" [--desde ISO] [--hasta ISO]
// node consumo.js lista
const fs = require('fs'), path = require('path'), os = require('os');

const SESION = /^[\w-]+$/;

function leeRegistro(file) {
  let txt; try { txt = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const l = JSON.parse(txt.replace(/^\uFEFF/, '')).asociaciones;
  if (!Array.isArray(l)) throw new Error('El registro de consumo no tiene la lista «asociaciones»');
  return l;
}

const fecha = (s, cual) => { if (!s) return ''; if (Number.isNaN(Date.parse(s))) throw new Error(`--${cual} no es una fecha ISO: ${s}`); return new Date(s).toISOString(); };

// La misma sesión, tarjeta y «desde» es el mismo tramo: repetirlo lo cambia (así se le pone «hasta»)
function asociar(file, { sesion, titulo, desde, hasta }) {
  if (!SESION.test(sesion || '')) throw new Error('El id de sesión solo lleva letras, números y guiones');
  titulo = String(titulo || '').trim(); if (!titulo) throw new Error('Falta el título de la tarjeta');
  const a = { sesion, titulo, desde: fecha(desde, 'desde'), hasta: fecha(hasta, 'hasta') };
  if (a.desde && a.hasta && a.hasta <= a.desde) throw new Error('--hasta tiene que ser posterior a --desde');
  const l = leeRegistro(file), i = l.findIndex(x => x.sesion === sesion && x.titulo === titulo && (x.desde || '') === a.desde);
  if (i < 0) l.push(a); else l[i] = a;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp-tablero', JSON.stringify({ asociaciones: l }, null, 2) + '\n'); fs.renameSync(file + '.tmp-tablero', file);
  return a;
}

/* ---------- lectura de los historiales ---------- */
const cache = new Map(); // por archivo: hasta dónde se leyó y sus mensajes

function lee(f) {
  let st; try { st = fs.statSync(f); } catch { cache.delete(f); return null; }
  let c = cache.get(f);
  if (c && c.size === st.size && c.mtime === st.mtimeMs) return c;
  // Solo lo nuevo; si no ha crecido, se ha reescrito y se lee entero
  if (!c || st.size <= c.size) cache.set(f, c = { pos: 0, m: new Map(), ctx: null, ctxT: 0 });
  if (st.size > c.pos) {
    const b = Buffer.alloc(st.size - c.pos), fd = fs.openSync(f, 'r');
    try { fs.readSync(fd, b, 0, b.length, c.pos); } finally { fs.closeSync(fd); }
    const fin = b.lastIndexOf(10) + 1; c.pos += fin; // una línea a medio escribir se lee la próxima vez
    for (let i = 0; i < fin;) {
      const n = b.indexOf(10, i), linea = b.subarray(i, n); i = n + 1;
      if (linea.indexOf('"usage"') < 0) continue;
      let o; try { o = JSON.parse(linea.toString('utf8')); } catch { continue; }
      const u = o.type === 'assistant' && o.message?.usage, id = u && (o.message.id || o.uuid);
      if (!id) continue;
      const x = { t: Date.parse(o.timestamp) || 0, modelo: o.message.model || 'desconocido', salida: u.output_tokens || 0, entrada: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), lectura: u.cache_read_input_tokens || 0 };
      mezcla(c.m, id, x);
      const ctx = x.entrada + x.lectura;
      if (ctx && !o.isSidechain) { c.ctx = ctx; c.ctxT = x.t; }
    }
  }
  c.size = st.size; c.mtime = st.mtimeMs;
  return c;
}

// Un mensaje ocupa varias líneas (y puede repetirse en otra sesión): vale una vez, con la cifra más alta
function mezcla(m, id, x) {
  const y = m.get(id);
  if (!y) return m.set(id, { ...x });
  for (const k of ['salida', 'entrada', 'lectura']) y[k] = Math.max(y[k], x[k]);
  if (x.t && (!y.t || x.t < y.t)) y.t = x.t;
}

function jsonl(d, hondo = 0) {
  let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return []; }
  return es.flatMap(e => e.isDirectory() ? (hondo < 3 ? jsonl(path.join(d, e.name), hondo + 1) : []) : e.name.endsWith('.jsonl') ? [path.join(d, e.name)] : []);
}

// El historial de una sesión y los de sus subagentes (en la carpeta con su nombre)
function archivosDe(projects, sesiones) {
  let dirs; try { dirs = fs.readdirSync(projects); } catch { return new Map(); }
  return new Map(sesiones.map(s => {
    const principal = [], subs = [];
    for (const d of dirs) {
      const base = path.join(projects, d, s);
      if (fs.existsSync(base + '.jsonl')) principal.push(base + '.jsonl');
      subs.push(...jsonl(base));
    }
    return [s, { principal, subs }];
  }));
}

const cero = () => ({ salida: 0, entrada: 0, lectura: 0, total: 0 });
function suma(a, x) { for (const k of ['salida', 'entrada', 'lectura']) { a[k] += x[k]; a.total += x[k]; } }

// Por título de tarjeta. Si dos tramos cubren un mensaje, gana el que empezó más tarde (a igualdad, el apuntado después)
function calcula(registro, projects) {
  const validas = registro.filter(a => a && SESION.test(a.sesion || '') && a.titulo)
    .map(a => ({ ...a, d: a.desde ? Date.parse(a.desde) : -Infinity, h: a.hasta ? Date.parse(a.hasta) : Infinity }));
  const archivos = archivosDe(projects, [...new Set(validas.map(a => a.sesion))]);
  const mensajes = new Map(), contexto = new Map();
  for (const [sesion, { principal, subs }] of archivos) {
    let ultimo = null;
    for (const f of [...principal, ...subs]) {
      const c = lee(f); if (!c) continue;
      if (principal.includes(f) && c.ctx != null && (!ultimo || c.ctxT >= ultimo.t)) ultimo = { v: c.ctx, t: c.ctxT };
      for (const [id, x] of c.m) {
        mezcla(mensajes, id, x);
        const y = mensajes.get(id); (y.sesiones ||= new Set()).add(sesion);
      }
    }
    contexto.set(sesion, ultimo ? ultimo.v : null);
  }
  const out = new Map(), de = titulo => {
    let t = out.get(titulo);
    if (!t) out.set(titulo, t = { titulo, ...cero(), modelos: {}, sesiones: [] });
    return t;
  };
  for (const a of validas) { const t = de(a.titulo); if (!t.sesiones.some(s => s.sesion === a.sesion)) t.sesiones.push({ sesion: a.sesion, contexto: contexto.get(a.sesion) ?? null }); }
  for (const x of mensajes.values()) {
    let gana = null;
    for (const a of validas) if (x.sesiones.has(a.sesion) && x.t >= a.d && x.t < a.h && (!gana || a.d >= gana.d)) gana = a;
    if (!gana || !(x.salida + x.entrada + x.lectura)) continue;
    const t = de(gana.titulo); suma(t, x); suma(t.modelos[x.modelo] ||= cero(), x);
  }
  return out;
}

// El consumo de una tarea: su título y los que tuvo, salvo los que ahora son de otra
function deTarea(mapa, titulo, antes = [], otros = new Set()) {
  const l = [titulo, ...antes.filter(n => n !== titulo && !otros.has(n))].map(n => mapa.get(n)).filter(Boolean);
  if (!l.length) return null;
  const r = { ...cero(), modelos: {}, sesiones: [] };
  for (const c of l) {
    suma(r, c);
    for (const [m, v] of Object.entries(c.modelos)) suma(r.modelos[m] ||= cero(), v);
    for (const s of c.sesiones) if (!r.sesiones.some(x => x.sesion === s.sesion)) r.sesiones.push(s);
  }
  return r;
}

module.exports = { leeRegistro, asociar, calcula, deTarea };

if (require.main === module) {
  const cfg = require('./config.js'), args = [], op = {};
  for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) op[a.slice(2)] = process.argv[++i]; else args.push(a); }
  const [accion, sesion, titulo] = args;
  try {
    if (accion === 'asociar') {
      const a = asociar(cfg.consumoFile, { sesion, titulo, desde: op.desde, hasta: op.hasta });
      console.log(`Apuntado: ${a.sesion} → «${a.titulo}»${a.desde ? ' desde ' + a.desde : ''}${a.hasta ? ' hasta ' + a.hasta : ''}`);
    } else if (accion === 'lista') {
      for (const t of [...calcula(leeRegistro(cfg.consumoFile), cfg.projectsDir).values()].sort((a, b) => b.total - a.total))
        console.log(`${t.titulo}\ttotal ${t.total}\tsalida ${t.salida}\tentrada+caché ${t.entrada}\tlectura caché ${t.lectura}`);
    } else {
      console.error('Uso: node consumo.js asociar <session_id> "<título exacto>" [--desde ISO] [--hasta ISO]\n     node consumo.js lista');
      process.exit(1);
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
