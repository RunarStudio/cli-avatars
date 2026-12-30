// Un ZIP con las notas tal cual, sin dependencias. Lo usan «Descargar todas las notas» y las copias automáticas.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { CARPETA } = require('./adjuntos.js'), FOTO = /\.(png|jpe?g|gif|webp|avif|m4a|webm)$/i; // una foto o una grabación ya van comprimidas
const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = zlib.crc32 || (b => { let c = ~0; for (const x of b) c = TABLA[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; });
// Dos nombres que Windows daría por iguales, o que no admite, no pueden pisarse al abrirlo
function unicos() {
  const ya = new Set();
  return (f, en = '') => { const n = f.normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'), { name, ext } = path.parse(n); let x = n, i = 2; while (ya.has(en + x.toLowerCase())) x = `${name} (${i++})${ext}`; ya.add(en + x.toLowerCase()); return en + x; };
}

// entradas: { nombre, datos, fecha, en }. en: su carpeta dentro del ZIP, como «adjuntos/». nota: un texto corto que va dentro, en el comentario del ZIP
function zip(entradas, nota = '') {
  if (entradas.length > 65535) throw new Error('Son demasiadas notas para un ZIP');
  const partes = [], indice = [], unico = unicos(); let pos = 0;
  for (const { nombre, datos, fecha = new Date(), en } of entradas) {
    const n = Buffer.from(unico(nombre, en)), junto = FOTO.test(nombre) ? datos : zlib.deflateRawSync(datos), corto = junto.length < datos.length, b = corto ? junto : datos, c = Buffer.alloc(26);
    c.writeUInt16LE(20, 0); c.writeUInt16LE(0x800, 2); // bit 11: el nombre va en UTF-8
    c.writeUInt16LE(corto ? 8 : 0, 4); c.writeUInt16LE(fecha.getHours() << 11 | fecha.getMinutes() << 5 | fecha.getSeconds() >> 1, 6); c.writeUInt16LE(Math.max(0, fecha.getFullYear() - 1980) << 9 | fecha.getMonth() + 1 << 5 | fecha.getDate(), 8);
    c.writeUInt32LE(crc(datos), 10); c.writeUInt32LE(b.length, 14); c.writeUInt32LE(datos.length, 18); c.writeUInt16LE(n.length, 22);
    const fin = Buffer.alloc(14); fin.writeUInt32LE(pos, 10);
    indice.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), c, fin, n); partes.push(Buffer.from('PK\x03\x04', 'latin1'), c, n, b); pos += 30 + n.length + b.length;
  }
  const i = Buffer.concat(indice), t = Buffer.from(nota), f = Buffer.alloc(22); f.write('PK\x05\x06', 'latin1'); f.writeUInt16LE(entradas.length, 8); f.writeUInt16LE(entradas.length, 10); f.writeUInt32LE(i.length, 12); f.writeUInt32LE(pos, 16); f.writeUInt16LE(t.length, 20);
  return Buffer.concat([...partes, i, f, t]);
}

// Todas las .md de la carpeta, también las archivadas, las rotas y las que no son tareas. faltan: las que no se han podido leer
function notas(dir) {
  const l = [], faltan = [];
  for (const nombre of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) try {
    const f = path.join(dir, nombre), s = fs.statSync(f); if (s.isFile()) l.push({ nombre, datos: fs.readFileSync(f), fecha: s.mtime });
  } catch (e) { if (e.code !== 'ENOENT') faltan.push(nombre); }
  return { l, faltan };
}
// Lo que hay en «adjuntos/». Las copias automáticas solo llevan sus notas: llenas de fotos no cabrían
function adjuntos(dir, vale = /./) {
  const l = [], faltan = [], d = path.join(dir, CARPETA); let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return { l, faltan }; }
  for (const { name } of es.filter(e => e.isFile() && vale.test(e.name) && e.name[0] !== '.' && !e.name.endsWith('.tmp-tablero'))) try { const f = path.join(d, name); l.push({ nombre: name, en: CARPETA + '/', datos: fs.readFileSync(f), fecha: fs.statSync(f).mtime }); } catch (e) { if (e.code !== 'ENOENT') faltan.push(CARPETA + '/' + name); }
  return { l, faltan };
}
module.exports = { zip, notas, adjuntos };
