// La papelera: una nota eliminada sale de la carpeta de tareas con sus versiones y vuelve igual. Nada se va de aquí solo.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { pide, es } = require('./ident.js');
const ID = /^\d{13}-[0-9a-f]{6}$/;
module.exports = function papelera({ TASKS, Bad, guardado, versiones, actual, parse, igual, antiguos }) {
  const ruta = (...n) => path.join(guardado.dir, 'papelera', ...n), quita = d => fs.rmSync(d, { recursive: true, force: true });
  // Copia, comprueba y solo entonces quita la de verdad: vale entre dos discos
  function mueve(A, B) {
    const b = fs.readFileSync(A), s = fs.statSync(A); let mia = false;
    try {
      const fd = fs.openSync(B, 'wx'); mia = true; try { fs.writeFileSync(fd, b); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.utimesSync(B, s.atime, s.mtime);
      if (!fs.readFileSync(B).equals(b)) throw new Error('La nota no se ha copiado bien');
      if (!fs.readFileSync(A).equals(b)) throw new Bad(409, 'Otro chat cambió esta nota antes que tú');
      fs.unlinkSync(A);
    } catch (e) {
      if (mia && fs.existsSync(A)) fs.rmSync(B, { force: true });
      throw ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? new Bad(423, 'Otro programa tiene abierta la nota. Ciérrala allí y prueba otra vez') : e;
    }
  }
  const nota = id => { if (!ID.test(id)) return; try { return fs.readdirSync(ruta(id)).find(f => f.endsWith('.md')); } catch {} };
  const lista = () => { let l; try { l = fs.readdirSync(ruta()); } catch { return []; } return l.sort().reverse().flatMap(id => { const f = nota(id); return f ? [{ id, title: f.slice(0, -3), t: +id.slice(0, 13) }] : []; }); };
  function elimina({ file, expect }) {
    file = actual(file); const f = path.join(TASKS, file), o = expect && parse(fs.readFileSync(f, 'utf8'))?.o || {};
    for (const k in expect || {}) if ((o[k] || '') !== expect[k]) throw new Bad(409, 'Otro chat cambió esta nota antes que tú');
    const id = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`, d = guardado.carpeta('papelera', id);
    try { mueve(f, path.join(d, file)); } catch (e) { if (!nota(id)) quita(d); throw e; }
    versiones.saca(file, path.join(d, 'versiones')); return { id };
  }
  // Con el nombre cogido vuelve con « (2)»
  function restaura({ id }) {
    const n = nota(id); if (!n) throw new Bad(404, 'Ya no está en la papelera');
    const base = n.slice(0, -3), ya = new Set(fs.readdirSync(TASKS).filter(f => f.endsWith('.md')).map(f => igual(f.slice(0, -3)))); let t = base, i = 2; while (ya.has(igual(t))) t = `${base} (${i++})`;
    try { mueve(path.join(ruta(id), n), path.join(TASKS, t + '.md')); } catch (e) { throw e.code === 'EEXIST' ? new Bad(409, 'Acaba de aparecer otra tarea con ese nombre. Prueba otra vez') : e; }
    versiones.trae(path.join(ruta(id), 'versiones'), t + '.md'); if (!['versiones', 'privada.txt'].some(n => fs.existsSync(path.join(ruta(id), n)))) quita(ruta(id)); return { file: t + '.md' };
  }
  // Para siempre, y solo las que la página enseñó
  function borra({ ids }) {
    if (!Array.isArray(ids)) throw new Bad(400, 'Faltan las tareas'); let n = 0, sin = 0;
    for (const id of ids) if (!nota(id)) sin++; else try { quita(ruta(id)); n++; } catch { sin++; } return { n, sin };
  }
  // La eliminada con ese nombre, de ahora o de antes, o con ese «id:xxxx»
  const busca = q => lista().find(x => { if (igual(x.title) === igual(q)) return true; const o = parse(fs.readFileSync(path.join(ruta(x.id), x.title + '.md'), 'utf8'))?.o || {}, id = pide(q); return id ? es(o, id) : antiguos(o).some(a => igual(a) === igual(q)); });
  return { elimina, restaura, borra, lista, busca };
};
