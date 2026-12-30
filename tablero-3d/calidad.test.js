// node --test : cuándo baja la calidad, hasta dónde y cuándo vuelve.
const test = require('node:test'), ok = require('node:assert/strict');
let C; test.before(async () => { C = await import('./calidad.js'); });
function monta(skin = { hierba: 1, siega() {} }) {
  let reloj = 0, ratio = 2; const g = {}, sol = { castShadow: true }, e = { skin }, store = { get: (k, d) => g[k] ?? d, set: (k, v) => { g[k] = v; } };
  const c = C.crearCalidad({ R: { getPixelRatio: () => ratio, setPixelRatio: n => { ratio = n; } }, sol, store, skin: () => e.skin, dpr: () => 3, ahora: () => reloj });
  const va = (ms, dura, seguido = true) => { for (let t = 0; t < dura; t += ms) { reloj += ms; c.mira(seguido, ms); c.aplica(); } }; va(16, 5e3);
  return { c, e, g, sol, va, ratio: () => ratio };
}
test('si va bien, o a 30 por segundo, no baja', () => { const { c, va } = monta(); va(16, 2e4); va(33.4, 2e4); ok.equal(c.nivel, 0); });
test('a tirones baja de uno en uno, con pausa, y se queda en el último', () => {
  const { c, e, sol, va, ratio } = monta(), pasos = []; for (let i = 0; i < 60; i++) { va(60, 480); if (pasos.at(-1) !== c.nivel) pasos.push(c.nivel); if (c.nivel === 1) ok.deepEqual([ratio(), sol.castShadow], [2, false]); }
  ok.deepEqual(pasos, [0, 1, 2, 3]); ok.deepEqual([ratio(), sol.castShadow, e.skin.hierba], [1.4, false, 0]);
  va(16, 6e4); ok.equal(c.nivel, 3, 'no vuelve a subir sola');
});
test('un parón, la carga o fotogramas sueltos no cuentan', () => {
  const { c, va } = monta(); va(900, 900); va(16, 3e3); va(60, 1300); va(16, 3e3); ok.equal(c.nivel, 0); va(100, 3e4, false); ok.equal(c.nivel, 0);
  c.nueva(); va(60, 3500); ok.equal(c.nivel, 0, 'recién puesta, espera');
});
test('otra skin empieza completa, y la hierba vuelve a la que tenía', () => {
  const { c, e, sol, va, ratio } = monta({ hierba: .6, siega() {} }), a = e.skin; va(60, 4e4); ok.equal(a.hierba, 0); e.skin = { nombre: 'sin hierba' }; c.nueva(); c.aplica();
  ok.deepEqual([c.nivel, ratio(), sol.castShadow, a.hierba], [0, 2, true, .6]); va(60, 4e4); ok.equal(c.nivel, 2, 'sin hierba, dos pasos');
});
test('«siempre completa» no baja, y si ya había bajado, sube', () => {
  const { c, g, sol, va, ratio } = monta(); va(60, 9e3); ok.ok(c.nivel > 0); c.pon(true); c.aplica(); ok.deepEqual([c.nivel, ratio(), sol.castShadow, g.calidad], [0, 2, true, 'completa']); va(60, 4e4); ok.equal(c.nivel, 0);
});
test('la nitidez nunca baja de lo que se lee', () => { for (const d of [1, 1.25, 1.5, 2, 3]) { const m = C.nitidez(d, true); ok.ok(m < C.nitidez(d) && m >= .8 && (d < 2 || m === 1.4), d + ' ' + m); } });
