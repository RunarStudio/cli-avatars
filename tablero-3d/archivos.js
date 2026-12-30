// Archivos que cita una tarea, y su lectura. Solo lectura, y solo dentro de las carpetas de esa tarea: las reglas están en AGENTS.md, «Seguridad».
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const TIPOS = {
  md: ['md', 'markdown'],
  imagen: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif'],
  audio: ['m4a', 'webm'], // las notas de voz del tablero: solo en «adjuntos/»
  datos: ['json', 'jsonl', 'csv', 'tsv', 'yaml', 'yml', 'toml', 'ini', 'xml'],
  texto: ['txt', 'log', 'rst'],
  codigo: ['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'vue', 'svelte', 'css', 'scss', 'less', 'html', 'htm', 'svg', 'py', 'rb', 'php', 'java', 'kt', 'swift', 'go', 'rs', 'c', 'h', 'cpp', 'hpp', 'cs', 'lua', 'sql', 'graphql', 'sh', 'bash', 'ps1', 'cmd', 'bat', 'gd', 'glsl', 'diff', 'patch'],
};
const POR = new Map(Object.entries(TIPOS).flatMap(([t, l]) => l.map(e => [e, t])));
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', m4a: 'audio/mp4', webm: 'audio/webm' };
const TOPE = { texto: 1 << 20, imagen: 12 << 20, audio: 5 << 20 }, MAX = 24, MAX_ADJUNTOS = 200, adjunto = s => s.startsWith('adjuntos/');
const ext = s => path.extname(s).slice(1).toLowerCase(), tipo = s => POR.get(ext(s)) || '';
const SECRETO = /secret|credential|credencial|passw|contrase|api[-_ ]?key|private[-_ ]?key|service[-_ ]?account|^id_(rsa|dsa|ecdsa|ed25519)/i, SECRETO_DATOS = /token|clave|auth|cookie|session/i;
const vetado = rel => { const p = rel.split(/[\\/]/).filter(Boolean); return p.some(x => x[0] === '.' || SECRETO.test(x)) || ['datos', 'texto'].includes(tipo(rel)) && SECRETO_DATOS.test(p.at(-1)); };

/* ---------- qué cita un texto ---------- */
const EXT = [...POR.keys()].sort((a, b) => b.length - a.length).join('|');
const SUELTO = new RegExp('(?<![\\p{L}\\d_./\\\\:@~-])((?:[A-Za-z]:[\\\\/]|~?[\\\\/]|(?:\\.{1,2}[\\\\/])+)?(?:[\\p{L}\\d_.@()+-]+[\\\\/])*[\\p{L}\\d_@+-][\\p{L}\\d_.@()+-]*\\.(?:' + EXT + '))(?![\\p{L}\\d_\\\\/-]|\\.[\\p{L}\\d])', 'giu');
const limpia = s => s.trim().replace(/^<|>$/g, '').replace(/[?#].*$/, '').replace(/:\d+(?::\d+)?$/, '').replace(/^(\.[\\/])+/, '');
const valido = s => typeof s === 'string' && s.length <= 260 && !/[|\0-\x1f]/.test(s) && !!tipo(s) && (tipo(s) !== 'audio' || adjunto(s));
// Cada cita: { s: lo escrito, flojo: solo cuenta si existe }
function buscar(txt) {
  const out = new Map(), pon = (s, flojo) => { try { s = limpia(decodeURI(s)); } catch { s = limpia(s); } if (valido(s) && (!out.has(s) || !flojo)) out.set(s, !!flojo); };
  let t = String(txt || '').replace(/!?\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g, (_, f) => { tipo(f) ? pon(f) : pon(f.trim() + '.md', 1); return ' '; })
    .replace(/!?\[[^\]]*\]\((?!\w{2,}:)(<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)/g, (_, f) => { pon(f); return ' '; })
    .replace(/\b[a-z][a-z\d+.-]+:\/\/\S+/gi, ' ')
    .replace(/`([^`\n]+)`/g, (_, c) => { const c0 = limpia(c); if (tipo(c0) && /^[\p{L}\d_.@()+~:\\/ -]+$/u.test(c0) && !/\s/.test(c0.split(/[\\/]/)[0])) { pon(c); return ' '; } return ' ' + c + ' '; }); // una ruta con espacios, solo entre comillas de código
  for (const m of t.matchAll(SUELTO)) pon(m[1], /^[^\\/]+\.js$/i.test(m[1])); // «Node.js» también acaba en .js
  const en = s => { const i = String(txt).indexOf(s); return i < 0 ? 1e9 : i; };
  return [...out].map(([s, flojo]) => ({ s, flojo })).sort((a, b) => en(a.s) - en(b.s));
}

/* ---------- dónde se puede leer ---------- */
const dentro = (raiz, f) => { const r = path.relative(raiz, f); return r && r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r) ? r : ''; };
const real = f => { try { return fs.realpathSync.native(f); } catch { return ''; } };
// Ni la raíz del disco, ni la carpeta personal o una que la contenga, ni una carpeta oculta (salvo las copias de trabajo de Claude)
function sirve(d) {
  const h = real(os.homedir()) || os.homedir(); if (!d || d === path.parse(d).root || d === h || dentro(d, h)) return false;
  return !(dentro(h, d) || d).replace(/(^|[\\/])\.claude[\\/]worktrees(?=[\\/])/, '').split(/[\\/]/).some(x => x[0] === '.');
}
// lista: [{ d: carpeta, n: cómo se llama en el tablero }]
function raices(lista) {
  const out = new Map(); for (const { d, n } of lista) { if (!d || !path.isAbsolute(d)) continue; const r = real(d); if (sirve(r) && !out.has(r)) out.set(r, { d: path.resolve(d), r, n }); }
  return [...out.values()];
}
// Lo que se escribió → archivo real, o por qué no. Nada se toca en el disco hasta saber que cae dentro de una carpeta.
function resuelve(s, rs) {
  if (!valido(s)) return { estado: 'no', por: 'tipo' };
  const w = /^~[\\/]/.test(s) ? path.join(os.homedir(), s.slice(2)) : process.platform === 'win32' ? s : s.replace(/\\/g, '/'); let por = 'fuera';
  if (w.replace(/^[A-Za-z]:(?=[\\/])/, '').includes(':')) return { estado: 'no', por: 'tipo' };
  for (const { d, r, n } of rs) {
    const f = path.resolve(d, w), rel = dentro(d, f) || dentro(r, f); if (!rel) continue;
    if (vetado(rel)) return { estado: 'no', por: 'privado' };
    por = 'falta'; const q = real(f); if (!q) continue;
    const rr = dentro(r, q); if (!rr) return { estado: 'no', por: 'fuera' };
    if (vetado(rr)) return { estado: 'no', por: 'privado' };
    if (!tipo(q)) return { estado: 'no', por: 'tipo' };
    let st; try { st = fs.statSync(q); } catch { continue; } if (!st.isFile()) continue;
    return { estado: 'ok', q, tipo: tipo(q), ruta: rr.replace(/\\/g, '/'), en: n, m: Math.round(st.mtimeMs), bytes: st.size };
  }
  return por === 'falta' ? { estado: 'falta' } : { estado: 'no', por };
}
const idDe = s => 'f-' + crypto.createHash('sha1').update(s).digest('hex').slice(0, 14);
const fijos = s => String(s || '').split('|').map(limpia).filter(valido);
// Los archivos de una tarea: primero los fijados a mano. q (la ruta real) no sale del servidor.
function deTarea(texto, pins, rs) {
  const out = [], ya = new Set(), pin = new Set(fijos(pins)), queda = { true: MAX_ADJUNTOS, false: MAX };
  for (const { s, flojo } of [...[...pin].map(s => ({ s })), ...buscar(texto)]) {
    const x = resuelve(s, rs), k = x.q || s; if (ya.has(k) || flojo && x.estado !== 'ok' || !queda[adjunto(s)]) continue; ya.add(k); queda[adjunto(s)]--;
    out.push({ id: idDe(s), cita: s, nombre: s.split(/[\\/]/).pop(), tipo: tipo(s), pin: pin.has(s) ? s : '', ...x });
  }
  // Las fotos de una nota de «adjuntos/» también son de la tarea: la nota las enlaza por su nombre, que están a su lado
  for (const n of out.filter(x => x.estado === 'ok' && x.tipo === 'md' && adjunto(x.cita))) for (const f of fotosDe(n)) { const s = 'adjuntos/' + f, x = resuelve(s, rs), k = x.q || s; if (ya.has(k) || !queda.true) continue; ya.add(k); queda.true--; out.push({ id: idDe(s), cita: s, nombre: f, tipo: tipo(s), pin: '', ...x }); }
  return out;
}
const leidas = new Map(); // una nota se vuelve a leer solo si ha cambiado
function fotosDe({ q, m, bytes }) {
  const k = m + '|' + bytes, v = leidas.get(q); if (v?.k === k) return v.l; let l = [];
  if (bytes <= TOPE.texto) try { l = buscar(fs.readFileSync(q, 'utf8')).map(c => c.s).filter(s => tipo(s) === 'imagen' && !/[\\/]/.test(s)); } catch {} leidas.set(q, { k, l }); return l;
}
const publica = ({ q, ...x }) => x;

/* ---------- leer ---------- */
class No extends Error { constructor(code, m) { super(m); this.code = code; } }
const PORQUE = { fuera: 'Está fuera de las carpetas de esta tarea', privado: 'Es un archivo oculto o de claves: el tablero no lo lee', tipo: 'El tablero solo lee texto e imágenes' };
function lee(l, id) {
  const x = l.find(x => x.id === id); if (!x) throw new No(404, 'La tarea ya no cita ese archivo');
  if (x.estado === 'falta') throw new No(404, 'No está en las carpetas de esta tarea'); if (x.estado !== 'ok') throw new No(403, PORQUE[x.por]);
  const img = MIME[ext(x.q)], tope = TOPE[x.tipo] || TOPE.texto, fd = fs.openSync(x.q, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0)); let b;
  try { const st = fs.fstatSync(fd); if (!st.isFile()) throw new No(403, PORQUE.tipo); if (st.size > tope) throw new No(413, `Pesa ${(st.size / 1048576).toFixed(1).replace('.', ',')} MB: aquí se leen hasta ${tope >> 20}`);
    b = Buffer.alloc(st.size); let n = 0, k; while (n < b.length && (k = fs.readSync(fd, b, n, b.length - n, n))) n += k; b = b.subarray(0, n); } finally { fs.closeSync(fd); }
  if (img) return { x, b, mime: img };
  if (b.includes(0)) throw new No(415, 'No es un archivo de texto');
  if (/-----BEGIN [A-Z ]*PRIVATE KEY/.test(b.toString('latin1'))) throw new No(403, PORQUE.privado);
  return { x, b, mime: 'text/plain; charset=utf-8' };
}
module.exports = { buscar, raices, resuelve, deTarea, publica, lee, fijos, valido, vetado, MAX };
