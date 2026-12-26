// Las copias automáticas: un ZIP con todas las notas, sin fotos, solo si algo cambió desde la última. Las hace el servidor.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { zip, notas, adjuntos } = require('./zip.js');
const ULTIMAS = 24, DIAS = 14, NOMBRE = /^copia-(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)(\d\d)-(\d+)-notas\.zip$/, d2 = n => String(n).padStart(2, '0');

module.exports = function copias({ TASKS, guardado, ahora = () => new Date() }) {
  let error = '', faltan = [];
  const lista = () => { try { return fs.readdirSync(path.join(guardado.dir, 'copias')).filter(f => NOMBRE.test(f)).sort(); } catch { return []; } };
  const ruta = f => path.join(guardado.carpeta('copias'), f), cuantas = f => +NOMBRE.exec(f)[7];
  const huella = l => { const h = crypto.createHash('sha1'); for (const x of l) h.update(JSON.stringify([x.nombre, x.datos.length])).update(x.datos); return h.digest('hex'); };
  // La huella va al final del ZIP, en su comentario
  const suya = f => { try { return f && fs.readFileSync(ruta(f)).subarray(-40).toString('latin1'); } catch { return ''; } };
  // Las 24 últimas y, de cada uno de los 14 últimos días con copias, la que más notas tiene
  function limpia() {
    const l = lista(), dias = new Map(); for (const f of l) { const d = f.slice(6, 16), v = dias.get(d); if (!v || cuantas(f) >= cuantas(v)) dias.set(d, f); }
    const queda = new Set([...l.slice(-ULTIMAS), ...[...dias.values()].slice(-DIAS)]); for (const f of l) if (!queda.has(f)) fs.rmSync(ruta(f), { force: true });
  }
  function haz() {
    try {
      let r; try { r = notas(TASKS); } catch (e) { throw e.code === 'ENOENT' ? new Error('No encuentro la carpeta de tareas') : e; }
      const a = adjuntos(TASKS, /\.md$/i); r = { l: [...r.l, ...a.l], faltan: [...r.faltan, ...a.faltan] }; faltan = r.faltan; if (!r.l.length) throw new Error(faltan.length ? 'No puedo leer ninguna nota' : 'La carpeta de tareas está vacía');
      for (const f of fs.readdirSync(guardado.carpeta('copias'))) if (/^copia-.*\.zip\.tmp$/.test(f)) fs.rmSync(ruta(f), { force: true }); // de un corte a medias
      const h = huella(r.l), t = ahora(); if (suya(lista().at(-1)) !== h) guardado.escribe(ruta(`copia-${t.getFullYear()}-${d2(t.getMonth() + 1)}-${d2(t.getDate())}-${d2(t.getHours())}${d2(t.getMinutes())}${d2(t.getSeconds())}-${r.l.length}-notas.zip`), zip(r.l, h));
      error = ''; limpia();
    } catch (e) { error = e.code ? 'No he podido guardar la copia: ' + e.message : e.message; }
  }
  function estado() {
    const l = lista(), u = l.at(-1), m = u && NOMBRE.exec(u).slice(1).map(Number); let bytes = 0; for (const f of l) try { bytes += fs.statSync(ruta(f)).size; } catch {}
    return { n: l.length, bytes, fecha: m ? +new Date(m[0], m[1] - 1, ...m.slice(2, 6)) : 0, notas: m ? m[6] : 0, error, faltan };
  }
  return { haz, estado };
};
