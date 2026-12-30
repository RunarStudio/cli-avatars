// Comprueba, en una carpeta temporal, que la última copia se puede abrir. Nunca escribe en las tareas.
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');

function entradas(buf) {
  const out = []; let i = 0;
  while (i + 30 <= buf.length && buf.readUInt32LE(i) === 0x04034b50) {
    const metodo = buf.readUInt16LE(i + 8), comp = buf.readUInt32LE(i + 18), n = buf.readUInt16LE(i + 26), extra = buf.readUInt16LE(i + 28);
    const nombre = buf.subarray(i + 30, i + 30 + n).toString('utf8');
    const datos = buf.subarray(i + 30 + n + extra, i + 30 + n + extra + comp);
    const crudo = metodo === 8 ? zlib.inflateRawSync(datos) : datos;
    out.push({ nombre, datos: crudo });
    i += 30 + n + extra + comp;
  }
  return out;
}

module.exports = function pruebaCopia({ guardado, ahora = () => Date.now() }) {
  const ruta = () => path.join(guardado.dir, 'prueba-copia.json');
  const lee = () => { try { return JSON.parse(fs.readFileSync(ruta(), 'utf8')); } catch { return null; } };
  function haz({ forzar = false } = {}) {
    const antes = lee();
    if (!forzar && antes?.cuando && ahora() - antes.cuando < 7 * 864e5) return antes;
    const dir = path.join(guardado.dir, 'copias');
    let zips = []; try { zips = fs.readdirSync(dir).filter(f => /^copia-.*\.zip$/.test(f)).sort(); } catch {}
    const ultima = zips.at(-1);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-prueba-'));
    let r;
    try {
      if (!ultima) r = { bien: false, cuando: ahora(), que: 'Aún no hay ninguna copia que probar.' };
      else {
        const lista = entradas(fs.readFileSync(path.join(dir, ultima)));
        if (!lista.length) throw new Error('la copia está vacía');
        for (const e of lista) {
          const f = path.join(tmp, e.nombre.replace(/[\\/]/g, '_'));
          fs.writeFileSync(f, e.datos);
          if (e.nombre.endsWith('.md')) fs.readFileSync(f, 'utf8');
        }
        r = { bien: true, cuando: ahora(), que: `La última copia se abre: ${lista.length} archivos, en una carpeta temporal.`, copia: ultima };
      }
    } catch (e) { r = { bien: false, cuando: ahora(), que: 'La última copia no se ha podido abrir: ' + e.message, copia: ultima || '' }; }
    fs.rmSync(tmp, { recursive: true, force: true });
    try { guardado.escribe(ruta(), JSON.stringify(r)); } catch {}
    return r;
  }
  return { haz, estado: () => lee() };
};
