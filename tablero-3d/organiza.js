// Lo que el dueño le pone a una tarea para organizarse. Todo es opcional: sin ello la nota es como siempre.
const { si } = require('./permanentes.js'), dependencias = require('./dependencias.js');
const CAMPOS = ['favorita', 'madre', 'proyecto', 'ambito', 'talla', 'silenciada', 'recordar'], MARCAS = ['favorita', 'silenciada'], VALEN = { ambito: ['trabajo', 'personal'], talla: ['S', 'M', 'L'] };
// Escrito a mano en la nota también vale «sí» o «true»; lo que no se entiende no cuenta
function lee(k, v) {
  if (MARCAS.includes(k)) return si(v) ? '1' : '';
  if (k === 'madre') return dependencias.junta(dependencias.lee(v).slice(0, 1));
  if (k === 'proyecto') return v.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (k === 'recordar') { v = v.trim().replace(' ', 'T'); return /^~?\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) && !isNaN(new Date(v.replace('~', ''))) ? v : ''; }
  if (k in VALEN) return VALEN[k].find(x => x.toLowerCase() === v.trim().toLowerCase()) || '';
  return v;
}
function limpia(k, v, Bad) { const x = lee(k, v); if (v && !x) throw new Bad(400, 'Valor no válido para ' + k); return x; }
// La madre de una tarea: { n: su nombre, f: su nota }. Un solo nivel, así no hay círculos
const madre = (red, o) => red.de(o.madre)[0];
function validaMadre(l, file, v, Bad) {
  const red = dependencias.mira(l), f = madre(red, { madre: v })?.f, de = t => madre(red, t.o)?.f, no = s => { throw new Bad(422, s); };
  if (!f) no('esa tarea no está en el tablero');
  if (f === file) no('una tarea no puede ser subtarea de sí misma');
  if (de(l.find(t => t.file === f))) no(`«${red.titulo(f)}» ya es una subtarea, y solo hay un nivel`);
  if (l.some(t => t.file !== file && de(t) === file)) no('tiene sus propias subtareas, y solo hay un nivel');
}
const publico = o => Object.fromEntries(CAMPOS.map(k => [k, o[k] || '']));
module.exports = { CAMPOS, lee, limpia, publico, madre, validaMadre };
