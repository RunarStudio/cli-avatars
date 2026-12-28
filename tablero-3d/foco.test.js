// node --test : el haz de la tarea abierta se pone, se mueve y se quita, también en una losa.
const test = require('node:test'), ok = require('node:assert/strict');

function fakeT() {
  class Obj {
    constructor() { this.children = []; this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.rotation = { x: 0, y: 0, z: 0 }; this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(n) { this.x = this.y = this.z = n; } }; this.visible = true; this.userData = {}; }
    add(...xs) { for (const x of xs) { x.parent = this; this.children.push(x); } }
    clear() { this.children = []; }
    traverse(fn) { fn(this); for (const c of this.children) c.traverse ? c.traverse(fn) : fn(c); }
  }
  class Mesh extends Obj { constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; this.isMesh = true; } }
  const geo = () => ({ dispose() { this.gone = true; } });
  return {
    Group: Obj, Mesh,
    CylinderGeometry: function () { return geo(); },
    PlaneGeometry: function () { return geo(); },
    CircleGeometry: function () { return geo(); },
    RingGeometry: function () { return geo(); },
    MeshBasicMaterial: function (o) { return { ...o, dispose() { this.gone = true; } }; },
    CanvasTexture: function () { return { dispose() {} }; },
    AdditiveBlending: 2, DoubleSide: 2, SRGBColorSpace: 'srgb',
  };
}

let crearFoco, coloresDe;
test.before(async () => { ({ crearFoco, coloresDe } = await import('./foco.js')); });

test('cada skin tiene su haz, y uno desconocido cae en Synthwave', () => {
  for (const s of ['pradera', 'mazmorra', 'cyberpunk', 'synthwave', 'playa']) ok.equal(coloresDe(s).length, 4);
  ok.deepEqual(coloresDe('otra'), coloresDe('synthwave'));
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
  const losa = { t: { file: 'Losa.md' }, p: { x: -3, y: 0, z: 4 }, v: { h: .05, losa: 1 } };
  foco.pon(losa, 'playa');
  ok.equal(foco.file, 'Losa.md');
  ok.equal(foco.losa, true);
  ok.equal(foco.grupo.position.z, 4);
  foco.sigue({ ...losa, p: { x: -1, y: .2, z: 4 } });
  ok.equal(foco.grupo.position.x, -1);
  ok.equal(foco.pulsa(1000, 'completas'), true);
  ok.equal(foco.pulsa(1000, 'suaves'), false);
  ok.equal(foco.pulsa(1000, 'quietas'), false);
  foco.quita();
  ok.equal(foco.visible, false);
  ok.equal(foco.file, '');
});
