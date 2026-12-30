// La skin Mazmorra: una sala de piedra con antorchas, cajas talladas con su pergamino y pisos de gemas. Las herramientas están en forja.js; el cofre vivo, en mimic.js.
import * as T from 'three';
import { azar, semilla, lienzo, enciende, alumbra, piedra, pintado, HIERRO, MADERA, ORO, cubo, cil, en, junta, malla, aparejo, siembra, llamas, brillo, monedas, grano, grieta, telarana } from './forja.js';
import { mimic } from './mimic.js';
const { min, max, abs, sin, cos, sign, PI, floor, round } = Math;

/* ---------- muebles ---------- */
function columna(h = 3.5) {
  const l = [[cubo(1.25, .3, 1.25), '#4a4238', en(0, .15, 0)], [cubo(1.05, .2, 1.05), '#5a5145', en(0, .4, 0)], [cil(.5, .56, .16, 12), '#6a6052', en(0, .56, 0)]], t = (h - 1.4) / 5;
  for (let i = 0; i < 5; i++) l.push([cil(.4 - .004 * i, .41, t - .025, 10), ['#574e42', '#4d453a', '#5f5548'][i % 3], en(.012 * sin(i * 5), .66 + t * (i + .5), 0, 0, i * .7)]);
  l.push([cil(.52, .41, .2, 12), '#6a6052', en(0, h - .66, 0)], [cubo(1.1, .2, 1.1), '#5c5346', en(0, h - .46, 0)], [cubo(1.32, .34, 1.32), '#665c4d', en(0, h - .18, 0)]);
  for (const x of [1, -1]) for (const z of [1, -1]) l.push([cubo(.24, .24, .24), '#7a6e5c', en(x * .5, h - .47, z * .5, 0, PI / 4)]);
  return junta(l);
}
const antorcha = () => junta([[cubo(.16, .5, .07), HIERRO, en(0, 0, -.18)], [cubo(.07, .07, .34), HIERRO, en(0, -.08, 0)], [cil(.16, .07, .3, 7), HIERRO, en(0, .08, .17)], [new T.TorusGeometry(.165, .028, 5, 9).rotateX(PI / 2), '#7a7066', en(0, .2, .17)], [cil(.07, .06, .34, 6), '#6b4526', en(0, -.14, .17)]]);
function cofre() {
  const l = [], tapa = en(0, .66, -.46, -1.05), alza = (g, c, m) => l.push([g, c, tapa.clone().multiply(m)]);
  for (let i = 0; i < 3; i++) for (const z of [.44, -.44]) l.push([cubo(1.5, .19, .1), MADERA[(i + (z < 0)) % 3], en(0, .14 + i * .2, z)]);
  for (const x of [-.72, .72]) l.push([cubo(.1, .6, .84), MADERA[1], en(x, .34, 0)]);
  for (const x of [-.74, -.3, .3, .74]) l.push([cubo(.12, .64, .95), HIERRO, en(x, .34, 0, 0, 0, 0, 1, 1, 1.04)]);
  for (let i = 0; i < 6; i++) { const a = PI * (i + .5) / 6; alza(cubo(1.5, .08, .27), MADERA[i % 3], en(0, .42 * sin(a) + .02, .46 - .46 * cos(a), PI / 2 - a)); for (const x of [-.72, -.3, .3, .72]) alza(cubo(.12, .1, .29), HIERRO, en(x, .45 * sin(a) + .02, .46 - .49 * cos(a), PI / 2 - a)); }
  l.push([cubo(1.56, .08, .98), HIERRO, en(0, .06, 0)], [cubo(.26, .28, .08), ORO, en(0, .5, .52)], [cubo(.06, .12, .1), '#1a1410', en(0, .48, .53)], [new T.SphereGeometry(.62, 12, 5, 0, PI * 2, 0, PI / 2), '#c8902c', en(0, .46, 0, 0, 0, 0, 1.05, .42, .62)]);
  return junta(l);
}
const yunque = () => junta([[cil(.42, .48, .5, 10), '#5b3b20', en(0, .25, 0)], [cil(.45, .45, .06, 10), HIERRO, en(0, .42, 0)], [cubo(.5, .12, .36), '#6a645f', en(0, .56, 0)], [cubo(.26, .16, .22), '#5a5551', en(0, .69, 0)], [cubo(.72, .18, .34), '#8b847c', en(.03, .85, 0)], [new T.ConeGeometry(.15, .46, 7), '#7d766f', en(-.54, .87, 0, 0, 0, PI / 2)],
  [cubo(.05, .05, .7), '#7d5430', en(.12, .98, .16, 0, .5)], [cubo(.32, .15, .15), '#a09890', en(-.03, .99, -.13, 0, .5)]]);
// Una cuerda de dos cabos: el color gira con la hélice
function cuerda(puntos) {
  const c = new T.CatmullRomCurve3(puntos.map(v => new T.Vector3(...v))), L = c.getLength(), n = round(L * 22), g = new T.TubeGeometry(c, n, .055, 8), C = [], k = new T.Color(), claro = new T.Color('#c9a36a'), hondo = new T.Color('#6e4d28');
  for (let i = 0; i < g.attributes.position.count; i++) { const u = .5 + .5 * cos((i % 9 / 4 + floor(i / 9) / n * L * 9) * 2 * PI); k.copy(hondo).lerp(claro, u ** .7); C.push(k.r, k.g, k.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}

/* ---------- los suelos: alfombra, pizarra, madera, piedra vieja y musgo ---------- */
const FILA = { high: 2, medium: 1, low: 0 };
const PINTA = {
  mine(g, w, d, e, q) { // burdeos, greca de oro y flecos
    const k = FILA[q.p], f = .13 * e, oro = ['#9a7c42', '#c49d4e', '#e6c272'][k]; g.clearRect(0, 0, w, d);
    for (const l of [0, 1]) for (let y = 5; y < d - 3; y += 7) { const x = l ? w - f - 2 : f + 2, u = l ? 1 : -1; g.strokeStyle = ['#b8955a', '#8f713f', '#d3b272'][floor(azar(y, l) * 3)]; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + u * f * .5, y + 3 * (azar(y, 3) - .5), x + u * f * (.8 + .2 * azar(y, 4)), y + 6 * (azar(y, 5) - .5)); g.stroke(); }
    g.save(); g.beginPath(); g.rect(f, 0, w - 2 * f, d); g.clip(); g.fillStyle = PLANO.mine[q.p]; g.fillRect(0, 0, w, d);
    const P = .62 * e; for (let y = 0, j = 0; y < d + P; y += P / 2, j++) for (let x = (j % 2) * P / 2; x < w + P; x += P) { g.save(); g.translate(x, y); g.rotate(PI / 4); g.strokeStyle = oro; g.globalAlpha = .26; g.lineWidth = 2.5; g.strokeRect(-P * .2, -P * .2, P * .4, P * .4); g.fillStyle = '#e8836a'; g.globalAlpha = .28; g.fillRect(-P * .06, -P * .06, P * .12, P * .12); g.restore(); }
    g.globalAlpha = 1; for (const [i, l, s] of [[.15, .22, '#2c0a12'], [.045, .035, oro], [.255, .022, oro]]) { g.strokeStyle = s; g.lineWidth = l * e; g.strokeRect(f + i * e, i * e, w - 2 * f - 2 * i * e, d - 2 * i * e); }
    g.strokeStyle = oro; g.lineWidth = .026 * e; const b = .15 * e, L = .17 * e, h = .055 * e, nx = floor((w - 2 * f - 2 * b) / L), nz = floor((d - 2 * b) / L), sx = f + b + ((w - 2 * f - 2 * b) - nx * L) / 2, sz = b + ((d - 2 * b) - nz * L) / 2;
    const greca = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) { g.beginPath(); for (const [a, o] of [[0, h], [0, -h], [.72, -h], [.72, h * .45], [.36, h * .45], [.36, -h * .2]]) g.lineTo(x + dx * (i + a) * L - dy * o, y + dy * (i + a) * L + dx * o); g.stroke(); } };
    greca(sx, b, 1, 0, nx); greca(sx, d - b, 1, 0, nx); greca(f + b, sz, 0, 1, nz); greca(w - f - b, sz, 0, 1, nz);
    for (let y = 0; y < d; y += 3) { g.fillStyle = y % 6 ? 'rgba(0,0,0,.13)' : 'rgba(255,220,190,.045)'; g.fillRect(0, y, w, 1.5); } grano(g, w, d, k ? 260 : 520, ['#1c060b', '#2a0d12'], [3, 18], [.05, .16], 3 + k); g.restore();
  },
  claude(g, w, d, e, q) { // lajas azuladas y un círculo a tiza
    const k = FILA[q.p], b = [['#232a30', '#2b333a', '#1b2126'], ['#2a333b', '#343f48', '#20282e'], ['#33404a', '#40505c', '#27323a']][k]; g.fillStyle = b[0]; g.fillRect(0, 0, w, d);
    for (let i = 0; i < 46; i++) { const x = azar(i, k) * w, y = azar(i, k + 1) * d, r = (.4 + 1.3 * azar(i, 2)) * e; g.fillStyle = b[1 + i % 2]; g.globalAlpha = .3; g.beginPath(); for (let a = 0; a < 14; a++) { const t = a / 14 * 2 * PI, q = r * (.55 + .45 * azar(a, i)); g.lineTo(x + cos(t) * q * 1.6, y + sin(t) * q * .5); } g.closePath(); g.fill(); g.strokeStyle = '#8fa6b5'; g.globalAlpha = .16; g.lineWidth = 1.5; g.stroke(); }
    g.globalAlpha = 1; grano(g, w, d, 1500, ['#5c6e7a', '#11161a'], [.8, 2.4], [.1, .4], 40 + k); g.strokeStyle = '#0d1114'; g.lineWidth = 5; const n = max(1, round(w / e / 3.5)); for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(w * i / n, 0); g.lineTo(w * i / n + 6, d); g.stroke(); }
    const R = min(w, d) * .43, X = w / 2, Y = d / 2, tiza = (a, l) => { g.strokeStyle = `rgba(214,232,240,${a * (.6 + .2 * k)})`; g.lineWidth = l; };
    tiza(.5, 3.5); for (const r of [1, .87]) { g.beginPath(); g.arc(X, Y, R * r, .1 * r, 6.2); g.stroke(); } tiza(.42, 3); for (const o of [0, PI / 3]) { g.beginPath(); for (let i = 0; i < 4; i++) g.lineTo(X + cos(o + i * 2.0944) * R * .87, Y + sin(o + i * 2.0944) * R * .87); g.stroke(); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI, s = R * .035; g.save(); g.translate(X + cos(a) * R * .935, Y + sin(a) * R * .935); g.rotate(a + PI / 2); tiza(.6, 2.4); g.beginPath(); for (let j = 0; j < 4; j++) g.lineTo((azar(i, j) - .5) * 2 * s, (azar(i, j + 9) - .5) * 2.2 * s); g.stroke(); g.restore(); }
    tiza(.34, 2.6); g.strokeRect(.11 * e, .11 * e, w - .22 * e, d - .22 * e);
  },
  wait(g, w, d, e, q) { // tablones, vetas, clavos y flejes
    const b = [['#3f2a18', '#4a3220', '#35230f'], ['#553820', '#634326', '#482e18'], ['#6e4827', '#7f562f', '#5c3b1f']][FILA[q.p]], h = .43 * e;
    for (let y = 0, i = 0; y < d; y += h, i++) {
      g.fillStyle = b[i % 3]; g.fillRect(0, y, w, h); g.save(); g.beginPath(); g.rect(0, y, w, h); g.clip();
      for (let j = 0; j < 9; j++) { g.strokeStyle = j % 3 ? 'rgba(20,10,4,.35)' : 'rgba(235,185,120,.16)'; g.lineWidth = 1.2 + 1.6 * azar(j, i); g.beginPath(); const y0 = y + h * azar(j, i + 4); for (let x = 0; x <= w; x += 24) g.lineTo(x, y0 + 5 * sin(x * .008 + j + i) + 3 * sin(x * .021 + i)); g.stroke(); }
      const nudo = w * azar(i, 8), junta = w * (.2 + .6 * azar(i, 6)); for (let r = 4; r--;) { g.strokeStyle = 'rgba(18,8,3,.55)'; g.lineWidth = 2; g.beginPath(); g.ellipse(nudo, y + h / 2, 5 + r * 6, 3 + r * 3, 0, 0, 7); g.stroke(); } g.restore();
      for (const [c, ...r] of [['rgba(8,4,2,.85)', 0, y + h - 4, w, 4], ['rgba(255,205,140,.14)', 0, y, w, 2], ['rgba(8,4,2,.8)', junta, y, 4, h]]) { g.fillStyle = c; g.fillRect(...r); }
    }
    for (const x of [.05 * e, w - .23 * e]) {
      for (const [c, a, l] of [['#262220', 0, .18 * e], ['rgba(255,225,190,.22)', 0, 2.5], ['rgba(0,0,0,.5)', .18 * e, 4]]) { g.fillStyle = c; g.fillRect(x + a, 0, l, d); }
      for (let y = h / 2; y < d; y += h) for (const [c, a, b, r] of [['#0c0a09', .09 * e + 1.5, 2, .05], ['#7d7268', .09 * e, 0, .045], ['#c4b6a4', .08 * e, -1.5, .016]]) { g.fillStyle = c; g.beginPath(); g.arc(x + a, y + b, r * e, 0, 7); g.fill(); }
    }
  },
  parked(g, w, d, e) { // polvo y telarañas
    g.fillStyle = PLANO.parked; g.fillRect(0, 0, w, d); aparejo(0, w, 0, d, .95 * e, 1.7 * e, 77).forEach(([x, y, a, b], i) => { const k = 78 + 34 * azar(i, 5); g.fillStyle = `rgb(${k + 6},${k + 2},${k - 7})`; g.beginPath(); g.roundRect(x - a / 2 + 4, y - b / 2 + 4, a - 8, b - 8, 12); g.fill(); g.strokeStyle = 'rgba(255,248,232,.13)'; g.lineWidth = 3; g.stroke(); });
    grano(g, w, d, 2600, ['#2b2823', '#a39b8c', '#8a8274'], [.8, 3], [.1, .42], 9); g.strokeStyle = '#1b1815'; g.globalAlpha = .75; for (let i = 0; i < 12; i++) grieta(g, azar(i, 71) * w, azar(i, 72) * d, azar(i, 73) * 6, 9, i + 80, 2.4); g.globalAlpha = 1;
    const r = min(2.5 * e, d * .72); for (const [x, y, a, k, s] of [[0, 0, 0, 1, 1], [w, 0, PI / 2, .8, 5], [w, d, PI, 1, 7], [0, d, PI * 1.5, .85, 9]]) telarana(g, x, y, a, a + PI / 2, r * k, s); telarana(g, w * .52, d, PI * 1.12, PI * 1.88, r * .62, 12, undefined, .8);
  },
  done(g, w, d, e) { // musgo sobre losas
    g.fillStyle = '#1d1a15'; g.fillRect(0, 0, w, d); aparejo(0, w, 0, d, .8 * e, 1.2 * e, 31).forEach(([x, y, a, b], i) => { g.fillStyle = ['#3b382c', '#434031', '#35332a'][i % 3]; g.beginPath(); g.roundRect(x - a / 2 + 4, y - b / 2 + 4, a - 8, b - 8, 12); g.fill(); });
    [['#2e4418', 90, 26, 70], ['#3d5a1f', 240, 14, 44], ['#527628', 700, 6, 20], ['#6d9434', 1700, 2.5, 8], ['#8db64a', 1500, 1.2, 3.6]].forEach(([c, n, ...r], i) => grano(g, w, d, n, [c], r, [.55, .95], 60 + i * 9));
    for (let i = 0; i < 26; i++) { const x = azar(i, 5) * w, y = azar(i, 6) * d; g.strokeStyle = '#a9c866'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 11); g.stroke(); g.fillStyle = '#d9c57a'; g.beginPath(); g.arc(x + 3, y - 12, 2.6, 0, 7); g.fill(); }
  },
};
const PLANO = { mine: { high: '#86182b', medium: '#661525', low: '#4a1420' }, claude: { high: '#40505c', medium: '#343f48', low: '#2b333a' }, wait: { high: '#7f562f', medium: '#634326', low: '#4a3220' }, parked: '#5a554d', done: '#527628' };

/* ---------- la caja ---------- */
const FR = .5; let atlas; // mitad de arriba, el friso; mitad de abajo, piedra lisa
const tallada = () => atlas ??= lienzo(1024, 512, (g, w, h) => {
  g.fillStyle = '#b9ad9a'; g.fillRect(0, 0, w, h); grano(g, w, h, 5200, ['#5c5346', '#e6dac4', '#8b7f6c'], [.8, 3.4], [.1, .4], 2); g.strokeStyle = '#3d352b'; g.globalAlpha = .4; for (let i = 0; i < 9; i++) grieta(g, azar(i) * w, 256 + azar(i, 1) * 256, azar(i, 2) * 6, 8, i, 2); g.globalAlpha = 1;
  const H = h / 2, surco = (f, l) => { g.lineCap = g.lineJoin = 'round'; for (const [dy, c, k] of [[5, 'rgba(255,243,214,.8)', l], [0, '#1f1812', l], [-1, '#0f0b08', l * .5]]) { g.save(); g.translate(0, dy); g.strokeStyle = c; g.lineWidth = k; f(); g.restore(); } };
  g.fillStyle = '#efe3cb'; g.globalAlpha = .55; g.fillRect(0, 0, w, H); g.globalAlpha = 1; g.fillStyle = 'rgba(40,28,14,.2)'; g.fillRect(0, 34, w, H - 68); surco(() => { for (const y of [28, H - 28]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, 11);
  for (const f of [0, PI]) surco(() => { g.beginPath(); for (let x = 176; x <= w - 176; x += 5) g.lineTo(x, H / 2 + 46 * sin((x - 176) / (w - 352) * PI * 7 + f)); g.stroke(); }, 17); // la trenza
  for (let i = 0; i < 7; i++) surco(() => { g.beginPath(); g.arc(176 + (w - 352) * (i + .5) / 7, H / 2, 9, 0, 7); g.stroke(); }, 7);
  for (const x of [92, w - 92]) { surco(() => g.strokeRect(x - 52, H / 2 - 56, 104, 112), 9); surco(() => { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * PI / 4, r = i % 2 ? 17 : 42; g.lineTo(x + cos(a) * r, H / 2 + sin(a) * r); } g.stroke(); }, 8); }
});
// Piedra de canto mellado, con marco alzado y un remate en cada esquina
function sillar(BW, LID, BD, s) {
  BW += .1; BD += .1; const b = new T.BoxGeometry(BW, LID, BD, 16, 3, 10), p = b.attributes.position, m = .1, L = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + LID / 2, z = p.getZ(i); const bx = abs(abs(x) - BW / 2) < 1e-4, bz = abs(abs(z) - BD / 2) < 1e-4, arr = y > LID - 1e-4, n = azar(x * 3.1 + s, z * 5.3 + y * 7);
    if (bx || bz) { const k = (arr || y < 1e-4 ? .02 + .035 * n : .008 * n) + (bx && bz ? .035 : 0); if (bx) x -= sign(x) * k; if (bz) z -= sign(z) * k; if (arr) y -= .012 + .03 * n; } p.setXYZ(i, x, y, z);
  }
  const pieza = (g, m) => { const q = g.toNonIndexed(); if (m) q.applyMatrix4(m); L.push(q); }, bisel = l => { const g = new T.BoxGeometry(l, m, m, 9, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setZ(i, p.getZ(i) * .55); p.setY(i, p.getY(i) - .018 * azar(i, s)); } return g; };
  pieza(b); for (const u of [1, -1]) { pieza(bisel(BW - .1), en(0, LID + .005, u * (BD / 2 - m / 2))); pieza(bisel(BD - .1), en(u * (BW / 2 - m / 2), LID + .005, 0, 0, PI / 2)); for (const v of [1, -1]) { const x = u * (BW / 2 - .065), z = v * (BD / 2 - .065); pieza(cubo(.17, .15, .17), en(x, LID + .01, z)); pieza(new T.ConeGeometry(.11, .08, 4).rotateY(PI / 4), en(x, LID + .125, z)); } }
  const P = [], N = [], C = [], U = [];
  for (const g of L) {
    g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, muro = g === L[0];
    for (let i = 0; i < p.count; i += 3) { const k = .84 + .28 * azar(i, s), fz = muro && n.getZ(i) > .75 && p.getY(i) < LID, fx = muro && abs(n.getX(i)) > .75;
      for (let j = i; j < i + 3; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); P.push(x, y, z); N.push(n.getX(j), n.getY(j), n.getZ(j)); C.push(k, k * .98, k * .94); if (fz || fx) U.push((fz ? x : z) / BW + .5, FR + FR * min(1, max(0, y / LID))); else U.push(x * .3 + .5, (z * .3 + y * .4 + .6) * .42); } }
  }
  return malla({ position: P, normal: N, color: C, uv: U }, { uv: 2 });
}
// Un piso: una hilera de gemas talladas
function gema(w, h, d) {
  const P = [], a = w / 2, b = h / 2, i = a - .05, k = b - .045, y = d / 2 - .05, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]], C = E.map(([u, v]) => [u * a, v * b]), tri = l => l.forEach(q => P.push(...q));
  for (const s of [1, -1]) { const O = C.map(q => [...q, s * y]), I = E.map(([u, v]) => [u * i, v * k, s * d / 2]), c = [0, 0, s * (d / 2 + .012)]; for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; for (const q of [[O[j], O[n], I[n]], [O[j], I[n], I[j]], [I[j], I[n], c]]) tri(s > 0 ? q : q.reverse()); } }
  for (let j = 0; j < 4; j++) { const p = C[j], q = C[(j + 1) % 4]; tri([[...p, y], [...p, -y], [...q, -y], [...p, y], [...q, -y], [...q, y]]); }
  return malla({ position: P });
}
function gemas(BW, h, BD) { const n = 7, W = BW - .06, l = [[cubo(W - .06, h - .03, BD - .2), '#15100c', en(0, h / 2, 0), 0]]; for (let i = 0; i < n; i++) l.push([gema(W / n - .03, h - .025, BD - .06), '#ffffff', en((i + .5) * W / n - W / 2, h / 2, 0), .55]); return junta(l); }

export const mazmorra = {
  id: 'mazmorra', nombre: 'Mazmorra', que: 'Piedra, antorchas y un Mimic', barra: '#14110f', caja: '#dcc99c', plano: q => [q.p ? PLANO[q.n][q.p] : PLANO[q.n]], charcos: ['#23504e', '#a8481a'],
  fondo: '#0b0908', gris: '#6d6353', camino: -.05, toca: 'mimic', sobre: '#6a4a12', bits: ['#e6cf95', '#8a7a62', '#ff6a1f', '#5c5346'], hemi: ['#c3cbdc', '#2b2623', 1.15], sol: ['#ffe9cc', 1.55], LV: { ok: '#2fc07a', mid: '#ffd21f', full: '#ee2f2f' }, LID: .46, yRotulo: .06, marca: '#e6cf95', pin: '#e5262c', cinta: ['#e6cf95', '#241a10'], hilo: { falta: '#ffd21f', hecha: '#35c07d', mal: '#e5262c' },
  piedra: ['#0e0b09', '#2a241d', '#51483b', '#857861', '#c9b893'], basalto: ['#0c0a09', '#241e1a', '#453b33', '#6e6156', '#a89880'], losaPoule: '#2a2420', losaLava: '#1c1714', vapor: .05, espuma: '#8fb7a8', cable: '#8a6a3c',
  lava: { viva: '#ff6a1f', costra: '#1d1410', vino: '#7a2206', blanca: '#ffd29a', luz: '255,106,31', brasa: '255,190,110', gota: '#ff6a1f', rescoldo: .5 },
  geo({ slab, placa, BW, BD, LH, LID }) { return { tapa: [1, 2, 3].map(s => sillar(BW, LID, BD, s * 17)), piso: [gemas(BW, LH, BD)], losa: placa(BW, BD, .05, .4, .012), collar: placa(BW + .22, BD + .22, .026, .46, .008) }; },
  losaH: .05, losaFilo: '#8a6a2c',
  matLosa: t => alumbra(new T.MeshStandardMaterial({ vertexColors: true, map: tallada(), color: t.status === 'parked' ? '#25232a' : '#2f2c36', roughness: .92, emissive: '#3a2a10', emissiveIntensity: .16 }), { grano: 0, fuerza: .9 }),
  matCollar: t => new T.MeshStandardMaterial({ color: '#1a181e', roughness: .94 }),
  caraLosa(g, w, h, t) {
    const s = semilla(t.title); g.fillStyle = '#2f2c36'; g.fillRect(0, 0, w, h);
    grano(g, w, h, 54, ['#25232a', '#3a3642', '#1c1a22'], [22, 110], [.18, .42], s); grano(g, w, h, 480, ['#141218', '#4a4554'], [1, 3.4], [.1, .32], s + 5);
    g.strokeStyle = '#c9a24a'; g.globalAlpha = .42; g.lineWidth = 5; g.beginPath(); g.moveTo(w * .18, 70); g.lineTo(w * .28, 96); g.lineTo(w * .22, 118); g.stroke(); g.beginPath(); g.arc(w * .78, 88, 16, 0, 7); g.stroke(); g.globalAlpha = 1;
    return { tinta: '#f3e3b8', sombra: 'rgba(12,10,8,.8)', marco: '#8a6a2c', luz: 'rgba(243,227,184,.22)' };
  },
  matTapa: t => alumbra(new T.MeshStandardMaterial({ vertexColors: true, map: tallada(), color: t.status === 'done' ? '#8b9468' : t.status === 'parked' ? '#8d8880' : '#b3a58c', roughness: .9 }), { grano: 0, fuerza: .8 }),
  matPiso(k) { const c = this.LV[k] || { old: '#5d554a', none: '#6d6353' }[k]; return new T.MeshStandardMaterial({ vertexColors: true, color: c, roughness: .22, emissive: c, emissiveIntensity: this.LV[k] ? .26 : .04 }); },
  cara(g, w, h, t) { // pergamino
    const s = semilla(t.title), off = t.status === 'done' ? 1 : t.status === 'parked' ? 2 : 0, b = [['#dcc99c', '#cdb682', '#ecdcb4'], ['#b7b27e', '#a09d68', '#c9c596'], ['#a49a86', '#8f8573', '#b7ad99']][off]; g.fillStyle = b[0]; g.fillRect(0, 0, w, h); grano(g, w, h, 46, b, [40, 190], [.12, .4], s); g.lineCap = 'round';
    for (let i = 0; i < 420; i++) { g.globalAlpha = .1 + .16 * azar(i, s); g.strokeStyle = i % 3 ? '#8a6d3c' : '#fff3d0'; g.lineWidth = 1 + azar(i, s + 1); const x = azar(i, s + 2) * w, y = azar(i, s + 3) * h, l = 14 + 50 * azar(i, s + 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (azar(i, s + 5) - .5) * 9); g.stroke(); } g.globalAlpha = 1;
    return { tinta: ['#24150a', '#262b12', '#2b2721'][off], sombra: null };
  },
  remate(g, w, h, t, tapa = () => false) {
    const s = semilla(t.title); g.fillStyle = 'rgba(30,16,6,.55)'; g.fillRect(0, h - 164, w, 6); for (let i = 8; i--;) { g.strokeStyle = 'rgba(74,38,10,.075)'; g.lineWidth = 34 + i * 15; g.strokeRect(0, 0, w, h); }
    if (t.status === 'parked') telarana(g, w - 26, 26, PI / 2, PI, 300, s, '244,240,230', 1);
    if (t.status === 'done') { // musgo y un sello de lacre verde
      for (let i = 0; i < 170; i++) { const e = i % 2, u = azar(i, s + 1), v = azar(i, s + 2) ** 2.4 * 150, a = e ? w - v * .8 : w - 130 * u, b = e ? h * (.05 + .66 * u) : v * .5, r = 9 + 22 * azar(i, 4); if (tapa(a, b, r)) continue; g.fillStyle = ['#3d5a1f', '#527628', '#6d9434'][floor(azar(i, 3) * 3)]; g.globalAlpha = .9; g.beginPath(); g.ellipse(a, b, r, 7 + 14 * azar(i, 5), azar(i, 6) * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
      const x = w - 150; let y = h - 268; while (y < h - 116 && tapa(x, y, 84)) y += 6; g.fillStyle = '#1d5c33'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI, r = 74 + 9 * azar(i, s); g.lineTo(x + cos(a) * r, y + sin(a) * r); } g.fill(); g.strokeStyle = '#2f8a50'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 54, 0, 7); g.stroke();
      g.strokeStyle = '#d8f0c0'; g.lineWidth = 13; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 27, y + 2); g.lineTo(x - 7, y + 23); g.lineTo(x + 29, y - 21); g.stroke();
    }
    // El borde roto; arriba casi nada, para no morder el título
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; const m = 13; for (const q of [[0, 0, w, 4], [0, h - m, w, m], [0, 0, m, h], [w - m, 0, m, h]]) g.fillRect(...q);
    for (let i = 0; i < 210; i++) { const e = i % 4, u = azar(i, s + 30); g.beginPath(); g.arc(e === 0 ? m : e === 1 ? w - m : u * w, e === 2 ? -4 : e === 3 ? h - m : u * h, 4 + 13 * azar(i, s + 31) ** 3, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
  },
  // La tapa sobresale más que en las otras skins, y el filo se estira para rodearla
  halo: { blending: T.AdditiveBlending }, pulsa(gl, dim, s) { gl.halo.material.color.setScalar(dim ? .15 : s * 1.15); gl.rim.material.color.setScalar(dim ? .35 : .85 + .25 * s); gl.rim.scale.set(1.032, 1, 1.05); },
  rotulo(g, txt, x, y, s, { letra, align = 'left', menor }) { // letras de latón embutidas en la losa
    g.textAlign = align; g.textBaseline = 'middle'; g.font = `700 ${s}px ${letra}`; g.lineJoin = 'round'; g.strokeStyle = 'rgba(9,7,5,.92)'; g.lineWidth = s * .26; g.shadowColor = 'rgba(9,7,5,1)'; g.shadowBlur = s * .3; g.strokeText(txt, x, y); g.shadowBlur = 0;
    const q = g.createLinearGradient(0, y - s * .45, 0, y + s * .45); (menor ? ['#efe0b8', '#cbb27a', '#a88c55'] : ['#fff3cf', '#e6cf95', '#bd9a58']).forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; g.fillText(txt, x, y);
  },
  zona(q) {
    const e = 130, w = q.w + (q.n === 'mine' ? .26 : .12), d = q.d + .1, map = lienzo(w * e, d * e, (g, w, d) => { PINTA[q.n](g, w, d, e, q); if (q.n !== 'mine') for (let i = 8; i--;) { g.strokeStyle = 'rgba(8,5,3,.1)'; g.lineWidth = 20 + i * 12; g.strokeRect(0, 0, w, d); } });
    return new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), alumbra(new T.MeshStandardMaterial({ roughness: q.n === 'claude' ? .6 : .95, alphaTest: .5, map }), { grano: 0 }));
  },
  agua(g, w, d) { // cisterna oscura: monedas en el fondo y la antorcha en el agua
    const q = g.createRadialGradient(w * .5, d * .3, .2, w * .5, d * .5, d * .75); q.addColorStop(0, '#1c3a38'); q.addColorStop(.55, '#0f2426'); q.addColorStop(1, '#070f11'); g.fillStyle = q; g.fillRect(0, 0, w, d);
    const L = [...Array(170)].map((_, i) => { const a = azar(i, 1) * 6.3, r = azar(i, 2) ** .8 * 1.75; return i < 105 ? [w * .5 + cos(a) * r * 1.05, d * .34 + sin(a) * r * .72] : [azar(i, 3) * w, azar(i, 4) * d]; }).sort((a, b) => a[1] - b[1]);
    L.forEach(([x, y], i) => { const r = .075 + .035 * azar(i, 5), k = .55 + .45 * azar(i, 6), e = .62 + .3 * azar(i, 7), disco = (x, y, r) => { g.beginPath(); g.ellipse(x, y, r, r * e, 0, 0, 7); }; g.save(); g.translate(x, y); g.rotate(azar(i, 8) * 3); g.fillStyle = 'rgba(2,6,7,.75)'; disco(.018, .03, r); g.fill(); g.fillStyle = `rgb(${215 * k | 0},${160 * k | 0},${62 * k | 0})`; disco(0, 0, r); g.fill(); g.strokeStyle = `rgba(255,232,160,${.75 * k})`; g.lineWidth = .014; disco(0, 0, r * .68); g.stroke(); g.restore(); });
    for (let i = 0; i < 46; i++) { g.strokeStyle = i % 3 ? `rgba(150,205,195,${.06 + .16 * azar(i)})` : `rgba(255,196,120,${.12 + .28 * azar(i)})`; g.lineWidth = .016 + .022 * azar(i, 1); g.beginPath(); g.ellipse(azar(i, 12) * w, azar(i, 13) * d, .18 + azar(i, 4) * .5, .05 + .1 * azar(i, 5), 0, PI * azar(i, 6), PI * (azar(i, 6) + 1)); g.stroke(); }
    for (let i = 9; i--;) { g.strokeStyle = 'rgba(2,5,6,.16)'; g.lineWidth = .16 + i * .15; g.beginPath(); g.roundRect(0, 0, w, d, 1); g.stroke(); }
  },
  entorno(g, { zs, W, D, x1, z0, cols, LM, estanque, fosa }) {
    const pon = (geo, m, x = 0, y = 0, z = 0, ry = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; o.raycast = () => {}; g.add(o); return o; };
    const L = -W / 2 - LM - 2.7, R = x1 + (cols > 1 ? 3 : 3.5), Z = z0 - 2.1, F = D / 2 + 7, ALTO = 3.3, metal = pintado({ grano: 0 }), fuego = [], focos = [], oro = [];
    // El suelo; bajo un cuadro no hacen falta losas
    const tapada = (x, z, w, d) => zs.some(q => x - w / 2 > q.x + .1 && x + w / 2 < q.x + q.w - .1 && z - d / 2 > q.z - D / 2 + .1 && z + d / 2 < q.z + q.d - D / 2 - .1);
    siembra(g, aparejo(L - .3, R + .3, Z - .3, F, 1.12, 1.65, 5).flatMap(([x, z, w, d], i) => tapada(x, z, w, d) ? [] : [[en(x, -.22 - .035 * azar(i, 3), z, (azar(i, 1) - .5) * .016, 0, (azar(i, 2) - .5) * .016, w - .05, .3, d - .05), .72 + .55 * azar(i, 4) ** 1.2]]), '#3e3933', false);
    pon(new T.PlaneGeometry(R - L + 60, F - Z + 60).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#14110f', roughness: 1 }), (L + R) / 2, -.2, (F + Z) / 2).castShadow = false;
    // Los muros, con su albardilla
    const muro = aparejo(L, R, -.2, ALTO, .62, 1.25, 11).map(([u, v, w, h], i) => [en(u, v, Z - .3 + .06 * azar(i, 1), PI / 2, 0, 0, w - .035, .7, h - .035), .7 + .5 * azar(i, 2)]);
    aparejo(L - 1, R + 1, 0, .8, .9, 1.5, 21).forEach(([u, , w], i) => muro.push([en(u, ALTO + .1, Z - .4, 0, 0, 0, w - .04, .34, 1.05), .95 + .4 * azar(i, 3)]));
    for (const s of [-1, 1]) {
      aparejo(Z, F, -.2, ALTO, .62, 1.25, 14 + s).forEach(([u, v, w, h], i) => muro.push([new T.Matrix4().makeRotationY(-s * PI / 2).setPosition(s < 0 ? L - .3 : R + .3, v, u).multiply(en(0, 0, 0, PI / 2, 0, 0, w - .035, .7 + .08 * azar(i, 1), h - .035)), .7 + .5 * azar(i, 2)]));
      aparejo(Z + .1, F, 0, .8, .9, 1.5, 24 + s).forEach(([u, , w], i) => muro.push([en(s < 0 ? L - .4 : R + .4, ALTO + .1, u, 0, PI / 2, 0, w - .04, .34, 1.05), .95 + .4 * azar(i, 3)]));
    }
    siembra(g, muro, '#4a443c');
    // El zócalo de cada cuadro
    for (const q of zs) pon(cubo(q.w + (q.n === 'mine' ? .02 : .2), .16, q.d + (q.n === 'mine' ? .08 : .15)), piedra({ mine: '#2c0a12', claude: '#4a5760', wait: '#4a2f18', parked: '#6b655a', done: '#3b4a22' }[q.n]), q.x + q.w / 2, -.085, q.z + q.d / 2 - D / 2).castShadow = false;
    // Columnas con antorcha a los lados
    const gc = columna(), ga = antorcha(), mc = pintado(), pilar = (x, z, ry) => { pon(gc, mc, x, 0, z); const tx = x + sin(ry) * .62, tz = z + cos(ry) * .62; pon(ga, metal, tx, 2.05, tz, ry); fuego.push([tx + sin(ry) * .17, 2.25, tz + cos(ry) * .17]); };
    for (const k of [0, 1 / 3, 2 / 3, 1]) { const z = -D / 2 + .4 + (D + 1) * k; pilar(L + .95, z, PI / 2); if (!fosa || z > fosa.z + fosa.d / 2 + 1 || cols < 2) pilar(R - .95, z, -PI / 2); }
    // El Mimic, bajo la poule; si ahí no cabe, más pequeño, en el pasillo de la derecha
    const mz = estanque ? max(5, estanque.z + estanque.d / 2 + 5.2) : 0, mx = (W / 2 + x1) / 2 - .35;
    if (cols > 1 && estanque && mz < D / 2 + 2) { this.duro = mimic(g, mx, mz, focos, oro); for (const s of [-1, 1]) pilar(mx + s * 3.9, mz - 1.6, 0); } else this.duro = mimic(g, R - 1.4, -D / 2 + .4 + (D + 1) / 2, focos, oro, -.3, .62);
    // Un cofre corriente en su rincón, y monedas por el suelo
    { const x = L + 1.5, z = D / 2 - 1.7, k = .95, c = cos(.9), s = sin(.9), o = pon(cofre(), metal, x, 0, z, .9); o.scale.setScalar(k); brillo(g, x, .8 * k, z, 2.6, 2, '255,196,84', .5);
      for (let i = 0; i < 46; i++) { const u = i < 24, a = azar(i, 2) * 6.3, r = u ? azar(i, 6) * .5 : .75 + 1.1 * azar(i, 7) ** 2, X = cos(a) * r, Y = u ? sin(a) * r * .55 : abs(sin(a)) * r + .15, i0 = (azar(i, 7) - .5) * (u ? 1.2 : .2); oro.push(en(x + (X * c + Y * s) * k, u ? .74 * k - r * .12 : -.02, z + (-X * s + Y * c) * k, i0, a, u ? (azar(i, 8) - .5) * 1.2 : 0)); } }
    if (estanque) for (let i = 0; i < 26; i++) { const a = azar(i, 61) * 6.3; oro.push(en(estanque.x + cos(a) * (estanque.w / 2 + .75 + .5 * azar(i, 62)), -.02, estanque.z + sin(a) * (estanque.d / 2 + .75 + .4 * azar(i, 63)), 0, a, 0)); }
    monedas(g, oro);
    // La fragua: postes, cuerdas y yunque
    if (fosa) {
      const a = fosa.w / 2 + .5, b = fosa.d / 2 + .5, y = .98, P = [[-a, -b + .5], [a, -b + .5], [a, b], [-a, b]], esparto = pintado({ grano: 0 }, { roughness: 1 }), nudo = new T.MeshStandardMaterial({ color: '#a98450', roughness: 1 });
      pon(junta(P.flatMap(([x, z]) => [[cil(.1, .13, 1.15, 7), '#6b4526', en(x, .52, z)], [cil(.15, .15, .1, 7), HIERRO, en(x, 1.08, z)], [cil(.17, .2, .14, 7), HIERRO, en(x, .02, z)]])), metal, fosa.x, 0, fosa.z);
      for (const [i, j] of [[1, 2], [2, 3], [3, 0]]) { const [p, q] = [P[i], P[j]]; pon(cuerda([0, .25, .5, .75, 1].map(u => [p[0] + (q[0] - p[0]) * u, y - .38 * (1 - (2 * u - 1) ** 2), p[1] + (q[1] - p[1]) * u])), esparto, fosa.x, 0, fosa.z); }
      for (const [x, z] of P) for (const dy of [0, .072, .144]) pon(new T.TorusGeometry(.14, .045, 5, 12).rotateX(PI / 2), nudo, fosa.x + x, .84 + dy, fosa.z + z);
      pon(yunque(), metal, fosa.x - .2, 0, fosa.z + b + 1.05, .35); pon(cuerda([...Array(40)].map((_, i) => { const r = .36 + .004 * i; return [cos(i * .55) * r, .04 + i * .006, sin(i * .55) * r]; })), esparto, fosa.x + 1.15, 0, fosa.z + b + .95); focos.unshift([fosa.x, .9, fosa.z, -1.1]);
    }
    llamas(g, fuego); enciende([...focos, ...fuego.map(([x, y, z]) => [x, y + .5, z, 1])]);
  }
};
