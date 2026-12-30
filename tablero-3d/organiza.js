// Lo que el dueño le pone a una tarea para organizarse. Todo es opcional: sin ello la nota es como siempre.
const { si } = require('./permanentes.js');
const CAMPOS = ['favorita'], MARCAS = ['favorita'];
// Escrito a mano en la nota también vale «sí» o «true»; lo que no se entiende no cuenta
function lee(k, v) { return MARCAS.includes(k) ? si(v) ? '1' : '' : v; }
function limpia(k, v, Bad) { const x = lee(k, v); if (v && !x) throw new Bad(400, 'Valor no válido para ' + k); return x; }
const publico = o => Object.fromEntries(CAMPOS.map(k => [k, o[k] || '']));
module.exports = { CAMPOS, lee, limpia, publico };
