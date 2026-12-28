// node --test : el haz de la tarea abierta se pone, se mueve y se quita, también en una losa, y no tapa el título.
const test = require('node:test'), ok = require('node:assert/strict');

function fakeT() {
  class Obj {
    constructor() { this.children = []; this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.rotation = { x: 0, y: 0, z: 0 }; this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(n) { this.x = this.y = this.z = n; } }; this.visible = true; this.userData = {}; }
    add(...xs) { for (const x of xs) { x.parent = this; this.children.push(x); } }
    clear() { this.children = []; }
    traverse(fn) { fn(this); for (const c of this.children) c.traverse ? c.traverse(fn) : fn(c); }
  }
  class Mesh extends Obj { constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; this.isMesh = true; } }
  const geo = (...args) => ({ args, dispose() { this.gone = true; } });
  return {
    Group: Obj, Mesh,
    CylinderGeometry: function (...a) { return geo(...a); },
    PlaneGeometry: function (...a) { return geo(...a); },
    CircleGeometry: function (...a) { return geo(...a); },
    RingGeometry: function (...a) { return geo(...a); },
    MeshBasicMaterial: function (o) { return { ...o, dispose() { this.gone = true; } }; },
    CanvasTexture: function () { return { dispose() {} }; },
    AdditiveBlending: 2, NormalBlending: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb',
  };
}

let crearFoco, coloresDe, HUECO;
test.before(async () => { ({ crearFoco, coloresDe, HUECO } = await import('./foco.js')); });

test('cada skin tiene su haz, y uno desconocido cae en Synthwave', () => {
  for (const s of ['pradera', 'mazmorra', 'cyberpunk', 'synthwave', 'playa']) ok.equal(coloresDe(s).length, 4);
  ok.deepEqual(coloresDe('otra'), coloresDe('synthwave'));
});

test('el hueco del haz queda fuera de la caja y de la losa', () => {
  const caja = Math.hypot(1.5, .95), losa = Math.hypot(1.61, 1.06);
  ok.ok(HUECO.caja > caja);
  ok.ok(HUECO.losa > losa);
  ok.ok(HUECO.losa > HUECO.caja);
});

test('se enciende en una caja normal y en una losa, no se puede pulsar, y se apaga al cerrar', () => {
  const T = fakeT(), scene = new T.Group();
  const foco = crearFoco(T, scene);
  ok.equal(foco.visible, false);
  const caja = { t: { file: 'Caja.md' }, p: { x: 2, y: 0, z: -1 }, v: { h: 1.4 } };
  foco.pon(caja, 'pradera');
  ok.equal(foco.file, 'Caja.md');
  ok.equal(foco.losa, false);
  ok.equal(foco.visible, true);
  ok.equal(foco.grupo.position.x, 2);
  ok.ok(foco.grupo.children.length >= 3);
  foco.grupo.traverse(m => ok.equal(typeof m.raycast, 'function'));
  ok.equal(foco.grupo.raycast(), undefined);
  const cilindros = foco.grupo.children.filter(m => m.geometry?.args?.[5] === true);
  ok.ok(cilindros.length >= 2, 'hay un haz hueco alrededor y otro que sube desde la tapa');
  for (const haz of cilindros) {
    ok.ok(haz.geometry.args[1] >= HUECO.caja);
    ok.equal(haz.material.depthTest, true);
    ok.ok(haz.material.opacity <= .75);
  }
  const alto = cilindros.find(m => m.material.side === T.DoubleSide);
  ok.ok(alto.position.y > caja.v.h, 'el haz de arriba sube desde la tapa, no atraviesa el título');
  ok.ok(!foco.grupo.children.some(m => m.geometry?.args?.length === 2 && m.geometry.args[1] === 1), 'no hay planos cruzados sobre el título');
  const losa = { t: { file: 'Losa.md' }, p: { x: -3, y: 0, z: 4 }, v: { h: .05, losa: 1 } };
  foco.pon(losa, 'playa');
  ok.equal(foco.file, 'Losa.md');
  ok.equal(foco.losa, true);
  ok.equal(foco.grupo.position.z, 4);
  const hacesLosa = foco.grupo.children.filter(m => m.geometry?.args?.[5] === true);
  ok.ok(hacesLosa.every(m => m.geometry.args[1] >= HUECO.losa));
  ok.ok(hacesLosa.every(m => m.material.side === T.BackSide), 'en la losa el haz no pinta la cara de delante');
  foco.sigue({ ...losa, p: { x: -1, y: .2, z: 4 } });
  ok.equal(foco.grupo.position.x, -1);
  ok.equal(foco.pulsa(1000, 'completas'), true);
  ok.equal(foco.pulsa(1000, 'suaves'), false);
  ok.equal(foco.pulsa(1000, 'quietas'), false);
  foco.quita();
  ok.equal(foco.visible, false);
  ok.equal(foco.file, '');
});
