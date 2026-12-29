// El foco de la tarea abierta: un aro de color alrededor de la caja y un haz hueco que sube desde el borde. No tapa el título. No se puede pulsar.
export const HAZ = {
  pradera: ['#b6ff3a', '#2dff9a', '#ffd24a', '#7af0ff'],
  mazmorra: ['#ffe7a3', '#ffb347', '#ff7a4a', '#fff8e0'],
  cyberpunk: ['#e9ff3b', '#19d3c5', '#ff4fd8', '#ffffff'],
  synthwave: ['#ff4fb8', '#a63dff', '#4ad4ff', '#ffe66b'],
  playa: ['#ff9474', '#27aaa6', '#ffe08a', '#ffffff'],
};
export const coloresDe = skin => HAZ[skin] || HAZ.synthwave;
// Radio del hueco: fuera de la caja (3 × 1.9) y de la losa, para que el haz no cruce la cara de arriba.
export const HUECO = { caja: 1.92, losa: 2.14 };
const CLARA = { playa: 1 };

const noPick = o => { o.raycast = () => {}; o.traverse?.(m => { m.raycast = () => {}; }); };

function lienzo(T, w, h, pinta) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h; pinta(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function mapaHaz(T, cols) {
  return lienzo(T, 64, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, h, 0, 0);
    q.addColorStop(0, cols[0]); q.addColorStop(.28, cols[1]); q.addColorStop(.62, cols[2]); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    const borde = g.createLinearGradient(0, 0, w, 0);
    borde.addColorStop(0, 'rgba(0,0,0,.45)'); borde.addColorStop(.16, 'rgba(0,0,0,0)'); borde.addColorStop(.84, 'rgba(0,0,0,0)'); borde.addColorStop(1, 'rgba(0,0,0,.45)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = borde; g.fillRect(0, 0, w, h);
  });
}

function mapaAro(T, cols) {
  return lienzo(T, 256, 256, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const q = g.createRadialGradient(cx, cy, 70, cx, cy, 124);
    q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.18, cols[0]); q.addColorStop(.48, cols[1]); q.addColorStop(.78, cols[2]); q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q; g.beginPath(); g.arc(cx, cy, 124, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(cx, cy, 78, 0, Math.PI * 2); g.fillStyle = '#000'; g.fill();
  });
}

export function crearFoco(T, scene) {
  const g = new T.Group();
  g.name = 'foco'; g.visible = false; noPick(g); scene.add(g);
  let file = '', losa = false, skin = '', haz = null, suelo = null, aro = null, anillo = null, corona = null, mats = [];

  function suelta() {
    for (const m of [...g.children]) { m.geometry?.dispose?.(); m.material?.map?.dispose?.(); m.material?.dispose?.(); }
    g.clear(); haz = suelo = aro = anillo = corona = null; mats = [];
  }

  function arma(id, esLosa) {
    suelta(); skin = id; losa = !!esLosa;
    const cols = coloresDe(id), r = losa ? HUECO.losa : HUECO.caja, clara = !!CLARA[id];
    const mezcla = clara ? T.NormalBlending : T.AdditiveBlending;
    const suma = { transparent: true, depthWrite: false, blending: mezcla, side: T.DoubleSide };
    const hazMap = mapaHaz(T, cols), aroMap = mapaAro(T, cols);
    const matHaz = new T.MeshBasicMaterial({ ...suma, map: hazMap || undefined, color: hazMap ? 0xffffff : cols[1], opacity: clara ? .72 : .7, side: losa ? T.BackSide : T.DoubleSide });
    const matSuelo = new T.MeshBasicMaterial({ ...suma, map: hazMap || undefined, color: hazMap ? 0xffffff : cols[1], opacity: clara ? .5 : .48, side: T.BackSide });
    const matAro = new T.MeshBasicMaterial({ ...suma, map: aroMap || undefined, color: aroMap ? 0xffffff : cols[0], opacity: clara ? .78 : .68 });
    const matAnillo = new T.MeshBasicMaterial({ ...suma, color: cols[2], opacity: clara ? .82 : .78 });
    const matCorona = new T.MeshBasicMaterial({ ...suma, color: cols[0], opacity: clara ? .8 : .74 });
    haz = new T.Mesh(new T.CylinderGeometry(r * 1.16, r * 1.02, 1, 40, 1, true), matHaz);
    suelo = new T.Mesh(new T.CylinderGeometry(r * 1.04, r, 1, 40, 1, true), matSuelo);
    aro = new T.Mesh(new T.CircleGeometry(r + .72, 48), matAro); aro.rotation.x = -Math.PI / 2;
    anillo = new T.Mesh(new T.RingGeometry(r - .06, r + .28, 48), matAnillo); anillo.rotation.x = -Math.PI / 2;
    corona = new T.Mesh(new T.RingGeometry(r - .04, r + .16, 48), matCorona); corona.rotation.x = -Math.PI / 2;
    aro.position.y = .04; anillo.position.y = .06;
    for (const m of [haz, suelo, aro, anillo, corona]) { m.renderOrder = 3; m.material.depthTest = true; }
    g.add(aro, anillo, corona, suelo, haz); noPick(g);
    mats = [matHaz, matSuelo, matAro, matAnillo, matCorona];
  }

  function coloca(b) {
    if (!b) return;
    const cima = Math.max(b.v?.h || 0, losa ? .1 : .22);
    const alto = losa ? 2.8 : 3.05;
    g.position.set(b.p.x, b.p.y || 0, b.p.z);
    if (suelo) { suelo.scale.set(1, cima + alto, 1); suelo.position.y = (cima + alto) / 2; }
    if (haz) { haz.scale.set(1, alto, 1); haz.position.y = cima + alto / 2; }
    if (corona) corona.position.y = cima + .03;
  }

  return {
    get file() { return file; },
    get losa() { return losa; },
    get grupo() { return g; },
    get visible() { return !!g.visible; },
    pon(b, id = skin || 'synthwave') {
      if (!b) return this.quita();
      const nueva = b.t?.file || b.file || '';
      const esLosa = !!(b.v?.losa || b.losa);
      if (!haz || skin !== id || losa !== esLosa) arma(id, esLosa);
      file = nueva; g.visible = true; coloca(b);
      return this;
    },
    sigue(b) { if (!g.visible || !b) return; coloca(b); },
    quita() { g.visible = false; file = ''; losa = false; },
    // completas: late un poco. suaves y quietas: el haz se queda quieto.
    pulsa(now, nivel) {
      if (!g.visible) return false;
      const late = nivel === 'completas';
      const s = late ? .84 + .16 * Math.sin(now / 900) : 1;
      const clara = !!CLARA[skin];
      const base = clara ? [.72, .5, .78, .82, .8] : [.7, .48, .68, .78, .74];
      mats.forEach((m, i) => { m.opacity = base[i] * s; });
      if (anillo) anillo.scale.setScalar(late ? 1 + .035 * Math.sin(now / 700) : 1);
      return late;
    },
  };
}
