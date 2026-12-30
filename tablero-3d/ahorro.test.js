// node --test : el ahorro de batería manda mientras está puesto y no toca lo que eligió el dueño.
const test = require('node:test'), ok = require('node:assert/strict');
const casa = g => ({ get: (k, d) => g[k] ?? d, set: (k, v) => { g[k] = v; } });
test('quieto, en calma y con la calidad baja; al apagarlo vuelve lo elegido', async () => {
  const [{ crearAhorro }, { crearMovimiento, mov }, { crearCalma }, { crearCalidad }] = await Promise.all(['ahorro', 'movimiento', 'calma', 'calidad'].map(f => import(`./${f}.js`)));
  for (const animaciones of ['completas', 'suaves', 'quietas']) for (const skin of [{}, { hierba: 90, siega() {} }]) {
    const g = { animaciones, calma: false, calidad: 'completa' }, store = casa(g), sol = {}; let r = 1;
    const a = crearAhorro({ store, cambia() { m.mide(); q.repasa(); q.aplica(); } }), ahorra = () => a.si;
    const m = crearMovimiento({ store, sistema: { matches: false }, cambia() {}, ahorra }), c = crearCalma({ store, cambia() {}, ahorra });
    const q = crearCalidad({ R: { getPixelRatio: () => r, setPixelRatio: n => { r = n; } }, sol, store, skin: () => skin, dpr: () => 2, ahorra }), hierba = skin.hierba;
    q.aplica(); a.pon(true);
    ok.deepEqual([m.nivel, m.suyo, mov.quieto, mov.suave, c.si, c.pocas(9), sol.castShadow, r], ['quietas', animaciones, true, false, true, 3, false, 1.4]);
    if (hierba) ok.equal(skin.hierba, 0);
    ok.deepEqual([g.animaciones, g.calma, g.calidad], [animaciones, false, 'completa'], 'no reescribe nada');
    a.pon(false);
    ok.deepEqual([m.nivel, mov.quieto, c.si, sol.castShadow, r, q.nivel, skin.hierba], [animaciones, animaciones === 'quietas', false, true, 2, 0, hierba]);
  }
});
test('se acuerda en este navegador', async () => {
  const { crearAhorro } = await import('./ahorro.js'), g = {}; crearAhorro({ store: casa(g), cambia() {} }).pon(true);
  ok.equal(crearAhorro({ store: casa(g), cambia() {} }).si, true);
});
