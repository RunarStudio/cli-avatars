// Las respuestas que el dueño guarda para reutilizarlas. En frecuentes.json, junto a la configuración y por carpeta de tareas: el PC y el móvil ven las mismas.
const fs = require('fs'), path = require('path'), cfg = require('./config.js');
const F = path.join(path.dirname(cfg.configPath), 'frecuentes.json'), CASA = path.resolve(cfg.tasksDir), TOPE = 20, LARGO = 500;
const limpia = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '', mal = (m, code = 400) => Object.assign(new Error(m), { code });
const todas = () => { try { const j = JSON.parse(fs.readFileSync(F, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
const lista = () => { const l = todas()[CASA]; return Array.isArray(l) ? [...new Set(l.map(limpia).filter(Boolean))].slice(0, TOPE) : []; };
// s sola: se añade. s y antes: cambia una. antes sola: se borra
function pon({ s, antes }) {
  const l = lista(), n = limpia(s), i = antes === undefined ? -1 : l.indexOf(limpia(antes));
  if (n.length > LARGO) throw mal(`pasa de ${LARGO} letras`);
  if (antes === undefined && !n) throw mal('está vacía');
  if (antes !== undefined && i < 0) throw mal('esa ya no está', 409);
  if (n && l.some((x, k) => x === n && k !== i)) throw mal('ya la tienes');
  if (i < 0) { if (l.length >= TOPE) throw mal(`ya hay ${TOPE}, borra una antes`); l.push(n); } else if (n) l[i] = n; else l.splice(i, 1);
  const t = `${F}.${process.pid}.tmp-tablero`;
  try { fs.writeFileSync(t, JSON.stringify({ ...todas(), [CASA]: l }, null, 1)); fs.renameSync(t, F); } catch (e) { try { fs.unlinkSync(t); } catch {} throw new Error('no se ha podido guardar: ' + e.message); }
  return { frecuentes: l };
}
module.exports = { lista, pon, TOPE };
