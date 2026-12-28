// El foco de la tarea abierta: un haz de color que sube desde el suelo y un aro bajo la caja. No se puede pulsar.
export const HAZ = {
  pradera: ['#b6ff3a', '#2dff9a', '#ffd24a', '#7af0ff'],
  mazmorra: ['#ffe7a3', '#ffb347', '#ff7a4a', '#fff8e0'],
  cyberpunk: ['#e9ff3b', '#19d3c5', '#ff4fd8', '#ffffff'],
  synthwave: ['#ff4fb8', '#a63dff', '#4ad4ff', '#ffe66b'],
  playa: ['#ff9474', '#27aaa6', '#ffe08a', '#ffffff'],
};
export const coloresDe = skin => HAZ[skin] || HAZ.synthwave;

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
    q.addColorStop(0, cols[0]); q.addColorStop(.32, cols[1]); q.addColorStop(.68, cols[2]); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    const borde = g.createLinearGradient(0, 0, w, 0);
    borde.addColorStop(0, 'rgba(0,0,0,1)'); borde.addColorStop(.22, 'rgba(0,0,0,0)'); borde.addColorStop(.78, 'rgba(0,0,0,0)'); borde.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = borde; g.fillRect(0, 0, w, h);
  });
}

function mapaAro(T, cols) {
  return lienzo(T, 256, 256, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const q = g.createRadialGradient(cx, cy, 18, cx, cy, 124);
    q.addColorStop(0, cols[0]); q.addColorStop(.34, cols[1]); q.addColorStop(.7, cols[2]); q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q; g.beginPath(); g.arc(cx, cy, 124, 0, Math.PI * 2); g.fill();
  });
}

export function crearFoco(T, scene) {
  const g = new T.Group();
  g.name = 'foco'; g.visible = false; noPick(g); scene.add(g);
  let file = '', losa = false, skin = '', haz = null, aro = null, anillo = null, mats = [];

  function suelta() {
    for (const m of [...g.children]) { m.geometry?.dispose?.(); m.material?.map?.dispose?.(); m.material?.dispose?.(); }
    g.clear(); haz = aro = anillo = null; mats = [];
  }

  function arma(id) {
    suelta(); skin = id;
    const cols = coloresDe(id), suma = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide };
    const hazMap = mapaHaz(T, cols), aroMap = mapaAro(T, cols);
    const matHaz = new T.MeshBasicMaterial({ ...suma, map: hazMap || undefined, color: hazMap ? 0xffffff : cols[1], opacity: .92 });
    const matAro = new T.MeshBasicMaterial({ ...suma, map: aroMap || undefined, color: aroMap ? 0xffffff : cols[0], opacity: .88 });
    const matAnillo = new T.MeshBasicMaterial({ ...suma, color: cols[2], opacity: .95 });
    haz = new T.Mesh(new T.CylinderGeometry(.55, 1.25, 1, 32, 1, true), matHaz);
    const plano = new T.PlaneGeometry(2.3, 1);
    const vela = new T.Mesh(plano, matHaz), vela2 = new T.Mesh(plano, matHaz);
    vela2.rotation.y = Math.PI / 2;
    haz.userData.velas = [vela, vela2];
    aro = new T.Mesh(new T.CircleGeometry(2.15, 48), matAro); aro.rotation.x = -Math.PI / 2;
    anillo = new T.Mesh(new T.RingGeometry(1.2, 1.85, 48), matAnillo); anillo.rotation.x = -Math.PI / 2;
    aro.position.y = .04; anillo.position.y = .06;
    for (const m of [haz, vela, vela2, aro, anillo]) { m.renderOrder = 4; m.material.depthTest = false; }
    g.add(aro, anillo, haz, vela, vela2); noPick(g); mats = [matHaz, matAro, matAnillo];
  }

  function coloca(b) {
    if (!b) return;
    const alto = Math.max(b.v?.h || 0, losa ? .2 : .6) + (losa ? 2.6 : 2.9);
    g.position.set(b.p.x, b.p.y || 0, b.p.z);
    if (haz) {
      const ancho = losa ? 1.18 : 1;
      haz.scale.set(ancho, alto, ancho); haz.position.y = alto / 2;
      for (const v of haz.userData.velas || []) { v.scale.set(ancho, alto, 1); v.position.y = alto / 2; }
    }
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
      if (!haz || skin !== id) arma(id);
      file = nueva; losa = esLosa; g.visible = true; coloca(b);
      return this;
    },
    sigue(b) { if (!g.visible || !b) return; coloca(b); },
    quita() { g.visible = false; file = ''; losa = false; },
    // completas: late un poco. suaves y quietas: el haz se queda quieto.
    pulsa(now, nivel) {
      if (!g.visible) return false;
      const late = nivel === 'completas';
      const s = late ? .82 + .18 * Math.sin(now / 900) : 1;
      for (const m of mats) m.opacity = (m === mats[0] ? .62 : .82) * s;
      if (anillo) anillo.scale.setScalar(late ? 1 + .04 * Math.sin(now / 700) : 1);
      return late;
    },
  };
}
