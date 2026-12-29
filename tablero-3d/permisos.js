// Qué IA puede crear tareas con «tarea.js nueva». En permisos.json, junto a la configuración y por carpeta de tareas. Es una norma de la casa, no un candado.
const fs = require('fs'), path = require('path'), cfg = require('./config.js');
const F = path.join(path.dirname(cfg.configPath), 'permisos.json'), CASA = path.resolve(cfg.tasksDir), IAS = ['Claude', 'Cursor', 'Grok'];
const todos = () => { try { const j = JSON.parse(fs.readFileSync(F, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
const crean = () => { const c = todos()[CASA] || {}; return Object.fromEntries(IAS.map(ia => [ia, c[ia] !== false])); };
function pon({ ia, si }) {
  if (!IAS.includes(ia) || typeof si !== 'boolean') throw Object.assign(new Error('permiso no válido'), { code: 400 });
  const t = `${F}.${process.pid}.tmp-tablero`;
  try { fs.writeFileSync(t, JSON.stringify({ ...todos(), [CASA]: { ...crean(), [ia]: si } }, null, 1)); fs.renameSync(t, F); } catch (e) { try { fs.unlinkSync(t); } catch {} throw new Error('no se ha podido guardar: ' + e.message); }
  return { crean: crean() };
}
module.exports = { crean, pon };
