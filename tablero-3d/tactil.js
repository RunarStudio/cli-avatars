// Feedback táctil al interactuar con tareas: hundir, contorno, sombra, rótulo, rebote, destello, desliz, respuesta, invocar y deshacer.
// Las curvas y estados no tocan el DOM: la prueba tactil.test.js las cubre. crearTactil() pinta en la escena.

export const ZONAS = { mine: 'Me toca', claude: 'IAs', wait: 'Otros / espera', parked: 'Aparcado', done: 'Hecho' };
export const HUNDE_MS = 240, REBOTE_MS = 380, FLASH_MS = 420, UNDO_MS = 900, CHECK_MS = 900, INVOCA_MS = 1100, PLIEGA_MS = 280, DESLIZA_MS = 420;
export const HUNDE_Y = .14, REBOTE_Y = .2;

export const nombreZona = id => ZONAS[id] || '';

// Completas y sin calma: hay hundido, rebote y desliz. Suaves y quietas, o calma: el estado cambia de golpe y queda el color o el ✓.
export const fisico = (nivel, calma) => nivel === 'completas' && !calma;

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const suave = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Hundido al pulsar: baja, rebota un poco y vuelve a 0. t en ms.
export function curvaHunde(t, nivel = 'completas', calma = false) {
  if (!fisico(nivel, calma) || t <= 0 || t >= HUNDE_MS) return 0;
  const k = t / HUNDE_MS;
  return -HUNDE_Y * Math.sin(Math.PI * k) * Math.exp(-1.15 * k);
}

// Rebote al soltar: sube, baja un poco y se asienta. t en ms.
export function curvaRebote(t, nivel = 'completas', calma = false) {
  if (!fisico(nivel, calma) || t <= 0 || t >= REBOTE_MS) return 0;
  const k = t / REBOTE_MS;
  return REBOTE_Y * Math.sin(2 * Math.PI * k) * Math.exp(-2.3 * k);
}

export function offsetY(file, ahora, estado, nivel, calma) {
  if (!file || !estado) return 0;
  let y = 0;
  if (estado.hunde?.file === file) y += curvaHunde(ahora - estado.hunde.t, nivel, calma);
  if (estado.rebote?.file === file) y += curvaRebote(ahora - estado.rebote.t, nivel, calma);
  return y;
}

export function contornoHover({ hover, drag, file } = {}) {
  return !!(file && hover && hover === file && !drag);
}

export function arrastreVista({ on, zona, hueco } = {}) {
  const rotulo = on && zona ? nombreZona(zona) : '';
  return { sombra: !!on, hueco: !!(on && hueco), rotulo, zona: rotulo ? zona : '' };
}

export function interpola(de, a, t, dur, nivel = 'completas', calma = false) {
  const quieto = !fisico(nivel, calma) || !(dur > 0);
  const k = quieto ? 1 : clamp(t / dur, 0, 1), s = quieto ? 1 : suave(k);
  return { x: de.x + (a.x - de.x) * s, z: de.z + (a.z - de.z) * s, k, hecho: k >= 1 };
}

export function marcaGuardado(ok) {
  return ok ? { texto: '✓', clase: 'tactil-ok', ms: CHECK_MS } : { texto: '', clase: '', ms: 0 };
}

export function marcaRespuesta({ elegida, enviando, confirmada } = {}) {
  return { check: !!elegida, marca: elegida ? '✓' : '', enviando: !!enviando, plegado: !!confirmada, ms: confirmada ? PLIEGA_MS : 0 };
}

export function senalDeshacer({ file, zonaAntes, zonaAhora } = {}) {
  if (!file) return { file: '', luz: false, vuelve: false, ms: 0 };
  return { file, luz: true, vuelve: !!(zonaAntes && zonaAhora && zonaAntes !== zonaAhora), ms: UNDO_MS };
}

export function reaccionInvoca({ ia, nivel = 'completas', calma = false } = {}) {
  return { ia: ia || '', gira: fisico(nivel, calma), paso: fisico(nivel, calma), boton: 'Invocado', ms: INVOCA_MS };
}

export function destello(t, nivel = 'completas', calma = false) {
  if (t < 0 || t >= FLASH_MS) return 0;
  if (!fisico(nivel, calma)) return t < FLASH_MS * .55 ? .55 : 0;
  return Math.sin(Math.PI * clamp(t / FLASH_MS, 0, 1));
}

export function luzDeshacer(t, nivel = 'completas', calma = false) {
  if (t < 0 || t >= UNDO_MS) return 0;
  if (!fisico(nivel, calma) || calma) return t < UNDO_MS * .7 ? 1 : 0;
  return Math.min(1, (UNDO_MS - t) / 280);
}

const noPick = o => { o.raycast = () => {}; o.traverse?.(m => { m.raycast = () => {}; }); };

function marco(T, w, d, r) {
  const s = new T.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function aro(T, BW, BD, m, g) {
  const s = marco(T, BW + m + g, BD + m + g, .18); s.holes.push(marco(T, BW + m, BD + m, .14));
  return new T.ShapeGeometry(s, 4).rotateX(-Math.PI / 2);
}

export function crearTactil(T, scene, { BW, BD, caja, despierta, cam, cv }) {
  const estado = { hunde: null, rebote: null, flash: null, undo: null, hover: '', drag: null };
  const linea = (w, d, color, opacity) => {
    const o = new T.Mesh(aro(T, BW, BD, w, d), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    o.renderOrder = 4; noPick(o); return o;
  };
  const hoverG = new T.Group(); hoverG.visible = false; hoverG.add(linea(.04, .1, '#101418', .7), linea(.08, .06, '#ffffff', 1)); scene.add(hoverG);
  const undoG = new T.Group(); undoG.visible = false; undoG.add(linea(.02, .22, '#101418', .55), linea(.08, .16, '#ffe08a', 1)); scene.add(undoG);
  const flashG = new T.Group(); flashG.visible = false;
  const flashM = new T.Mesh(new T.BoxGeometry(BW + .12, .08, BD + .12), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  flashM.renderOrder = 5; noPick(flashM); flashG.add(flashM); scene.add(flashG);
  const sombra = new T.Mesh(new T.CircleGeometry(1.35, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .38, depthWrite: false }));
  sombra.visible = false; sombra.renderOrder = 1; noPick(sombra); scene.add(sombra);
  const hueco = new T.Mesh(aro(T, BW, BD, .16, .22), new T.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 1, depthWrite: false }));
  hueco.visible = false; hueco.renderOrder = 3; noPick(hueco); scene.add(hueco);

  let rotulo = typeof document !== 'undefined' ? document.getElementById('tactil-zona') : null;
  if (typeof document !== 'undefined' && !rotulo) {
    rotulo = document.createElement('div'); rotulo.id = 'tactil-zona'; rotulo.hidden = true; rotulo.setAttribute('aria-hidden', 'true');
    document.body.append(rotulo);
  }

  const sigue = (g, b, y) => { g.position.copy(b.p); g.position.y += y; g.rotation.copy(b.v.g.rotation); g.scale.setScalar(b.s); };
  const pide = ms => { despierta(ms); return ms; };

  function muestraRotulo(texto, b) {
    if (!rotulo) return;
    if (!texto || !b || !cam || !cv) { rotulo.hidden = true; return; }
    const p = new T.Vector3(b.p.x + BW / 2 + .35, Math.max(.4, b.p.y + (b.v?.h || .4) + .35), b.p.z).project(cam);
    const r = cv.getBoundingClientRect();
    rotulo.hidden = false; rotulo.textContent = texto;
    rotulo.style.left = Math.round(r.left + (p.x + 1) / 2 * r.width) + 'px';
    rotulo.style.top = Math.round(r.top + (1 - p.y) / 2 * r.height) + 'px';
  }

  return {
    estado,
    hunde(file) { if (!file) return; estado.hunde = { file, t: performance.now() }; pide(HUNDE_MS + 40); },
    suelta(file) { if (!file) return; estado.rebote = { file, t: performance.now() }; pide(REBOTE_MS + 40); },
    sobre(file) { estado.hover = file || ''; pide(80); },
    arrastra(d) { estado.drag = d; pide(80); },
    destella(file) { if (!file) return; estado.flash = { file, t: performance.now() }; pide(FLASH_MS + 40); },
    deshace(file) { if (!file) return; estado.undo = { file, t: performance.now() }; pide(UNDO_MS + 40); },
    muda(c) {
      if (estado.hunde) estado.hunde.file = c(estado.hunde.file);
      if (estado.rebote) estado.rebote.file = c(estado.rebote.file);
      if (estado.flash) estado.flash.file = c(estado.flash.file);
      if (estado.undo) estado.undo.file = c(estado.undo.file);
      estado.hover = c(estado.hover);
    },
    offset(file, now, nivel, calma) { return offsetY(file, now, estado, nivel, calma); },
    tick(now, { hover, drag, hole, nivel, calma } = {}) {
      const hv = hover && caja(hover), arr = drag?.on && drag.file && caja(drag.file);
      hoverG.visible = !!(hv && contornoHover({ hover, drag: !!drag?.on, file: hover }));
      if (hoverG.visible) sigue(hoverG, hv, (hv.v?.h || 0) + .04);
      const vista = arrastreVista({ on: !!drag?.on, zona: drag?.zona, hueco: hole });
      sombra.visible = !!(arr && vista.sombra);
      if (sombra.visible) { sombra.position.set(arr.p.x, .02, arr.p.z); const k = .78 + Math.min(1.1, arr.p.y) * .2; sombra.scale.set(k, 1, k * .74); sombra.material.opacity = .26 + Math.min(.18, arr.p.y * .06); }
      hueco.visible = !!(vista.hueco && hole);
      if (hueco.visible) hueco.position.set(hole[0], .045, hole[1]);
      muestraRotulo(vista.rotulo, arr);
      const fl = estado.flash && caja(estado.flash.file), fk = fl ? destello(now - estado.flash.t, nivel, calma) : 0;
      flashG.visible = fk > 0; if (flashG.visible) { sigue(flashG, fl, (fl.v?.h || 0) + .06); flashM.material.opacity = .55 * fk; } else if (estado.flash && now - estado.flash.t >= FLASH_MS) estado.flash = null;
      const un = estado.undo && caja(estado.undo.file), uk = un ? luzDeshacer(now - estado.undo.t, nivel, calma) : 0;
      undoG.visible = uk > 0; if (undoG.visible) { sigue(undoG, un, (un.v?.h || 0) + .05); for (const o of undoG.children) o.material.opacity = (o.material.color.getHex() === 0x101418 ? .55 : 1) * uk; } else if (estado.undo && now - estado.undo.t >= UNDO_MS) estado.undo = null;
      if (estado.hunde && now - estado.hunde.t >= HUNDE_MS) estado.hunde = null;
      if (estado.rebote && now - estado.rebote.t >= REBOTE_MS) estado.rebote = null;
      const vivo = hoverG.visible || sombra.visible || hueco.visible || flashG.visible || undoG.visible || estado.hunde || estado.rebote || vista.rotulo;
      return vivo ? 0 : Infinity;
    },
  };
}

export function pintaCheck(boton, ok = true) {
  if (!boton || !ok) return;
  const era = boton.dataset.tactilEra ?? boton.textContent, marca = marcaGuardado(true);
  boton.dataset.tactilEra = era; boton.textContent = marca.texto; boton.classList.add(marca.clase);
  clearTimeout(boton._tactilT);
  boton._tactilT = setTimeout(() => { if (!boton.isConnected) return; boton.textContent = boton.dataset.tactilEra || era; boton.classList.remove(marca.clase); delete boton.dataset.tactilEra; }, marca.ms);
}

export function pintaInvocado(boton) {
  if (!boton) return;
  const era = boton.dataset.tactilEra ?? boton.textContent;
  boton.dataset.tactilEra = era; boton.textContent = 'Invocado'; boton.classList.add('tactil-ok');
  clearTimeout(boton._tactilT);
  boton._tactilT = setTimeout(() => { if (!boton.isConnected) return; boton.textContent = boton.dataset.tactilEra || era; boton.classList.remove('tactil-ok'); delete boton.dataset.tactilEra; }, INVOCA_MS);
}

export function marcaElegida(chip) {
  if (!chip) return;
  chip.classList.add('elegida', 'va'); chip.setAttribute('aria-pressed', 'true');
  const act = chip.querySelector('.sug-act'); if (act) act.textContent = '✓';
}

export function pliegaPregunta(el, quieto) {
  if (!el) return Promise.resolve();
  if (quieto) { el.style.transition = 'none'; el.classList.add('plega'); return Promise.resolve(); }
  // Hay que medir entre el alto y la clase: si no, el navegador salta de «sin límite» a 0
  el.style.setProperty('max-height', el.offsetHeight + 'px', 'important'); void el.offsetHeight;
  el.classList.add('plega'); el.style.removeProperty('max-height');
  return new Promise(r => setTimeout(r, PLIEGA_MS));
}
