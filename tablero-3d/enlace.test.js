// node --test : el enlace a una tarea y a cuál lleva. Sin navegador.
const test = require('node:test'), ok = require('node:assert/strict');
let enlaceA, nombreDe, busca; test.before(async () => { ({ enlaceA, nombreDe, busca } = await import('./enlace.js')); });
const loc = { origin: 'http://127.0.0.1:8765', pathname: '/' }, T = (title, ...antes) => ({ title, antes });
test('ida y vuelta con nombres raros', () => {
  for (const n of ['Montar pagos', 'Año & café = 100% ñ', "¿Qué? (v2)! 'ya' *", 'a+b #1', '🚀 lanzar 👩‍💻', 'x%20y', '../../etc', '<b>hola', 'e\u0301']) { const u = enlaceA(loc, n); ok.equal(nombreDe(new URL(u).hash), n); ok.match(u, /^http:\/\/127\.0\.0\.1:8765\/#tarea=[\w.~%-]+$/); }
});
test('escrito a mano o cortado también se lee', () => { ok.equal(nombreDe('#tarea=Al 100%'), 'Al 100%'); ok.equal(nombreDe('#tarea=caf%C3%A9 50%ZZ'), 'café 50%ZZ'); ok.equal(nombreDe('#tarea=a%C3'), 'a%C3'); ok.equal(nombreDe('#tarea=Hola.md'), 'Hola'); });
test('lo que no es un enlace a una tarea no hace nada', () => { for (const h of ['', '#', '#otra=1', '#tarea=', '#tarea=%20', '#tareas=a']) ok.equal(nombreDe(h), ''); });
test('primero la que se llama así, luego la que se llamó', () => {
  const l = [T('Cobros', 'Pagos'), T('Pagos'), T('Café'), T('Otra', 'Vieja')]; ok.equal(busca(l, 'Pagos').title, 'Pagos'); ok.equal(busca(l, 'Vieja').title, 'Otra'); ok.equal(busca(l, 'Cafe\u0301').title, 'Café'); ok.equal(busca(l, 'café').title, 'Café'); ok.equal(busca(l, 'Caf'), undefined);
});
