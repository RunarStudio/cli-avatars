// Dónde se guarda lo de respaldo: copias, versiones y eliminadas. Junto a la configuración y siempre fuera de la carpeta de tareas.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
// La ruta de verdad, aunque el final aún no exista
const real = p => { try { return fs.realpathSync(p); } catch { const d = path.dirname(p); return d === p ? p : path.join(real(d), path.basename(p)); } };
const dentro = (p, de) => { const r = path.relative(real(de), real(p)); return r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r); };
// Entera o nada: se escribe al lado y luego toma su nombre
function escribe(f, b) {
  const t = f + '.tmp'; let fd;
  try { fd = fs.openSync(t, 'w'); fs.writeFileSync(fd, b); fs.fsyncSync(fd); fs.closeSync(fd); fd = undefined; fs.renameSync(t, f); }
  catch (e) { if (fd !== undefined) try { fs.closeSync(fd); } catch {} fs.rmSync(t, { force: true }); throw e; }
}

// Una carpeta por cada carpeta de tareas, para no mezclar las de dos tableros
module.exports = function guardado({ tasksDir, configPath, respaldoDir = '' }) {
  const T = real(tasksDir), llave = process.platform === 'win32' ? T.toLowerCase() : T, sitios = [respaldoDir, path.join(path.dirname(configPath), '.respaldo'), path.join(os.homedir(), '.tablero-3d', 'respaldo')].filter(Boolean), base = sitios.find(p => !dentro(p, T));
  const dir = base && path.join(base, `${path.basename(T)}-${crypto.createHash('sha1').update(llave).digest('hex').slice(0, 8)}`);
  function carpeta(...n) {
    if (!dir) throw new Error('No hay dónde guardar fuera de la carpeta de tareas: pon «respaldoDir» en config.json');
    const d = path.join(dir, ...n); if (fs.existsSync(d)) return d;
    fs.mkdirSync(d, { recursive: true }); const f = path.join(dir, 'carpeta.txt'); if (!fs.existsSync(f)) escribe(f, `Lo que el Tablero 3D guarda de las notas de:\n${T}\n`); return d;
  }
  return { dir, carpeta, escribe, aviso: respaldoDir && base !== respaldoDir ? '«respaldoDir» está dentro de la carpeta de tareas, así que uso otra' : '' };
};
