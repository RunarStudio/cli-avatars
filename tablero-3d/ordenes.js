// La lista de «tarea.js ordenes»: varias órdenes de una IA en JSON, de un archivo o por la entrada. Aquí se lee y se mira su forma; hacerlas es cosa de tarea.js, con las mismas reglas que sueltas.
// [{"orden":"empezar","tarea":"id:k3f9a0c1","next":"Probarlo"},{"orden":"preguntar","tarea":"Otra","pregunta":"¿Sigo?","otras":["Sí","No"]}]
const fs = require('fs'), TOPE = 50, REPITE = ['repite', 'weekdays', 'times_per_week', 'every_n_days'], SI = ['prueba', 'quita', 'permanente'];
const CAMPOS = { empezar: ['next', 'criterio', 'puente'], soltar: ['toca', 'status', 'next', 'criterio', 'prueba', 'nota'], nueva: ['next', 'criterio', 'priority', 'puente', 'permanente', ...REPITE], preguntar: ['pregunta', 'recomendada', 'otras'], permanente: [...REPITE, 'quita'], hecha: ['nota'] };
const mal = m => { throw new Error(m); }, simple = v => typeof v === 'string' || typeof v === 'number';

function trae(archivo) {
  if (!archivo && process.stdin.isTTY) mal('falta la lista: di un archivo .json o mándala por la entrada');
  let b; try { b = fs.readFileSync(archivo || 0); } catch (e) { mal(archivo ? `no puedo leer «${archivo}»: ${e.code}` : 'no ha llegado ninguna lista por la entrada'); }
  const s = b.toString('utf8'); if (!Buffer.from(s).equals(b)) mal('la lista no está en UTF-8');
  try { return JSON.parse(s.replace(/^\uFEFF/, '')); } catch (e) { mal('la lista no es JSON: ' + e.message); }
}
// De un objeto a lo mismo que saldría de escribirla suelta
function una(x, i, bot) {
  const no = m => mal(`orden ${i + 1}: ${m}`); if (!x || typeof x !== 'object' || Array.isArray(x)) no('tiene que ser un objeto');
  const { orden, tarea, ...resto } = x, vale = Object.hasOwn(CAMPOS, orden) ? CAMPOS[orden] : no(`«${orden ?? ''}» no puede ir en una lista: usa ${Object.keys(CAMPOS).join(', ')}`), opt = bot ? { bot } : {};
  if (typeof tarea !== 'string' || !tarea.trim()) no('falta «tarea», con su título o su id:xxxx');
  for (const [k, v] of Object.entries(resto)) {
    if (k !== 'bot' && !vale.includes(k)) no(`«${k}» no es de «${orden}»: admite ${vale.join(', ')} y bot`);
    if (SI.includes(k) ? typeof v !== 'boolean' : !(simple(v) || ['otras', 'weekdays'].includes(k) && Array.isArray(v) && v.every(simple))) no(`«${k}» ${SI.includes(k) ? 'es true o false' : 'tiene que ser texto'}`);
    if (v !== false) opt[k] = v === true ? '1' : Array.isArray(v) ? v.join(k === 'otras' ? ' | ' : ',') : String(v);
  }
  const { pregunta, ...o } = opt; return { cmd: orden, title: tarea, pregunta, opt: o };
}
function lee(archivo, bot) {
  const l = trae(archivo); if (!Array.isArray(l) || !l.length) mal('la lista tiene que ser [ … ], con una orden al menos');
  if (l.length > TOPE) mal(`son ${l.length} órdenes y caben ${TOPE}: pártela en varias listas`); return l.map((x, i) => una(x, i, bot));
}
module.exports = { TOPE, lee };
