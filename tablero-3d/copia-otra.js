// Copia diaria a otra carpeta o disco. Apagada si config.json no trae «copiaOtra». El destino no se puede poner desde el tablero.
const fs = require('fs'), path = require('path');
const NOMBRE = /^tablero-copia-\d{4}-\d\d-\d\d-\d{6}-\d+-notas\.zip$/, TOPE = 14;
const dentro = (p, de) => { const r = path.relative(path.resolve(de), path.resolve(p)); return r === '' || (r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r)); };

module.exports = function copiaOtra({ TASKS, destino = '', guardado, ahora = () => new Date(), tope = TOPE }) {
  let error = '', aviso = '';
  const lista = () => { try { return fs.readdirSync(destino).filter(f => NOMBRE.test(f)).sort(); } catch { return []; } };
  function miraDestino() {
    aviso = ''; error = '';
    if (!destino) return false;
    if (dentro(destino, TASKS)) { error = 'La copia extra no puede ir dentro de la carpeta de tareas.'; return false; }
    try { if (!fs.statSync(destino).isDirectory()) { error = '«copiaOtra» no es una carpeta.'; return false; } }
    catch { aviso = 'No encuentro la carpeta de la copia extra. ¿Está el disco conectado?'; return false; }
    return true;
  }
  function limpia() {
    const l = lista();
    for (const f of l.slice(0, Math.max(0, l.length - tope))) fs.rmSync(path.join(destino, f), { force: true });
  }
  function haz(origen) {
    if (!destino) return;
    if (!miraDestino()) return;
    try {
      const zips = (() => { try { return fs.readdirSync(path.join(guardado.dir, 'copias')).filter(f => f.startsWith('copia-') && f.endsWith('.zip')).sort(); } catch { return []; } })();
      const ultimo = zips.at(-1); if (!ultimo) return;
      const t = ahora(), d2 = n => String(n).padStart(2, '0');
      const nombre = `tablero-copia-${t.getFullYear()}-${d2(t.getMonth() + 1)}-${d2(t.getDate())}-${d2(t.getHours())}${d2(t.getMinutes())}${d2(t.getSeconds())}-${(/-(\d+)-notas\.zip$/.exec(ultimo) || [])[1] || 0}-notas.zip`;
      const ya = lista().at(-1);
      if (ya && ya.slice(14, 24) === nombre.slice(14, 24)) return;
      fs.copyFileSync(path.join(guardado.carpeta('copias'), ultimo), path.join(destino, nombre));
      limpia(); error = '';
    } catch (e) { error = 'No he podido dejar la copia extra: ' + e.message; }
  }
  function estado() {
    if (!destino) return { activa: false };
    miraDestino();
    const l = lista();
    return { activa: true, n: l.length, ultima: l.at(-1) || '', aviso, error, destino };
  }
  return { haz, estado };
};
