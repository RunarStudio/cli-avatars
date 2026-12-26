// Lo que el tablero guarda en «adjuntos/», dentro de la carpeta de tareas. El nombre lo pone siempre el servidor: las reglas están en AGENTS.md, «Seguridad».
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const CARPETA = 'adjuntos', TOPE = 12 << 20;
// Qué es de verdad, por sus primeros bytes. '' si no es una imagen de las que se leen
function tipoDe(b) {
  const s = b.subarray(0, 12).toString('latin1');
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('\xff\xd8\xff')) return 'jpg';
  if (/^GIF8[79]a/.test(s)) return 'gif';
  if (/^RIFF[^]{4}WEBP/.test(s)) return 'webp';
  return /^[^]{4}ftypavi[fs]/.test(s) ? 'avif' : /^[^]{4}ftyp(hei[cxms]|hev[cxms]|mif1|msf1)/.test(s) ? 'heic' : '';
}

function crear({ TASKS, Bad, stamp }) {
  const dir = path.join(TASKS, CARPETA);
  function foto(b) {
    if (b.length > TOPE) throw new Bad(413, `La foto pesa más de ${TOPE >> 20} MB`);
    const tipo = tipoDe(b); if (tipo === 'heic') throw new Bad(415, 'Es una foto HEIC y el tablero no la sabe enseñar: guárdala como JPG'); if (!tipo) throw new Bad(415, 'Solo se pueden guardar fotos: PNG, JPG, GIF, WebP o AVIF');
    const d = new Date(), n = `${stamp(d).slice(0, 10)}-${stamp(d).slice(11).replace(':', '')}${String(d.getSeconds()).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex')}.${tipo}`;
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, n), b, { flag: 'wx' }); return { ruta: CARPETA + '/' + n };
  }
  // El cuerpo de la petición, sin guardar en memoria más de lo que cabe
  const recibe = q => new Promise((si, no) => { let l = [], n = 0; q.on('data', d => { n += d.length; if (n <= TOPE + 1) l.push(d); else if (n > TOPE * 4) q.destroy(); }); q.on('end', () => n > TOPE ? no(new Bad(413, `La foto pesa más de ${TOPE >> 20} MB`)) : si(Buffer.concat(l))); q.on('error', no); });
  return { foto, recibe };
}
module.exports = { CARPETA, tipoDe, crear };
