// node --test : por dónde se desliza una caja que cambia de zona.
const test = require('node:test'), ok = require('node:assert/strict');
const cerca = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 1e-6;
test('sin nada en medio va recta y pegada al suelo, y acaba donde debe', async () => {
  const { traza } = await import('./viaje.js'), a = { x: 0, z: 0 }, b = { x: 9, z: 4 }, r = traza(a, b);
  ok.ok(cerca(r[0], a) && cerca(r.at(-1), b)); ok.ok(r.every(p => p.y === 0)); ok.ok(Math.abs(r.at(-1).d - Math.hypot(9, 4)) < .01);
});
test('rodea lo que puede rodear, sin levantarse', async () => {
  const { traza } = await import('./viaje.js'), r = traza({ x: 0, z: 0 }, { x: 14, z: 0 }, [{ x: 7, z: 0, h: 1 }, { x: 7, z: -2.2, h: 1 }, { x: 0, z: 4.4, h: .5 }]);
  ok.ok(r.every(p => p.y === 0)); ok.ok(r.some(p => Math.abs(p.z) > 1.9));
});
test('lo que no puede rodear lo pasa por encima, lo justo, y se posa al llegar', async () => {
  const { traza } = await import('./viaje.js'), otras = []; for (let z = -3; z < 4; z++) otras.push({ x: 7, z: z * 2.2, h: .5 });
  const r = traza({ x: 0, z: 0 }, { x: 14, z: 0 }, otras); for (const p of r) for (const o of otras) if (Math.abs(p.x - o.x) < 3 && Math.abs(p.z - o.z) < 1.9) ok.ok(p.y >= o.h);
  ok.ok(Math.max(...r.map(p => p.y)) < .7); ok.equal(r[0].y, 0); ok.equal(r.at(-1).y, 0);
});
