// Lo que el tablero guarda en «adjuntos/», dentro de la carpeta de tareas. Fotos y notas aparte: las reglas están en AGENTS.md, «Seguridad».
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { vetado } = require('./archivos.js');
const CARPETA = 'adjuntos', TOPE = 12 << 20, TOPE_VOZ = 5 << 20, MAX_NOTA = 5e5;
// Qué es de verdad, por sus primeros bytes. '' si no es una imagen de las que se leen
function tipoDe(b) {
  const s = b.subarray(0, 12).toString('latin1');
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('\xff\xd8\xff')) return 'jpg';
  if (/^GIF8[79]a/.test(s)) return 'gif';
  if (/^RIFF[^]{4}WEBP/.test(s)) return 'webp';
  return /^[^]{4}ftypavi[fs]/.test(s) ? 'avif' : /^[^]{4}ftyp(hei[cxms]|hev[cxms]|mif1|msf1)/.test(s) ? 'heic' : '';
}
// Una grabación: MP4 (iPhone) o WebM (Android), con sonido y sin vídeo. '' si no lo es
function vozDe(b) {
  const pista = s => b.includes(Buffer.from('hdlr\0\0\0\0\0\0\0\0' + s, 'latin1')), cab = b.subarray(0, 4096).toString('latin1');
  if (/^[^]{4}ftyp(M4A |M4B |mp4\d|iso[m2-9]|dash)/.test(cab)) return pista('soun') && !pista('vide') ? 'm4a' : '';
  return cab.startsWith('\x1aE\xdf\xa3') && cab.slice(0, 64).includes('webm') && /A_(OPUS|VORBIS)/.test(cab) && !/V_(VP|AV1|MPEG)/.test(cab) ? 'webm' : '';
}

function crear({ TASKS, Bad, stamp, minis = '' }) {
  const dir = path.join(TASKS, CARPETA);
  const claveMini = q => crypto.createHash('sha1').update(path.resolve(q)).digest('hex') + '.jpg';
  const rutaMini = q => minis ? path.join(minis, claveMini(q)) : '';
  function foto(b) {
    if (b.length > TOPE) throw new Bad(413, `La foto pesa más de ${TOPE >> 20} MB`);
    const tipo = tipoDe(b); if (tipo === 'heic') throw new Bad(415, 'Es una foto HEIC y el tablero no la sabe enseñar: guárdala como JPG'); if (!tipo) throw new Bad(415, 'Solo se pueden guardar fotos: PNG, JPG, GIF, WebP o AVIF');
    return pon(b, tipo);
  }
  function voz(b) { const tipo = vozDe(b); if (!tipo) throw new Bad(415, 'Eso no es una nota de voz: solo se guardan grabaciones MP4 o WebM'); return pon(b, tipo); }
  function pon(b, tipo) {
    const d = new Date(), n = `${stamp(d).slice(0, 10)}-${stamp(d).slice(11).replace(':', '')}${String(d.getSeconds()).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex')}.${tipo}`;
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, n), b, { flag: 'wx' }); return { ruta: CARPETA + '/' + n };
  }
  // El cuerpo de la petición, sin guardar en memoria más de lo que cabe
  const recibe = (q, tope = TOPE, que = 'La foto') => new Promise((si, no) => { let l = [], n = 0; q.on('data', d => { n += d.length; if (n <= tope + 1) l.push(d); else if (n > tope * 4) q.destroy(); }); q.on('end', () => n > tope ? no(new Bad(413, `${que} pesa más de ${tope >> 20} MB`)) : si(Buffer.concat(l))); q.on('error', no); });
  const lf = s => s.replace(/\r\n?/g, '\n'), acaba = s => lf(s).replace(/\n+$/, '') + (s.trim() ? '\n' : '');
  const cuerpo = s => { if (typeof s !== 'string') throw new Bad(400, 'Falta el texto'); if (Buffer.byteLength(s) > MAX_NOTA) throw new Bad(413, 'La nota es demasiado larga'); return s; };
  // Una nota aparte. enlaza(línea) la pone en la de la tarea; si no puede, el archivo no se queda
  function nueva({ nombre, body }, enlaza) {
    const n = [...String(nombre ?? '').normalize('NFC').replace(/[\x00-\x1f\x7f\\/:*?"<>|#^[\]()%`]/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').replace(/\.md$/i, '')].slice(0, 80).join('').trim();
    if (!n) throw new Bad(400, 'Ponle un nombre a la nota'); if (vetado(n + '.md')) throw new Bad(400, 'Con ese nombre parece un archivo de claves y el tablero no lo leería: ponle otro');
    const s = acaba(cuerpo(body)); fs.mkdirSync(dir, { recursive: true });
    const ya = new Set(fs.readdirSync(dir).map(f => f.normalize('NFC').toLowerCase())); let x = n, i = 2; while (ya.has((x + '.md').toLowerCase())) x = `${n} ${i++}`;
    const f = path.join(dir, x + '.md'); fs.writeFileSync(f, s, { flag: 'wx' });
    try { return { ...enlaza(`[${x}](${CARPETA}/${x.replaceAll(' ', '%20')}.md)`), ruta: `${CARPETA}/${x}.md` }; } catch (e) { fs.rmSync(f, { force: true }); throw e; }
  }
  // x: el archivo que enlaza la tarea, con su ruta real en q. Solo una nota .md que esté de verdad en «adjuntos/»
  function guarda(x, { old, body }) {
    if (!x) throw new Bad(404, 'La tarea ya no enlaza esa nota'); if (x.estado === 'falta') throw new Bad(404, 'Esa nota ya no está en la carpeta');
    let real; try { real = path.join(fs.realpathSync.native(TASKS), CARPETA); } catch {} if (x.estado !== 'ok' || !/\.md$/i.test(x.q) || path.dirname(x.q) !== real) throw new Bad(403, 'Desde el tablero solo se escriben las notas de «adjuntos»');
    cuerpo(body); const b = fs.readFileSync(x.q), txt = b.toString('utf8'), bom = txt[0] === '\ufeff' ? '\ufeff' : '', hoy = lf(txt.slice(bom.length));
    if (!Buffer.from(txt).equals(b)) throw new Bad(415, 'Esa nota no está en UTF-8: edítala en tu PC'); if (hoy !== lf(cuerpo(old))) throw new Bad(409, 'Otro programa cambió esta nota mientras la editabas');
    const s = acaba(body), t = x.q + '.tmp-tablero'; fs.writeFileSync(t, bom + (txt.includes('\r\n') ? s.replace(/\n/g, '\r\n') : s)); fs.renameSync(t, x.q); return { old: hoy, body: s };
  }
  function guardaMini(ruta, b) {
    if (!/^adjuntos\/[\w.-]+\.(png|jpg|gif|webp|avif)$/i.test(ruta || '')) throw new Bad(400, 'Falta la foto de la miniatura');
    if (tipoDe(b) !== 'jpg') throw new Bad(415, 'La miniatura tiene que ser JPG');
    const orig = path.join(TASKS, ruta); if (!fs.existsSync(orig)) throw new Bad(404, 'Esa foto no está');
    if (!minis) throw new Bad(500, 'No hay dónde guardar la miniatura');
    fs.mkdirSync(minis, { recursive: true }); fs.writeFileSync(rutaMini(orig), b); return { ruta };
  }
  function mini(lista, i) {
    const x = (lista || []).find(y => y.id === i); if (!x?.q) return null;
    const m = rutaMini(x.q); if (!m) return null;
    if (!fs.existsSync(x.q)) { try { fs.rmSync(m, { force: true }); } catch {} return null; }
    if (!fs.existsSync(m)) return null;
    return { b: fs.readFileSync(m), mime: 'image/jpeg' };
  }
  return { foto, voz, recibe, nueva, guarda, guardaMini, mini };
}
module.exports = { CARPETA, TOPE_VOZ, tipoDe, vozDe, crear };
