// La skin Playa: arena dorada y marea turquesa, toallas a rayas, cajas de arenisca atadas con cuerda y pisos de vidrio de mar. Las herramientas están en orilla.js; el castillo, en castillo.js.
import * as T from 'three';
import { azar, semilla, lienzo, RUIDO, RELOJ, late, junta, malla, cubo, cil, en, grano } from './forja.js';
import { SUELO, LUZ, playa, terreno, parche, roca, madera, pintada, rocas, estrella, venera, caracola, siembra, palmeras, sombrilla, cuerda } from './orilla.js';
import { castillo } from './castillo.js';
const { min, max, abs, sin, cos, sign, PI, floor, round, hypot } = Math;
const TINTA = '#14283a', FILA = { high: 0, medium: 1, low: 2 };

/* ---------- toallas: cada zona, su color y su ritmo de rayas ---------- */
const TELA = {
  mine: { c: ['#e58f7c', '#e9a493', '#eebbab'], b: '#f7ecdc', ritmo: [[0, .5]], paso: 1 },
  claude: { c: ['#7d9bb5', '#93acc1', '#abbfce'], b: '#f1efe6', ritmo: [[0, .30], [.40, .05], [.60, .05]], paso: .92 },
  wait: { c: ['#ebc073', '#eeca8b', '#f1d5a4'], b: '#f8efdc', ritmo: [[0, .34], [.50, .16]], paso: 1.12 },
  done: { c: ['#6fae95'], b: '#eff0e2', ritmo: [[0, .42], [.52, .05], [.85, .05]], paso: 1.05 },
};
const ANCHO = .32, PAD = .3; // flecos a los lados y margen para la sombra
function toalla(q, W, D, e) {
  const t = TELA[q.n], c = t.c[FILA[q.p] ?? 0], s = semilla(q.n + (q.p || '')), w = W * e, d = D * e, x0 = PAD * e + ANCHO * e * .5, x1 = w - x0, y0 = PAD * e, y1 = d - y0;
  return lienzo(w, d, g => {
    const borde = (o = 0) => { g.beginPath(); const L = [], n = 34, tr = (i, a) => (azar(i, s + a) - .5) * .018 * e + sin(i * .5 + a + s) * .020 * e; for (let i = 0; i <= n; i++) L.push([x0 + (x1 - x0) * i / n, y0 + tr(i, 1) + o]); for (let i = 1; i <= n; i++) L.push([x1 + tr(i, 2) - o, y0 + (y1 - y0) * i / n]); for (let i = 1; i <= n; i++) L.push([x1 - (x1 - x0) * i / n, y1 + tr(i, 3) - o]); for (let i = 1; i < n; i++) L.push([x0 + tr(i, 4) + o, y1 - (y1 - y0) * i / n]); L.forEach(p => g.lineTo(...p)); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(62,34,10,.75)'; g.shadowBlur = .16 * e; g.shadowOffsetX = .05 * e; g.shadowOffsetY = .03 * e; g.fillStyle = '#6b4522'; borde(); g.fill(); g.restore();
    // Flecos: mechones atados con un nudo
    g.lineCap = 'round'; for (const u of [-1, 1]) for (let y = y0 + .06 * e, i = 0; y < y1 - .03 * e; y += .098 * e, i++) { const x = u < 0 ? x0 : x1, l = ANCHO * e * (.72 + .3 * azar(i, s + u)); for (const [dy, col, lw] of [[2.5, 'rgba(70,40,14,.45)', 5], [0, t.b, 4.4]]) { g.strokeStyle = col; g.lineWidth = lw * e / 130; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(x - u * 3, y + dy); g.quadraticCurveTo(x + u * l * .5, y + dy + k * .010 * e, x + u * l, y + dy + k * .030 * e + (azar(i, k + 7) - .5) * .05 * e); g.stroke(); } } g.fillStyle = '#e7dac2'; g.beginPath(); g.arc(x + u * .045 * e, y, .023 * e, 0, 7); g.fill(); }
    g.save(); borde(); g.clip(); g.fillStyle = t.b; g.fillRect(0, 0, w, d);
    const P = t.paso * e, n = round((x1 - x0) / P), p = (x1 - x0) / n; for (let i = 0; i < n; i++) for (const [a, l] of t.ritmo) { g.fillStyle = c; g.globalAlpha = l < .1 ? .8 : .93; const X = x0 + (i + a + .06) * p; g.beginPath(); g.moveTo(X, 0); for (let y = 0; y <= d; y += 30) g.lineTo(X + 2.4 * sin(y * .009 + i + s), y); for (let y = d; y >= 0; y -= 30) g.lineTo(X + l * p + 2.4 * sin(y * .009 + i + s), y); g.fill(); } g.globalAlpha = 1;
    // Un remate de tres hilos junto a cada fleco
    for (const u of [0, 1]) for (const [a, l] of [[.07, .05], [.16, .02], [.21, .02]]) { g.fillStyle = c; g.fillRect(u ? x1 - (a + l) * e : x0 + a * e, 0, l * e, d); }
    // El rizo, los pliegues y la arena que le ha caído
    for (let i = 0; i < 15000; i++) { const x = azar(i, 1) * w, y = azar(i, 2) * d; g.fillStyle = i % 2 ? 'rgba(255,255,250,.20)' : 'rgba(80,50,30,.10)'; g.fillRect(x, y, 2.2, 3.4); }
    for (let i = 0; i < 5; i++) { const a = -.5 + azar(i, s + 11) * 1.0 + (i % 2 ? PI / 2 : 0), x = x0 + azar(i, s + 12) * (x1 - x0), y = y0 + azar(i, s + 13) * (y1 - y0), l = (1.2 + 2.2 * azar(i, s + 14)) * e; g.save(); g.translate(x, y); g.rotate(a); for (const [o, k] of [[-.055 * e, 'rgba(255,255,248,'], [.035 * e, 'rgba(70,40,30,']]) { const q = g.createLinearGradient(0, o - .1 * e, 0, o + .1 * e); q.addColorStop(0, k + '0)'); q.addColorStop(.5, k + (k[5] === '2' ? '.20)' : '.09)')); q.addColorStop(1, k + '0)'); g.fillStyle = q; g.beginPath(); g.ellipse(0, o, l / 2, .1 * e, 0, 0, 7); g.fill(); } g.restore(); }
    for (const [X, Y, r] of [[x0, y1, .95], [x1, y0 + (y1 - y0) * .7, .7], [x0 + (x1 - x0) * .55, y1, .75], [x1, y1, .8]]) for (let i = 0; i < 520; i++) { const a = azar(i, X) * 6.3, k = azar(i, Y) ** 1.6 * r * e; g.fillStyle = ['#e0bb7c', '#cfa35f', '#eed3a0'][i % 3]; g.globalAlpha = .8 * (1 - k / r / e) + .12; g.beginPath(); g.arc(X + cos(a) * k, Y + sin(a) * k * .7, 1 + 3.4 * azar(i, 5) ** 3, 0, 7); g.fill(); } g.globalAlpha = 1;
    borde(); g.strokeStyle = 'rgba(90,55,30,.32)'; g.lineWidth = .03 * e; g.stroke(); g.restore();
    // Una punta doblada, con el revés
    { const l = .52 * e, X = x1 + .02 * e, Y = y1 + .02 * e; g.save(); g.beginPath(); g.moveTo(X - l, Y); g.lineTo(X, Y - l * .82); g.lineTo(X + 9, Y + 9); g.closePath(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; g.shadowColor = 'rgba(50,28,10,.6)'; g.shadowBlur = .09 * e; g.shadowOffsetX = -.02 * e; g.shadowOffsetY = -.02 * e; g.beginPath(); g.moveTo(X - l, Y); g.lineTo(X, Y - l * .82); g.quadraticCurveTo(X - l * .72, Y - l * .98, X - l * .92, Y - l * .74); g.quadraticCurveTo(X - l * 1.06, Y - l * .4, X - l, Y); g.closePath(); const q = g.createLinearGradient(X - l, Y - l, X - l * .3, Y - l * .3); q.addColorStop(0, '#fffaf0'); q.addColorStop(1, c); g.fillStyle = q; g.fill(); g.restore(); }
  });
}

/* ---------- la tarima: tablones gastados, cada uno a su aire ---------- */
function tarima(w, d, s = 3) {
  const l = [], n = round(d / .47), p = d / n; for (const x of [-.40, 0, .40]) l.push([cubo(.24, .16, d - .1), '#8d7a60', en(x * w, -.17, 0), .1]);
  for (let i = 0; i < n; i++) { let x = -w / 2 + (azar(i, s) - .7) * .22; const fin = w / 2 + (azar(i, s + 1) - .3) * .22, corte = x + (.3 + .4 * azar(i, s + 2)) * w; for (const [a, b] of [[x, corte - .02], [corte + .02, fin]]) { const tono = ['#cdbb9c', '#bfae91', '#d8c8aa', '#b5a78e', '#c6b08a'][floor(azar(i, a) * 5)]; l.push([cubo(b - a, .085, p - .045), tono, en((a + b) / 2, -.0425 - .016 * azar(i, s + 4), -d / 2 + (i + .5) * p, (azar(i, s + 6) - .5) * .02, (azar(i, b) - .5) * .006, 0), .05]); for (const u of [a + .12, b - .12]) for (const v of [-.11, .11]) l.push([cil(.024, .024, .012, 6), '#5d4a35', en(u, .003, -d / 2 + (i + .5) * p + v), 0]); } }
  return junta(l);
}

/* ---------- la caja: arenisca en capas, con un marco de ramas atadas ---------- */
function bloque(BW, LID, BD, s) {
  const b = new T.BoxGeometry(BW - .04, LID - .02, BD - .04, 14, 5, 9), p = b.attributes.position, C = [], capas = ['#c9a878', '#ecd9b4', '#d9b98a', '#f3e4c6', '#d0a97a', '#e6cfa6'], c = new T.Color(), l = [];
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i) + LID / 2, z = p.getZ(i); const X = BW / 2 - .02, Z = BD / 2 - .02, bx = abs(abs(x) - X) < 1e-4, bz = abs(abs(z) - Z) < 1e-4, f = floor(y / LID * 5.99), r = -.052 + .014 * f + .022 * abs(sin(f * 2.1 + s)) + .026 * azar(round(x * 6) + f, round(z * 6) + s); if (bx) x -= sign(x) * r; if (bz) z -= sign(z) * r; if (bx && bz) { x -= sign(x) * .05; z -= sign(z) * .05; } p.setXYZ(i, x, y, z); }
  const g = b.toNonIndexed(); g.deleteAttribute('uv'); l.push([g, (x, y) => capas[(floor((y + .03 * sin(x * 3 + s)) / LID * 6) + s + 12) % 6], undefined, .10]);
  // Las cuatro ramas, que asoman por las esquinas, y sus ataduras
  const y = LID - .025, rama = (L, m, q) => { const r = .064 + .010 * azar(q, s), a = new T.CylinderGeometry(r * .82, r, L, 7, 6), v = a.attributes.position; for (let i = 0; i < v.count; i++) { const h = v.getY(i) / L; v.setX(i, v.getX(i) * (1 + .12 * sin(h * 19 + q + s)) + .016 * sin(h * 7 + q * 2 + s)); v.setZ(i, v.getZ(i) * (1 + .10 * sin(h * 23 + q)) + .014 * sin(h * 6 + q + s)); } a.computeVertexNormals(); l.push([a, (x, h) => abs(h) > L / 2 - .01 ? '#f0e0bd' : ['#eadabb', '#dccaa6', '#f2e6ca'][(q + s) % 3], m, .10]); };
  rama(BW + .24, en(0, y, BD / 2 - .035, 0, 0, PI / 2), 0); rama(BW + .20, en(0, y, -BD / 2 + .015, 0, 0, -PI / 2), 1); rama(BD + .22, en(BW / 2 - .015, y + .045, 0, PI / 2), 2); rama(BD + .24, en(-BW / 2 + .015, y + .045, 0, -PI / 2), 3);
  for (const u of [1, -1]) for (const v of [1, -1]) for (const [o, r] of [[-.036, PI / 4], [.036, PI / 4], [0, -PI / 4]]) l.push([new T.TorusGeometry(.115, .024, 4, 9), r > 0 ? '#a8824e' : '#bd9860', en(u * (BW / 2 - .015) + o, y + .012, v * (BD / 2 - .03) + o * u * v, 0, r * u * v + PI / 2, 0), .1]);
  return junta(l, true);
}
// Un piso: trozos de vidrio de mar, mates y rodados
function vidrios(BW, h, BD, s) {
  const n = 7, W = BW + .05, l = [[cubo(W - .12, h - .05, BD - .3), '#6f6f6f', en(0, h / 2, 0), 0]]; let x = -W / 2; const an = [...Array(n)].map((_, i) => .8 + .4 * azar(i, s)), t = an.reduce((a, b) => a + b);
  an.forEach((a, i) => { const w = W * a / t, g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const f = (q, e) => sign(q) * abs(q) ** e, X = f(p.getX(j), .42), Y = f(p.getY(j), .50), Z = f(p.getZ(j), .22); p.setXYZ(j, X * (w / 2 - .012), Y * (h / 2 - .006), Z * (BD / 2 + .045) * (1 - .02 * azar(i, s + 2))); } g.computeVertexNormals(); l.push([g, (u, v) => { const k = 1.0 + .30 * max(0, v / h * 2) - .34 * max(0, -v / h * 2); return new T.Color(k, k, k); }, en(x + w / 2, h / 2, 0), .10]); x += w; });
  return junta(l, true);
}

/* ---------- el brillo: sobre suelo claro, la luz se ve porque a su alrededor la arena se oscurece ---------- */
const halo = m => { m.fragmentShader = m.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {float a=diffuseColor.a,k=smoothstep(.0,.95,a);vec3 c=sampledDiffuseColor.rgb;vec3 v=c*mix(.30,1.05,smoothstep(.10,.50,a));v=mix(v,c*1.2+.16,smoothstep(.70,1.,a));diffuseColor.rgb=v;diffuseColor.a=opacity*(.62*smoothstep(0.,.35,a)+.36*smoothstep(.3,.9,a));}`); };

export const playaSkin = {
  id: 'playa', nombre: 'Playa', que: 'Arena, marea y un castillo', barra: '#0d2536', caja: '#ead9b8', plano: q => [({ mine: ['#e58f7c', '#e9a493', '#eebbab'], claude: ['#7d9bb5', '#93acc1', '#abbfce'], wait: ['#ebc073', '#eeca8b', '#f1d5a4'], parked: ['#bfae91'], done: ['#6fae95'] })[q.n][FILA[q.p] ?? 0]], charcos: ['#2bb3ac', '#3a2a28'], abismo: true, claro: true, alcance: .95,
  fondo: '#0f7f93', gris: '#8f8672', camino: SUELO, toca: 'castillo', tinte: LUZ, sobre: '#7a4a10', bits: ['#f6e7c4', '#d9b478', '#ff8f6b', '#8fd6cc'], hemi: ['#d8efff', '#b98f58', 1.55], sol: ['#fff0d2', 3.0], LV: { ok: '#1fa273', mid: '#f5a51c', full: '#dc2f27' }, LID: .46, yRotulo: SUELO + .03, atras: .15, marca: '#fff6dc', pin: '#e2503c', cinta: ['#ffb02e', '#14283a'], hilo: { falta: '#ffb02e', hecha: '#1fa273', mal: '#dc2f27' },
  piedra: ['#6d6350', '#a89a7f', '#cdbf9f', '#e6dabd', '#f8f0da'], basalto: ['#0f0d0e', '#211c1d', '#3a3233', '#5a4e4d', '#8a7a75'], losaPoule: '#c2a271', losaLava: '#1d1819', vapor: 0, espuma: '#eafffb', cable: '#3c5566',
  lava: { viva: '#ff5a14', costra: '#1a1314', vino: '#6d1a06', blanca: '#ffd49a', luz: '255,84,24', brasa: '255,176,90', gota: '#ff5a14', rescoldo: .5 },
  geo({ slab, placa, BW, BD, LH, LID }) { return { tapa: [1, 2, 3].map(s => bloque(BW, LID, BD, s)), piso: [1, 2].map(s => vidrios(BW, LH, BD, s * 9)), losa: placa(BW, BD, .05, .42, .012), collar: placa(BW + .22, BD + .22, .026, .48, .008) }; },
  losaH: .05, losaFilo: '#8a6a3c',
  matLosa: t => parche(new T.MeshStandardMaterial({ vertexColors: true, color: t.status === 'parked' ? '#b49563' : '#c7ab7c', roughness: .92 }), { clave: 'losa', color: 'vec3 q=vMu;float a=nn(q.xz*7.+q.y*3.),b=nn(vec2(q.x+q.z,q.y*3.)*vec2(16.,30.));diffuseColor.rgb*=.78+.22*a+.14*b;' }),
  matCollar: t => new T.MeshStandardMaterial({ color: '#8f7044', roughness: .95 }),
  caraLosa(g, w, h, t) {
    const s = semilla(t.title); g.fillStyle = '#c7ab7c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { const y = 40 + i * 82; g.fillStyle = i % 2 ? '#b49563' : '#d0b688'; g.globalAlpha = .45; g.fillRect(0, y, w, 28); } g.globalAlpha = 1;
    grano(g, w, h, 900, ['#8a6a3c', '#e2c99a', '#a78452'], [1, 3.2], [.1, .3], s);
    return { tinta: '#26190d', sombra: 'rgba(255,244,220,.55)', marco: '#6e522c', luz: 'rgba(255,248,230,.4)' };
  },
  matTapa: t => parche(new T.MeshStandardMaterial({ vertexColors: true, color: t.status === 'done' ? '#d9e0be' : t.status === 'parked' ? '#d6cdb9' : '#ffffff', roughness: .95 }), { clave: 'tapa', color: 'vec3 q=vMu;float a=nn(q.xz*7.+q.y*3.),b=nn(vec2(q.x+q.z,q.y*3.)*vec2(16.,30.));diffuseColor.rgb*=.80+.22*a+.20*b;' }),
  matPiso(k) { const c = this.LV[k] || { old: '#8f8672', none: '#a99f8a' }[k]; return new T.MeshStandardMaterial({ vertexColors: true, color: c, roughness: .42, emissive: c, emissiveIntensity: this.LV[k] ? .34 : .06 }); },
  cara(g, w, h, t) { // arenisca alisada: capas muy suaves y la huella de una concha
    const s = semilla(t.title), off = t.status === 'done' ? 1 : t.status === 'parked' ? 2 : 0, b = [['#f4e6c8', '#ead6ae', '#fbf1da'], ['#cdd0ad', '#b9bf97', '#dfe0c2'], ['#cabfa9', '#b8ac94', '#dad0bc']][off]; g.fillStyle = b[0]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const y0 = h * i / 9 + 40 * azar(i, s); g.fillStyle = b[1 + i % 2]; g.globalAlpha = .34; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + 16 * sin(x * .006 + i * 1.7 + s) + 6 * sin(x * .017 + i)); for (let x = w; x >= 0; x -= 32) g.lineTo(x, y0 + 26 + 20 * azar(i, 3) + 16 * sin(x * .005 + i * 1.7 + s)); g.fill(); } g.globalAlpha = 1;
    grano(g, w, h, 1500, ['#a98a58', b[2], '#c7a873'], [1, 3.6], [.10, .34], s + 9);
    { const x = w - 190, y = h - 262, r = 128; g.strokeStyle = 'rgba(120,88,46,.20)'; g.lineWidth = 7; for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(x, y + r * .5); g.quadraticCurveTo(x + i * 13, y - r * .2, x + sin(i * .24) * r, y + r * .5 - cos(i * .24) * r); g.stroke(); } }
    return { tinta: ['#122536', '#24382c', '#37342c'][off], sombra: null };
  },
  remate(g, w, h, t, tapa = () => false) {
    const s = semilla(t.title), off = t.status === 'done' || t.status === 'parked'; g.fillStyle = 'rgba(70,42,16,.45)'; g.fillRect(0, h - 165, w, 6); if (off) { g.fillStyle = 'rgba(226,214,186,.30)'; g.fillRect(0, h - 160, w, 160); }
    for (let i = 7; i--;) { g.strokeStyle = 'rgba(96,60,24,.055)'; g.lineWidth = 16 + i * 8; g.strokeRect(0, 0, w, h); }
    if (t.status === 'parked') for (let i = 0; i < 1700; i++) { const x = w - azar(i, s) ** 1.5 * 430, y = h - 168 - azar(i, s + 1) ** 1.9 * (210 - (w - x) * .48); if (y > h - 168) continue; g.fillStyle = ['#e0bb7c', '#cfa35f', '#eed3a0'][i % 3]; g.globalAlpha = .85; g.beginPath(); g.arc(x, y, 2 + 6 * azar(i, 5) ** 3, 0, 7); g.fill(); } g.globalAlpha = 1; // la arena que le ha caído encima
    if (t.status === 'done') { const x = w - 150; let y = h - 262; while (y < h - 116 && tapa(x, y, 88)) y += 6; g.save(); g.shadowColor = 'rgba(40,40,10,.5)'; g.shadowBlur = 16; g.shadowOffsetY = 6; const q = g.createRadialGradient(x - 22, y - 26, 6, x, y, 86); q.addColorStop(0, '#7fd0ac'); q.addColorStop(1, '#1d7f5b'); g.fillStyle = q; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, r = 76 + 7 * sin(a * 3 + s) + 4 * sin(a * 5 + s * 2); g.lineTo(x + cos(a) * r, y + sin(a) * r * .94); } g.fill(); g.restore(); g.strokeStyle = '#f4fff4'; g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 31, y + 2); g.lineTo(x - 8, y + 26); g.lineTo(x + 34, y - 24); g.stroke(); }
  },
  halo: { blending: T.NormalBlending, onBeforeCompile: halo }, pulsa(gl, dim, s) { gl.halo.material.opacity = dim ? .15 : .55 + .45 * s; gl.halo.scale.set(1.13, 1, 1.20); gl.rim.material.color.setScalar(dim ? .45 : 1 + .25 * s); gl.rim.scale.set(1.02, .5, 1.03); },
  // Letras trazadas en la arena mojada: surco oscuro y el canto que levanta el dedo
  rotulo(g, txt, x, y, s, { letra, align = 'left', menor }) {
    g.textAlign = align; g.textBaseline = 'middle'; g.font = `800 ${s}px ${letra}`; g.lineJoin = 'round'; const a = g.measureText(txt).width, x0 = align === 'left' ? x : x - a;
    g.save(); g.filter = `blur(${s * .10}px)`; g.fillStyle = 'rgba(255,239,204,.55)'; g.strokeStyle = 'rgba(255,239,204,.80)'; g.lineWidth = s * .26; g.strokeText(txt, x, y); g.restore();
    g.strokeStyle = '#fff3d6'; g.lineWidth = s * .13; g.strokeText(txt, x + s * .012, y + s * .035); g.fillStyle = menor ? '#1d3a50' : TINTA; g.fillText(txt, x, y); g.strokeStyle = menor ? '#1d3a50' : TINTA; g.lineWidth = s * .02; g.strokeText(txt, x, y);
  },
  yZona: 0,
  zona(q) {
    if (q.n === 'parked') { const m = new T.Mesh(tarima(q.w + .1, q.d + .1), madera()); m.castShadow = true; return m; }
    const W = q.w + .16 + PAD * 2, D = q.d + .02 + PAD * 2, m = new T.Mesh(new T.PlaneGeometry(W, D).rotateX(-PI / 2), new T.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, map: toalla(q, W, D, 130) })); m.renderOrder = -1; return m;
  },
  matAgua(w, d) { // agua de poza: clara en la orilla, turquesa en el centro, y la red de luz en el fondo
    return new T.ShaderMaterial({ uniforms: { reloj: RELOJ, tinte: LUZ, m: { value: new T.Vector2(w, d) } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${RUIDO}varying vec2 p;uniform float reloj;uniform vec2 m;uniform vec3 tinte;vec2 hz(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);}
      float red(vec2 p,float v){vec2 g=floor(p),f=fract(p);float a=9.,b=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),r=o+.5+.42*sin(reloj*v+6.2831*hz(g+o))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
      void main(){vec2 b=m*.5-abs(p);if(min(b.x,b.y)<0.||length(max(.9-b,0.))>.9)discard;float bo=min(b.x,b.y)-.9*0.;vec2 q=p+.18*(vec2(nn(p*1.7+reloj*.2),nn(p*1.7+7.-reloj*.17))-.5);float L=red(q*1.35,.55),r=length(p-vec2(0.,-m.y*.5+.90)),on=exp(-r*1.5)*(.5+.5*sin(r*16.-reloj*6.));
        vec3 k=mix(vec3(.40,.60,.42),vec3(.03,.56,.55),smoothstep(.10,.75,bo+.25*nn(p*2.)));k=mix(k,vec3(.006,.33,.40),smoothstep(.8,1.8,bo));k*=.86+.25*nn(p*2.3);k+=vec3(.42,.60,.50)*pow(1.-min(1.,L*1.35),6.)*.75;k+=vec3(.8,.9,.86)*on*.55;k=mix(k,vec3(.92,.98,.95),smoothstep(.42,.08,r+.16*L)*.85);k+=vec3(1.)*smoothstep(.93,.99,nn(q*7.+reloj*.5))*.5;gl_FragColor=vec4(k*tinte,1.);
        #include <colorspace_fragment>
      }` });
  },
  // La poza: cantos claros, estrellas pegadas y un chorro que sale del fondo
  tanque(pon, w, d, obra) {
    const l = [], g = new T.Group(), a = w / 2 - .30, b = d / 2 - .30, X = w / 2, Z = d / 2, per = u => { const c = cos(u), s = sin(u), k = 1 / (abs(c) ** 5 + abs(s) ** 5) ** .2; return [X + c * k * a, Z + s * k * b]; };
    const n = round((w + d) * 2.5); for (let i = 0; i < n; i++) { const u = (i + .3 * azar(i, 1)) / n * 2 * PI, [x, z] = per(u), al = z < .8 ? .30 : .22; l.push([x + (azar(i, 2) - .5) * .12, .08, z + (azar(i, 3) - .5) * .12, .40 + .12 * azar(i, 4), al + .10 * azar(i, 5), .36 + .12 * azar(i, 6), azar(i, 7) * 6, .86 + .24 * azar(i, 8)]); }
    const f = round((w + d) * 2.3); for (let i = 0; i < f; i++) { const u = (i + .5 * azar(i, 11)) / f * 2 * PI, [x, z] = per(u), q = 1.24 + .07 * azar(i, 12), atras = z < 1, big = atras ? .34 : .22; if (azar(i, 19) < .10) continue; l.push([X + (x - X) * q, .02, Z + (z - Z) * (q - .03), big + .22 * azar(i, 14), big * .72 + .20 * azar(i, 15) * (atras ? 1.5 : .7), big + .16 * azar(i, 16), azar(i, 17) * 6, .78 + .30 * azar(i, 18)]); }
    rocas(g, l, '#e3d3b2', roca({}, .14), 2.3);
    siembra(g, estrella(), [[en(.42, .43, 1.45, .1, .4, -.25, .40), '#e8703f'], [en(w - .28, .40, d - 1.15, 0, 1.2, .25, .36), '#d9573f'], [en(w * .30, .41, d - .22, .28, .2, 0, .33), '#f0a24c'], [en(w + .20, .36, 1.2, 0, .7, .3, .30), '#c94f6a']]);
    siembra(g, venera(), [[en(w - .5, .43, .55, .3, .5, 0, .24), '#fff0de'], [en(.15, .36, d - .6, .2, -.6, 0, .22), '#f7cdb6']]);
    // El chorro: gotas que suben y caen, y el agua que hierve al pie
    const N = 110, Q = [], F = []; for (let i = 0; i < N; i++) { Q.push(0, 0, 0); F.push(azar(i, 1), azar(i, 2), azar(i, 3), azar(i, 4)); } const ch = new T.Points(malla({ position: Q, f: F }, { f: 4 }), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { reloj: RELOJ, tinte: LUZ }, vertexShader: 'attribute vec4 f;uniform float reloj;varying float v;void main(){float t=fract(f.x+reloj*.95),a=f.y*6.283,r=(.03+.30*f.z*f.z)*t;vec3 p=vec3(cos(a)*r,(4.7+.6*f.w)*t*.95-5.2*t*t*.92,sin(a)*r);v=1.-t*.45;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(3.4+4.6*f.w)*(1.-.35*t)*projectionMatrix[1][1]*13./gl_Position.w;}', fragmentShader: 'varying float v;uniform vec3 tinte;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(tinte*mix(vec3(.55,.88,.88),vec3(1.),smoothstep(.45,.1,d)),v*.92);\n#include <colorspace_fragment>\n}' })); ch.position.set(X, .15, 1.12); ch.frustumCulled = false; ch.raycast = () => {}; ch.renderOrder = 4; g.add(ch);
    for (const o of [...g.children]) { o.userData.propio = 1; obra.add(o); } // la poule libera lo suyo al cambiar de skin
  },
  entorno(g, { zs, W, D, x1, z0, cols, LM, estanque, fosa }) {
    const pon = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.raycast = () => {}; g.add(o); return o; };
    const L = -W / 2 - LM, amplio = cols > 1 && estanque, bajo = amplio && estanque.z + estanque.d / 2, k = amplio ? min(.94, max(.42, (D / 2 + 2.6 - bajo) / 10.3)) : .42, kx = amplio ? (W / 2 + x1) / 2 + .1 : x1 + 2.0, kz = amplio ? max(3.4, bajo + 6.06 * k) : zs[3].z + zs[3].d / 2 - D / 2;
    const mapa = { costa: new T.Vector4(z0 - .75, amplio ? x1 + 2.2 : kx + 2.9, amplio ? 9.5 : 0, 0), foso: new T.Vector4(kx, kz + .1, 4.55 * k, .55 * k), quema: new T.Vector3(fosa?.x ?? 0, fosa?.z ?? 0, fosa ? 1 : 0), poza: estanque ? new T.Vector4(estanque.x, estanque.z, estanque.w / 2 - .1, estanque.d / 2 - .1) : new T.Vector4(0, -999, 0, 0) };
    const suelo = pon(new T.PlaneGeometry(190, 150).rotateX(-PI / 2), playa(mapa), 5, SUELO, 0); suelo.castShadow = false; suelo.renderOrder = -3; suelo.onBeforeRender = late;
    this.duro = castillo(g, kx, kz, k); this.terreno = (x, z) => terreno(x, z, mapa);
    // Las cuatro esquinas: palmeras que entran desde fuera
    palmeras(g, [[L - 4.6, z0 + 3.4, 5.2, -.2, 1.7, 1.0], [L - 5.2, z0 + 5.6, 3.6, .3, .9, .72], [L + .2, D / 2 + 1.2, 1.9, 2.6, .3, .52], [x1 + 2.6, z0 + 3.6, 3.5, 3.1, 1.9, .64], [W / 2 + 3.6, D / 2 + 3.1, 2.7, -.3, .7, .74]].slice(0, amplio ? 5 : 3));
    sombrilla(g, L - 1.2, -2.2, { a: '#c9382f', ry: .25, cae: [.34, 0, .10], r: 1.4, h: 2.0 }); if (amplio) sombrilla(g, x1 - 1.0, fosa.z + 5.9, { a: '#2a6590', ry: .1, cae: [.36, 0, .16], r: 1.4, h: 1.7 });
    // Conchas, caracolas y estrellas, más junto a la orilla
    const libre = (x, z) => !(x > -W / 2 - .5 && x < W / 2 + .5 && z > -D / 2 - .2 && z < D / 2 + .4) && !(estanque && abs(x - estanque.x) < estanque.w / 2 + 1.3 && abs(z - estanque.z) < estanque.d / 2 + 2.6) && !(fosa && abs(x - fosa.x) < 3.3 && abs(z - fosa.z) < 4.4) && hypot(x - kx, z - kz) >= 5.96 * k, V = [], E = [], C = [];
    for (let i = 0; i < 150; i++) { const x = L - 4 + azar(i, 1) * (x1 - L + 5), z = z0 - .9 + azar(i, 2) * (D + 4.2), a = azar(i, 3) * 6.3; if (!libre(x, z)) continue; const q = i % 5; if (q < 3) V.push([en(x, SUELO + .02, z, (azar(i, 4) - .5) * .4, a, 0, .20 + .16 * azar(i, 5)), ['#fff1df', '#f4c4ae', '#e9d6b8', '#f7ded0'][i % 4]]); else if (q === 3) E.push([en(x, SUELO + .02, z, 0, a, 0, .30 + .20 * azar(i, 6)), ['#e5663c', '#d9553f', '#ec9a4a'][i % 3]]); else C.push([en(x, SUELO, z, 0, a, 0, .34 + .22 * azar(i, 7)), ['#f3dcc0', '#e2b796', '#f8ecda'][i % 3]]); }
    const lx = L - 1.6; V.push([en(lx + .3, SUELO + .02, 4.1, 0, .5, 0, .44), '#f6c9b2'], [en(lx - .9, SUELO + .02, 1.6, 0, 2, 0, .34), '#fff1df']); E.push([en(lx - .2, SUELO + .03, 3.0, 0, .3, 0, .62), '#e5663c'], [en(W / 2 + .55, SUELO + .02, D / 2 + .3, 0, 1, 0, .5), '#d9553f']); C.push([en(lx - .5, SUELO, 5.4, 0, .7, 0, .62), '#f3dcc0'], [en(W / 2 + 1.2, SUELO, D / 2 - 1.2, 0, 2.6, 0, .60), '#e2b796']);
    siembra(g, venera(), V); siembra(g, estrella(), E); siembra(g, caracola(), C);
    // El pozo: cantos volcánicos alrededor, postes y cuerda
    if (fosa) {
      const l = [], n = 30; for (let i = 0; i < n; i++) { const u = (i + .4 * azar(i, 1)) / n * 2 * PI, c = cos(u), s = sin(u), q = 1 / (abs(c) ** 4 + abs(s) ** 4) ** .25, r = 1.04 + .08 * azar(i, 2), z = s * q * (fosa.d / 2 + .1) * r; if (z < -1.7 && abs(c * q * (fosa.w / 2) + .45) < .5) continue; l.push([fosa.x + c * q * (fosa.w / 2 + .1) * r, SUELO + .05, fosa.z + z, .24 + .20 * azar(i, 3), .16 + (z < 0 ? .22 : .08) * azar(i, 4), .24 + .16 * azar(i, 5), azar(i, 6) * 6, .7 + .7 * azar(i, 7)]); }
      rocas(g, l, '#3b3234', roca({}, -9), 7.7);
      const a = fosa.w / 2 + .72, b = fosa.d / 2 + .72, P = [[-a + .1, -b + .75], [a - .05, -b + .75], [a, .1], [a - .1, b - .1], [0, b + .12], [-a + .1, b - .1], [-a, .1]], y = .92, palo = [];
      P.forEach(([x, z], i) => { palo.push([new T.CylinderGeometry(.075, .10, 1.25, 8), ['#cbb48c', '#bba47c', '#d8c5a0'][i % 3], en(x, SUELO + .5, z, .06 * sin(i * 2), i, .07 * cos(i * 3)), .15]); for (const dy of [0, .06, .12]) palo.push([new T.TorusGeometry(.105, .032, 5, 10).rotateX(PI / 2), '#b08a55', en(x, y - .10 + dy, z), .1]); });
      pon(junta(palo, true), madera(), fosa.x, 0, fosa.z); const soga = []; for (let i = 1; i < P.length; i++) soga.push([cuerda([0, .25, .5, .75, 1].map(u => [P[i][0] + (P[(i + 1) % P.length][0] - P[i][0]) * u, y - .26 * (1 - (2 * u - 1) ** 2), P[i][1] + (P[(i + 1) % P.length][1] - P[i][1]) * u])), 0]);
      for (const [q] of soga) pon(q, pintada({ roughness: 1 }), fosa.x, 0, fosa.z);
    }
  },
};
