// node --test : qué cuenta como fecha en un siguiente paso. Pásalo si tocas fecha-paso.js
const test = require('node:test'), ok = require('node:assert/strict');
let fechaEn; test.before(async () => { ({ fechaEn } = await import('./fecha-paso.js')); });

test('fechas claras', () => {
  for (const [s, f] of [['Entregar el 31/12', '31/12'], ['31/12 sin falta', '31/12'], ['Para 2027-01-15.', '2027-01-15'], ['Llamar el 5 de enero', '5 de enero'], ['El primero de marzo', 'primero de marzo'], ['Mañana, repasar', 'Mañana'], ['Pasado mañana lo miro', 'Pasado mañana'], ['Quedar el lunes', 'el lunes'], ['Antes del próximo viernes', 'del próximo viernes'], ['el 3/4 a las 10', '3/4'], ['reunión 03/04', '03/04'], ['Cerrar 1/2/2027', '1/2/2027']]) ok.equal(fechaEn(s), f, s);
});
test('lo dudoso no', () => {
  for (const s of ['', undefined, 'Subir a la 2.31.12', 'v31/12', 'Van 3/4 de los pasos', 'Soporte 24/7', 'A las 10:30', 'Por la mañana', 'Revisar cada mañana', 'los lunes toca copia', 'rama fix/31/12', '31/13', '31/02', '32 de enero', '2027-13-01', 'pedido 12-2027-01-15', '80/100', 'Hablar con Domingo', '15/12%', 'mañanas libres']) ok.equal(fechaEn(s), '', String(s));
});
