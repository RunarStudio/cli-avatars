// Qué le pasa a la cabecera de una nota que parece una tarea y no se lee bien. Solo mira: nunca la arregla.
const fs = require('fs');
const RAYA = /^---[ \t]*$/, CASI = /^\s*(?:[-–—=]{1,2}|[-–—=]{4,}|[–—=]{3}|\.{3})\s*$/, TIPO = /^\s*["']?type["']?\s*:\s*["']?task["']?\s*(?:#.*)?$/i, TIPO_BIEN = /^type:\s*(?:task|"task"|'task')\s*$/;
const CLAVE = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s:#"'\-[\]{}][^:]*?|-[^\s:][^:]*?)\s*:(.*)$/, ENTERA = { '"': /^"(?:[^"\\]|\\.)*"/, "'": /^'(?:[^']|'')*'/ }, RESTO = /^\s*(?:#.*)?$/;
const corta = l => { const s = l.trim(); return '«' + (s.length > 40 ? s.slice(0, 39) + '…' : s) + '»'; }, nada = l => /^\s*(?:#.*)?$/.test(l);
const cerrado = s => { s = s.replace(/"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'/g, ''); return s.includes(']'); };

function mira(buf) {
  const u16 = buf[0] === 0xFF && buf[1] === 0xFE ? buf : buf[0] === 0xFE && buf[1] === 0xFF ? Buffer.from(buf.subarray(0, buf.length & ~1)).swap16() : null;
  const L = (u16 ? u16.toString('utf16le') : buf.toString('utf8')).replace(/^\uFEFF/, '').split(/\r?\n/), m = estructura(L);
  if (!m) return null;
  if (u16) return { linea: 0, que: 'Está guardada en UTF-16. Guárdala en UTF-8.' };
  if (!Buffer.from(buf.toString('utf8')).equals(buf)) for (let i = 0, n = 1; i < buf.length; n++) { const j = buf.indexOf(10, i), b = buf.subarray(i, i = j < 0 ? buf.length : j + 1); if (!Buffer.from(b.toString('utf8')).equals(b)) return { linea: n, que: 'No está guardada en UTF-8, y sus tildes se perderían. Guárdala en UTF-8.' }; }
  return m.que ? m : null;
}
// null: no parece una tarea. {}: lo parece y está bien
function estructura(L) {
  const di = (i, que) => ({ linea: i + 1, que }), p = L.findIndex(l => l.trim()); if (p < 0) return null;
  if (!RAYA.test(L[0])) {
    if (RAYA.test(L[p])) return estructura(L.slice(p)) && di(p, 'La cabecera tiene que empezar en la primera línea de la nota.');
    const casi = CASI.test(L[p]), a = casi ? p + 1 : p; let z = a; while (z < L.length && CLAVE.test(L[z])) z++;
    if (!L.slice(a, z).some(l => TIPO.test(l))) return null;
    return casi ? di(p, `Aquí pone ${corta(L[p])} y tiene que poner «---».`) : RAYA.test(L[z] ?? '') || L.slice(a, z).some(l => /^status\s*:/.test(l)) ? di(p, 'Falta «---» al principio, en su propia línea.') : null;
  }
  const c = L.findIndex((l, i) => i && RAYA.test(l));
  if (c < 0) {
    let z = 1; while (z < L.length && L[z].trim() && !/^#+ /.test(L[z]) && !CASI.test(L[z])) z++;
    if (!L.slice(1, z).some(l => TIPO.test(l))) return null;
    return CASI.test(L[z] ?? '') ? di(z, `Aquí pone ${corta(L[z])} y tiene que poner «---».`) : di(z - 1, 'La cabecera no se cierra: falta «---» debajo, en su propia línea.');
  }
  const H = L.slice(0, c), uno = H.findIndex((l, i) => i && !nada(l)), t = H.findIndex((l, i) => i && TIPO.test(l) && (!/^\s/.test(l) || /^\s/.test(H[uno])));
  if (t < 0) return H.some(l => /^["']?type["']?\s*:/.test(l)) || !H.some(l => /^status:/.test(l)) || !H.some(l => /^toca:/.test(l)) ? null : { linea: 0, que: 'Le falta la línea «type: task» en la cabecera.' };
  const sinTipo = di(t, `No entiendo ${corta(H[t])}: escribe «type: task» sola en su línea, sin nada delante.`);
  return /^\s/.test(H[uno]) ? sinTipo : lineas(H, di) || (TIPO_BIEN.test(H[t]) ? {} : sinTipo);
}
function lineas(H, di) {
  const vistas = new Map();
  for (let i = 1; i < H.length;) {
    const l = H[i], m = CLAVE.exec(l);
    if (nada(l)) { i++; continue; }
    if (/^(?:<{7}|={7}|>{7})(?: |$)/.test(l)) return di(i, 'Hay dos versiones mezcladas sin resolver (marcas de git).');
    if (CASI.test(l)) return di(i, `Aquí pone ${corta(l)} y tiene que poner «---».`);
    if (/^\s/.test(l)) return di(i, `${corta(l)} tiene espacios delante y no debería.`);
    if (!m) return di(i, /^-\s/.test(l) ? `${corta(l)} es un punto de lista suelto.` : `${corta(l)} no es una línea «clave: valor». ¿Falta «---» antes?`);
    const k = m[1].replace(/^(["'])(.*)\1$/, '$2'), v = m[2].trim(), a = i++;
    if (vistas.has(k)) return di(a, `«${k}» está dos veces: también en la línea ${vistas.get(k) + 1}.`); vistas.set(k, a);
    const sigue = () => i < H.length && (/^\s+\S/.test(H[i]) || !H[i].trim());
    if (RESTO.test(v) || /^[&!]\S*$/.test(v)) { while (sigue() || i < H.length && (/^-(?:\s|$)/.test(H[i]) || nada(H[i]))) i++; continue; }
    if (/^[|>][-+\d]*\s*(?:#.*)?$/.test(v)) { while (sigue()) i++; continue; }
    if (ENTERA[v[0]]) {
      let s = v; while (!ENTERA[v[0]].test(s) && sigue()) s += '\n' + H[i++];
      const e = ENTERA[v[0]].exec(s); if (!e) return di(a, `Las comillas de «${k}» no se cierran.`);
      if (!RESTO.test(s.slice(e[0].length))) return di(a, `«${k}» tiene comillas dentro de las comillas, o texto detrás de ellas.`);
    } else if (/^[[{]/.test(v)) {
      let s = v; while (sigue()) s += '\n' + H[i++];
      if (k === 'etiquetas' && v[0] === '[' && !cerrado(s)) return di(a, 'A la lista de «etiquetas» le falta «]» al final.');
    } else while (sigue()) { if (!nada(H[i]) && /^\s+[\w-]+:(?:\s|$)/.test(H[i])) return di(i, `${corta(H[i])} tiene espacios delante y no debería.`); i++; }
  }
}

// { txt, mal }. Una nota que ya no está, o una carpeta, no es nada
function lee(f) {
  try { const b = fs.readFileSync(f), mal = mira(b); return { txt: b.toString('utf8'), ...(mal && { mal }) }; }
  catch (e) { return ['ENOENT', 'EISDIR'].includes(e.code) ? {} : { mal: { linea: 0, que: ['EACCES', 'EPERM'].includes(e.code) ? 'No tengo permiso para leerla.' : e.code === 'EBUSY' ? 'Otro programa la tiene abierta y no me deja leerla.' : 'No se puede leer el archivo.' } }; }
}
// Otro programa puede estar a medio escribirla: hasta que el fallo no dura, vale lo último que se leyó bien
function crearVigia(ms = 3000, ahora = () => Date.now()) {
  const buenas = new Map(), desde = new Map();
  return {
    pasa(f, { txt, mal }, esTarea) {
      if (!mal && (esTarea || !buenas.has(f))) { desde.delete(f); if (esTarea) buenas.set(f, txt); return { txt }; }
      if (!desde.has(f)) desde.set(f, ahora());
      if (ahora() - desde.get(f) < ms) return { txt: buenas.get(f) ?? txt };
      if (!mal) { buenas.delete(f); desde.delete(f); } return { txt, ...(mal && { mal }) };
    },
    limpia(l) { const hay = new Set(l); for (const m of [buenas, desde]) for (const f of m.keys()) if (!hay.has(f)) m.delete(f); }
  };
}
const frase = m => `La cabecera de la nota no se lee bien${m.linea ? ` (línea ${m.linea})` : ''}. ${m.que.replace(/\.$/, '')}`;
module.exports = { mira, lee, crearVigia, frase };
