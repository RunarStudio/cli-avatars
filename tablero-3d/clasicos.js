// Herramientas de los nueve clásicos: colores, la cara con antifaz y piezas trazadas a mano (mechones, telas, llamas), que casi no cuestan. Solo las carga el taller.
import { T, H, R, elip, rampa, col, suave, mez, lim, en, uni, S2, S3 } from './escultor.js';
import { Neon } from './neon.js';
const { max, min, abs, sin, cos, PI, floor } = Math;
export const C = {
  arena: ['#3e2712', '#80582f', '#bd9259', '#dfbe88', '#fbe8c4'], lona: ['#5c5148', '#9a8d7e', '#d2c7b6', '#efe8da', '#ffffff'], rojo: ['#24040e', '#650d1e', '#ad1f2b', '#db4a45', '#ff9a88'], verde: ['#0c1c0e', '#26451a', '#4f7628', '#7fa543', '#c4dc8c'],
  hielo: ['#38426c', '#7f90b4', '#b8cadf', '#e0ecf6', '#ffffff'], añil: ['#0c0c26', '#211f4c', '#3d3a7d', '#6563ad', '#a7a5dc'], piel: ['#7a4630', '#c08a62', '#eabf94', '#fadcb8', '#fff0de'], cobalto: ['#060b30', '#112068', '#253ea8', '#4f6ad4', '#a5b6f6'],
  sol: ['#5a3204', '#b5740a', '#f0b41a', '#ffd955', '#fff4bc'], plata: ['#3a3848', '#7d7b90', '#bdbccd', '#e6e5f0', '#ffffff'], siam: ['#5a3a2c', '#a88468', '#dcc0a2', '#f3dfc8', '#fff8ec'], perla: ['#3c7cb0', '#6fb2dc', '#a2daf2', '#d8f5fc', '#ffffff'], ebano: ['#07060f', '#161327', '#2b2744', '#4d4870', '#8b86b0'], roca: ['#241708', '#4a3414', '#7a5f2a', '#a88d4c', '#dcc98e'],
};
export const pinta = (r, mas = .04) => (x, y, z, n, l) => rampa(r, l + mas);
const V = p => new T.Vector3(...p), medio = (l, u) => { const x = u * (l.length - 1), k = min(l.length - 2, floor(x)); return mez(l[k], l[k + 1], x - k); };

// Mechón, rama o cola: un tubo que cambia de grueso. raiz: cuánto se oscurece donde nace. cae: [dirección, cuánto] cuelga hacia un lado
export function barra(pts, r, { n = 10, l = 8, raiz = .25, plano = 1, cae, abierta } = {}) {
  const c = new T.CatmullRomCurve3(pts.map(V)), F = c.computeFrenetFrames(n), pos = [], idx = [], us = [], p = new T.Vector3(), d = new T.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); for (let j = 0; j < l; j++) { const a = j / l * 2 * PI; d.copy(F.normals[i]).multiplyScalar(cos(a)).addScaledVector(F.binormals[i], sin(a) * plano); const q = medio(r, i / n) + (cae ? cae[1] * i / n * max(0, d.dot(V(cae[0]))) ** 2 : 0); pos.push(p.x + d.x * q, p.y + d.y * q, p.z + d.z * q); us.push(i / n); if (i < n) { const a = i * l + j, b = i * l + (j + 1) % l; idx.push(a, b, a + l, b, b + l, a + l); } } }
  if (!abierta) for (const i of [0, n]) { const k = pos.length / 3; c.getPointAt(i / n, p); pos.push(p.x, p.y, p.z); us.push(i / n); for (let j = 0; j < l; j++) { const a = i * l + j, b = i * l + (j + 1) % l; idx.push(k, ...(i ? [a, b] : [b, a])); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const nor = [...g.attributes.normal.array];
  return { pos, nor, idx, us, luz: us.map((u, i) => .5 + .2 * nor[i * 3 + 1] + .1 * u - raiz * (1 - u) ** 2) };
}
// Vuelo de tela con pliegues: de r0 a r1 entre las alturas y0 e y1; bajo(ángulo) es dónde acaba
export const vuelo = (y0, y1, r0, r1, bajo, { n = 9, q = .018, p = .9, zk = 1.08, f = 0, ...o } = {}) => ({ y0, y1, bajo, zk, r: (a, k) => mez(r0, r1, k ** p) + q * k * cos(a * n + f), ...o });
// Tela que rodea el cuerpo, con su revés y su canto. abre(k): medio ángulo de la abertura de delante a esa altura
export function tela({ y0, y1, r, bajo, zk = 1, abre, g = .022, n = 56, m = 7 }) {
  const P = (i, j, d) => { const u = i / n, k = j / m, ang = k => { const o = abre ? abre(k) : 0; return mez(o, 2 * PI - o, u); }; let a = ang(k), y = mez(y0, bajo(a), k); a = ang(lim((y0 - y) / (y0 - y1))); const q = r(a, lim((y0 - y) / (y0 - y1))) - d; return [q * sin(a), y, q * cos(a) / zk]; }, lado = d => {
    const pos = [], nor = [], idx = [], luz = [], s = d ? -1 : 1, e = .02; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = P(i, j, d), A = P(i + e, j, d), B = P(i, j + (j ? -e : e), d), u = A.map((v, c) => v - p[c]), w = B.map((v, c) => (j ? v - p[c] : p[c] - v)), N = uni([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]).map(v => v * s), pl = [-2, 2].map(q => { const x = P(i + q, j, d); return Math.hypot(x[0], x[2] * zk); }), h = Math.hypot(p[0], p[2] * zk) - (pl[0] + pl[1]) / 2; pos.push(...p); nor.push(...N); luz.push(.5 + .2 * N[1] + s * lim(h * 14, -.22, .18) - (d ? .22 : 0));
      if (i < n && j < m) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(...(d ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); } } return { pos, nor, idx, luz }; }, f = lado(0), b = lado(g), N = f.pos.length / 3;
  // El canto: el bajo y, si está abierta, los dos bordes de delante
  const canto = { pos: [...f.pos, ...b.pos], nor: [...f.nor, ...f.nor], idx: [], luz: [...f.luz, ...f.luz] }; for (let i = 0; i < n; i++) { const a = m * (n + 1) + i; canto.idx.push(a, a + N, a + 1, a + 1, a + N, a + 1 + N); } if (abre) for (let j = 0; j < m; j++) { const a = j * (n + 1), c = a + n + 1, d = a + n, e = d + n + 1; canto.idx.push(a, a + N, c, c, a + N, c + N, d, e, d + N, e, e + N, d + N); }
  return { fuera: f, dentro: b, canto };
}
// Reparto de una túnica entre los huesos: por delante cuelga de los muslos, así anda y se sienta con ella puesta
export const caida = (x, y, z) => { const p = suave(.42, .52, y), f = suave(-.08, .12, z) * suave(.42, .16, y) * .92, l = suave(-.12, .12, x); return [['pecho', p], ['cadera', (1 - p) * (1 - f)], ['musloL', (1 - p) * f * l], ['musloR', (1 - p) * f * (1 - l)]]; };

export class Clasico extends Neon {
  capa(c, fx, haz, o = {}) { return super.capa(c, fx, haz, { ...o, c: (o.c || 1) * 1.35 }); }
  bola(p, r, hueso, c, fx = [.2, 0], s, e) { const n = r < .035 ? 8 : 14; this.pieza(new T.SphereGeometry(r, n, floor(n * .7)), hueso, c, fx, en(...p, e, s)); }
  tubo(pts, r, hueso, c, fx = [.4, 0], n = pts.length * 4) { this.pieza(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)), n, r, 6), hueso, c, fx); }
  // Una malla ya trazada; hueso: su nombre, o un reparto por punto
  suma(g, hueso, c, fx = [.7, 0]) { const { pos, us } = g, pesos = []; for (let i = 0; i < pos.length; i += 3) { const q = (typeof hueso === 'function' ? hueso(pos[i], pos[i + 1], pos[i + 2], us?.[i / 3]) : [[hueso, 1]]).filter(q => q[1] > .01), s = q.reduce((s, q) => s + q[1], 0); pesos.push(q.map(([h, w]) => [H[h]?.i ?? 0, w / s])); } this.añade({ ...g, pesos }, Array.isArray(c) ? pinta(c) : c, fx); }
  barra(pts, r, hueso, c, fx, o) { this.suma(barra(pts, r, o), hueso, c, fx); }
  tela(o, hueso, c, reves, fx) { const { fuera, dentro, canto } = tela(o); this.suma(fuera, hueso, c, fx); this.suma(canto, hueso, c, fx); if (reves) this.suma(dentro, hueso, reves, fx); }
  // Llama: un corazón redondo y lenguas que suben. Alumbra lo que tiene al lado
  llama([x, y, z], e, hueso = '') { const a = this.pos.length / 3, c = (X, Y, Z, n) => rampa(this.A, 1 - .56 * suave(y - .02 * e, y + .4 * e, Y) + .1 * n[1]), fx = [.4, .95]; this.pieza(new T.SphereGeometry(.135 * e, 14, 10), hueso, c, fx, en(x, y, z));
    for (const [dx, dz, h, w, q] of [[0, 0, .43, .115, .03], [.08, .02, .29, .075, .05], [-.09, .02, .33, .08, -.04], [.02, -.08, .3, .08, .02], [0, .08, .22, .07, -.02]]) this.barra([[x + dx * .4 * e, y, z + dz * .4 * e], [x + dx * 1.3 * e, y + h * .35 * e, z + dz * e], [x + (dx * .7 + q * .4) * e, y + h * .68 * e, z + dz * .8 * e], [x + (dx + q) * e, y + h * e, z + dz * .6 * e]], [w * e, w * .95 * e, w * .5 * e, .003], hueso, c, fx, { n: 7, l: 7, raiz: 0 });
    this.leds.push([a, this.pos.length / 3]); this.pieza(new T.SphereGeometry(.09 * e, 12, 9), hueso, '#fffbe6', [.3, 1], en(x, y - .01 * e, z + .062 * e)); }
}
export const suelto = (A, haz) => { const t = new Clasico(A); haz(t); return t.derrama().geometria(); };
// Cara con antifaz: la misma en los tres encapuchados, para que se vea que son familia. Los ojos van en los párpados y se cierran
export function antifaz(t, piel = C.piel) {
  const f = t.capa((x, y, z, n, l) => rampa(piel, l + .2).lerp(col('#120c1a'), .9 * suave(1.03, 1.07, y)), [.6, 0], (pon) => { pon('cabeza', .05, elip([0, .955, .04], [.19, .18, .185])); pon('cabeza', .04, elip([0, .865, .12], [.1, .075, .1])); pon('cabeza', .02, elip([0, .925, .235], [.026, .034, .03])); }, { c: .9 });
  t.capa(pinta(['#050409', '#0c0a14', '#1a1626', '#3a3450', '#6a6488']), [.4, 0], (pon) => pon('cabeza', .01, (x, y, z) => max(f(x, y, z) - .014, abs(y - .985 - .12 * abs(x)) - .056 + .05 * max(0, .06 - abs(x)), .02 - z)), { c: .75 });
  for (const s of [1, -1]) t.pieza(new T.SphereGeometry(.04, 12, 8), s > 0 ? 'parpL' : 'parpR', '#ffffff', [.2, .85], en(.083 * s, .995, .218, [0, .38 * s, .2 * s], [1.15, .72, .5]));
  t.tubo([[-.035, .868, .222], [.0, .861, .23], [.04, .872, .22]], .008, 'cabeza', '#6e2e22', [.7, 0]); return f;
}
// Manga de campana: del hombro al codo y, desde ahí, abierta y colgando; el hueco es un tapón oscuro
export function manga(t, l, s, [r0, r1, cae], corte, tela, forro, fx = [.75, 0]) {
  const d = uni(S3.map((v, i) => v - S2[i])), p = k => [(S2[0] + d[0] * k) * s, S2[1] + d[1] * k, d[2] * k], abajo = [-.707 * s, -.707, 0];
  t.barra([[.13 * s, .66, 0], [.2 * s, .62, 0], p(-.06), p(.02)], [r0 * .7, r0, r0 * 1.05, r0], (x, y, z, u) => [['pecho', .5 * suave(.3, 0, u)], ['brazo' + l, 1 - .5 * suave(.3, 0, u)]], tela, fx, { n: 8, l: 12, raiz: .1 });
  t.barra([p(-.05), p(corte * .5), p(corte)], [r0 * 1.02, mez(r0, r1, .6), r1], 'ante' + l, tela, fx, { n: 7, l: 16, raiz: .12, cae: [abajo, cae], abierta: 1 });
  t.barra([p(corte - .06), p(corte - .012)], [r1 - .02, r1 - .012], 'ante' + l, forro, [.95, 0], { n: 2, l: 16, raiz: 0, cae: [abajo, cae] });
}
// Párpado que baja sobre un ojo redondo; el hueso lo gira elenco-clasicos.js alrededor del ojo
export const parpado = (t, l, c, r, color, esc = 1) => t.pieza(new T.SphereGeometry(r, 14, 6, 0, 2 * PI, 0, PI * .52), 'parp' + l, color, [.5, 0], en(...c, null, [1, 1, esc]));
export { T, R };
