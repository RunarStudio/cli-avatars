// Cuándo leyó cada IA la lista con «tarea.js lista <IA>». En lecturas.json, junto a la configuración y por carpeta de tareas; nunca en una nota.
const fs = require('fs'), path = require('path'), cfg = require('./config.js');
const F = path.join(path.dirname(cfg.configPath), 'lecturas.json'), CASA = path.resolve(cfg.tasksDir);
const todas = () => { try { const j = JSON.parse(fs.readFileSync(F, 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
const leidas = () => todas()[CASA] || {};
// Si no se puede escribir, la lista sale igual
function apunta(ia) { const j = todas(), t = `${F}.${process.pid}.tmp-tablero`; try { fs.writeFileSync(t, JSON.stringify({ ...j, [CASA]: { ...j[CASA], [ia]: Date.now() } }, null, 1)); fs.renameSync(t, F); } catch { try { fs.unlinkSync(t); } catch {} } }
module.exports = { leidas, apunta };
