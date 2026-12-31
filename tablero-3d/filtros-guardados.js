// Los filtros que el dueño guarda con un nombre. En filtros-guardados.json, junto a la configuración y por carpeta de tareas: el PC y el móvil ven los mismos.
const fs = require('fs'), path = require('path'), cfg = require('./config.js');
const F = path.join(path.dirname(cfg.configPath), 'filtros-guardados.json'), CASA = path.resolve(cfg.tasksDir), TOPE = 12, LARGO = 40;
const limpia = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '', mal = (m, code = 400) => Object.assign(new Error(m), { code });
const todos = () => { try { const j = JSON.parse(fs.readFileSync(F, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
// La cámara de una vista, si la lleva: la de vista-guardada.js, con la columna que miraba (c) y si era de un teléfono (tel)
const camara = v => { if (!v || typeof v !== 'object' || ![v.az, v.el, v.zoom].every(Number.isFinite)) return undefined; const { az, el, zoom, x, z } = v; return { az, el, zoom, ...([x, z].every(Number.isFinite) && { x, z }), entero: v.entero === true, tel: v.tel === true, c: /^[a-z]{1,20}$/.test(v.c) ? v.c : '' }; };
// n: su nombre. l: los filtros puestos. q: lo que se busca. v: la cámara, si se guardó con ella
const sanea = x => ({ n: limpia(x?.n), l: Array.isArray(x?.l) ? [...new Set(x.l.map(limpia).filter(f => f && f.length <= 200))].slice(0, 40) : [], q: limpia(x?.q).slice(0, 200), ...(v => v && { v })(camara(x?.v)) });
const lista = () => { const l = todos()[CASA]; return Array.isArray(l) ? l.map(sanea).filter(x => x.n && (x.l.length || x.q)).slice(0, TOPE) : []; };
// n, l y q: se añade. antes y n: cambia de nombre. antes solo: se borra
function pon({ antes, ...x }) {
  const l = lista(), nuevo = sanea(x), { n } = nuevo, i = antes === undefined ? -1 : l.findIndex(y => y.n === limpia(antes)), igual = y => y.n.toLowerCase() === n.toLowerCase();
  if (n.length > LARGO) throw mal(`el nombre pasa de ${LARGO} letras`);
  if (antes !== undefined && i < 0) throw mal('ese ya no está', 409);
  if (antes === undefined && !n) throw mal('le falta un nombre');
  if (n && l.some((y, k) => k !== i && igual(y))) throw mal('ya tienes uno con ese nombre');
  if (i >= 0) { if (n) l[i].n = n; else l.splice(i, 1); }
  else { if (!nuevo.l.length && !nuevo.q) throw mal('no hay ningún filtro puesto'); if (l.length >= TOPE) throw mal(`ya hay ${TOPE}, borra uno antes`); l.push(nuevo); }
  const t = `${F}.${process.pid}.tmp-tablero`;
  try { fs.writeFileSync(t, JSON.stringify({ ...todos(), [CASA]: l }, null, 1)); fs.renameSync(t, F); } catch (e) { try { fs.unlinkSync(t); } catch {} throw new Error('no se ha podido guardar: ' + e.message); }
  return { filtros: l };
}
module.exports = { lista, pon, TOPE };
