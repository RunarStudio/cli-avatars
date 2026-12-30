// Arreglos sencillos de una nota rota. Solo propone: no escribe hasta que se confirma, y guarda la de antes.
const fs = require('fs'), path = require('path'), cabecera = require('./cabecera.js');

function propone(txt) {
  const orig = String(txt).replace(/^\uFEFF/, '');
  const L = orig.split(/\r?\n/);
  let cambio = '';
  const cierra = L.findIndex((l, i) => i && /^---[ \t]*$/.test(l));
  if (/^---[ \t]*$/.test(L[0] || '') && cierra < 0) {
    let z = 1; while (z < L.length && L[z].trim() && !/^#+ /.test(L[z])) z++;
    L.splice(z, 0, '---'); cambio = 'Cerrar la cabecera con «---».';
  } else if (!/^---[ \t]*$/.test(L[0] || '') && L.some(l => /^\s*type\s*:\s*task\s*$/i.test(l))) {
    if (L[0] && /^\s*[-–—=]{1,}|^\s*[-–—=]{4,}/.test(L[0])) { L[0] = '---'; cambio = 'Poner «---» al principio.'; }
    else { L.unshift('---'); cambio = 'Poner «---» al principio.'; }
  }
  for (let i = 0; i < L.length; i++) {
    const m = /^([A-Za-z_][\w-]*)\s*:\s*"(.*)$/.exec(L[i]);
    if (m && !/"\s*$/.test(L[i]) && (L[i].split('"').length % 2 === 0)) { L[i] = L[i].replace(/\s*$/, '"'); cambio = cambio || `Cerrar las comillas de «${m[1]}».`; }
    const s = /^([A-Za-z_][\w-]*)\s+([^\s:].*)$/.exec(L[i]);
    if (s && !L[i].includes(':')) { L[i] = s[1] + ': ' + s[2]; cambio = cambio || `Poner los dos puntos en «${s[1]}».`; }
    if (/^\s+[A-Za-z_][\w-]*\s*:/.test(L[i])) { L[i] = L[i].trim(); cambio = cambio || 'Quitar los espacios delante de una clave.'; }
  }
  const vistas = new Set();
  for (let i = 1; i < L.length; i++) {
    if (/^---[ \t]*$/.test(L[i])) break;
    const m = /^([A-Za-z_][\w-]*)\s*:/.exec(L[i]); if (!m) continue;
    if (vistas.has(m[1])) { L.splice(i, 1); i--; cambio = cambio || `Quitar «${m[1]}» repetida y dejar la primera.`; }
    else vistas.add(m[1]);
  }
  const nuevo = L.join('\n');
  if (!cambio || nuevo === orig) return null;
  if (cabecera.mira(Buffer.from(nuevo))) return null;
  return { cambio, antes: orig, despues: nuevo };
}

module.exports = function arregla({ TASKS, guardado, Bad }) {
  const dir = () => guardado.carpeta('arreglos');
  const ruta = f => path.join(TASKS, f);
  function mira(file) {
    if (!file || file.includes('..') || file.includes('/') || file.includes('\\') || !file.endsWith('.md')) throw new Bad(400, 'Falta la nota');
    const f = ruta(file); if (!fs.existsSync(f)) throw new Bad(404, 'Esa nota no está');
    const txt = fs.readFileSync(f, 'utf8'), mal = cabecera.mira(fs.readFileSync(f));
    if (!mal) return { file, rota: false };
    const p = propone(txt);
    return { file, rota: true, mal, arreglo: p ? { cambio: p.cambio, antes: p.antes, despues: p.despues } : null };
  }
  function aplica(file) {
    const m = mira(file); if (!m.arreglo) throw new Bad(409, 'Esta nota no tiene un arreglo sencillo. Cámbiala en el archivo.');
    const f = ruta(file), antes = fs.readFileSync(f);
    fs.writeFileSync(path.join(dir(), file), antes);
    fs.writeFileSync(f, m.arreglo.despues);
    if (cabecera.mira(fs.readFileSync(f))) { fs.writeFileSync(f, antes); throw new Bad(409, 'El arreglo no ha dejado la nota bien. La he dejado como estaba.'); }
    return { file, cambio: m.arreglo.cambio };
  }
  function deshace(file) {
    if (!file || file.includes('..') || !file.endsWith('.md')) throw new Bad(400, 'Falta la nota');
    const copia = path.join(dir(), file); if (!fs.existsSync(copia)) throw new Bad(404, 'No hay un arreglo que deshacer');
    fs.writeFileSync(ruta(file), fs.readFileSync(copia)); fs.rmSync(copia, { force: true });
    return { file };
  }
  return { mira, aplica, deshace, propone };
};
module.exports.propone = propone;
