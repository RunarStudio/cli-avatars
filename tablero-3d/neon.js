// Herramientas de los diez neón: materiales, trazos LED pegados a cualquier superficie y la luz que derraman, pintada en los vértices. Solo las carga el taller.
import { T, Cuerpo, elip, cono, rampa, col, suave, mez, hypot, uni, en, esp, S3 } from './escultor.js';
const { max, min, abs, PI, floor } = Math;
export const M = {
  grafito: ['#0b0c15', '#20232f', '#3c4153', '#6a7186', '#b4bbce'], goma: ['#08080e', '#171922', '#2c2f3d', '#50556a', '#8b91a6'], loza: ['#3f4152', '#83879b', '#bfc3d2', '#e4e7f0', '#ffffff'],
  pizarra: ['#12111d', '#2b2a40', '#504f6d', '#8382a2', '#c8c7dc'], acero: ['#23242f', '#565b6e', '#98a0b4', '#d5dbe8', '#ffffff'], lona: ['#1d1815', '#43382f', '#70604f', '#a08d76', '#d8c8b0'],
  piel1: ['#4a2418', '#8a5138', '#c08763', '#e2b48f', '#f9dcc0'], piel2: ['#22110c', '#4c2a1d', '#7a4a33', '#a9704f', '#d6a27c'], piel3: ['#331a12', '#6b3d29', '#a06a49', '#cb9670', '#efc6a2'], pelo: ['#0d0a12', '#221c2b', '#3e3449', '#665a72', '#a297ad'],
};
export const L = i => i ? 'R' : 'L';
const nor = (f, [x, y, z], e = .006) => uni([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
export const pega = (f, p, fuera = 0) => { p = [...p]; for (let i = 0; i < 14; i++) { const d = f(...p) - fuera; if (abs(d) < .001) break; const n = nor(f, p); p = p.map((v, k) => v - n[k] * d * .85); } return p; };
// Color de un tubo encendido: blanco por fuera, del color de la IA por los lados
export const luz = (A, k = .5) => (x, y, z, n, l, q = .5) => col(A[3]).lerp(col(A[4]), k * q);
export class Neon extends Cuerpo {
  constructor(A) { super(); this.A = A; this.leds = []; }
  // Un trazo LED por puntos del espacio; con f, cada punto baja a esa superficie
  led(pts, hueso, r = .02, { f, k = .55, cierra, n = 5, curvo } = {}) {
    let q = []; const N = pts.length - (cierra ? 0 : 1); if (curvo) q = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), !!cierra).getPoints(N * n).map(p => p.toArray()); else { for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) q.push(pts[i].map((v, c) => mez(v, pts[(i + 1) % pts.length][c], j / n))); if (!cierra) q.push(pts.at(-1)); }
    if (f) q = q.map(p => pega(f, p, r * .25)); if (cierra && curvo) q.pop();
    const cur = new T.CatmullRomCurve3(q.map(p => new T.Vector3(...p)), !!cierra, 'catmullrom', .1), a = this.pos.length / 3, A = this.A, t0 = col(A[1]).lerp(col(A[2]), .6), t1 = col(A[2]), t2 = col(A[2]).lerp(col(A[3]), .55).lerp(col('#ffffff'), max(0, k - .45) * .9);
    this.pieza(new T.TubeGeometry(cur, q.length * 2, r, 7, !!cierra), hueso, (x, y, z, m) => { const s = f ? m[0] * (this.nf = nor(f, [x, y, z]))[0] + m[1] * this.nf[1] + m[2] * this.nf[2] : .6; return t0.clone().lerp(t1, suave(-.4, .3, s)).lerp(t2, suave(.6, 1, s)); }, [.35, 1]);
    if (!cierra) for (const p of [q[0], q.at(-1)]) this.pieza(new T.SphereGeometry(r, 8, 6), hueso, () => t1, [.35, 1], en(...p));
    this.leds.push([a, this.pos.length / 3]); return q;
  }
  // Una pieza entera encendida
  brilla(g, hueso, c, m, fx = [.3, 1]) { const a = this.pos.length / 3; this.pieza(g, hueso, c, fx, m); this.leds.push([a, this.pos.length / 3]); }
  // Plancha recortada en plano y con bisel: aristas vivas y pocos triángulos
  placa(pts, g, hueso, c, m, fx = [.35, 0], b = .012) { const e = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: g, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -g / 2); this.pieza(e, hueso, Array.isArray(c) ? (x, y, z, n) => rampa(c, .5 + .3 * n[1] + .12 * n[2]) : c, fx, m); }
  // El resplandor: tiñe y enciende un poco lo que queda cerca de un LED. No cuesta nada por fotograma
  derrama(r = .085, k = .62) {
    const P = new Map(), key = (x, y, z) => floor(x / r) + ',' + floor(y / r) + ',' + floor(z / r), es = new Uint8Array(this.pos.length / 3); for (const [a, b] of this.leds) for (let i = a; i < b; i++) { es[i] = 1; if (i % 3) continue; const p = [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], q = key(...p); P.get(q)?.push(p) ?? P.set(q, [p]); }
    const tono = col(this.A[2]), c = new T.Color(); for (let i = 0; i < es.length; i++) { if (es[i] || this.fx[i * 2 + 1] > .3) continue; const [x, y, z] = [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; let d = r;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const p of P.get(key(x + a * r, y + b * r, z + e * r)) ?? []) { const q = hypot(x - p[0], y - p[1], z - p[2]); if (q < d) d = q; }
      if (d < r) { const w = (1 - d / r) ** 1.4 * k * (this.fx[i * 2] < .12 ? .25 : 1); c.setRGB(this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]).lerp(tono, w); this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b; this.fx[i * 2 + 1] = max(this.fx[i * 2 + 1], w * .75); } }
    return this;
  }
}
// Luz propia que late: canal (0 a 40) da su ritmo y nivel (0 a 1) desde qué altura de la ola se enciende. Lo lee el material de avatares.js
export const late = (canal, nivel) => 2 + canal + min(.95, max(.02, nivel));
export const suelto = (A, haz) => { const t = new Neon(A); haz(t); return t.derrama().geometria(); };
// Mano con cuatro dedos sobre el hueso del antebrazo
export const mano = (par, k = 1) => { par('ante', .02, s => elip(esp(S3, s), [.068 * k, .064 * k, .06 * k])); for (const [a, b] of [[[.62, .215, .06], [.645, .155, .09]], [[.645, .22, .025], [.68, .155, .035]], [[.635, .215, -.02], [.665, .155, -.03]], [[.56, .22, .06], [.55, .175, .105]]]) par('ante', .012, s => cono(esp(a, s), esp(b, s), .03 * k, .024 * k)); };
export const ojos = (t, x, y, z, r = .05, c = '#150d18') => { for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(r, 18, 14), 'cabeza', c, [.1, 0], en(x * s, y, z, [0, .45 * s, 0], [.85, 1.15, .6])); t.bola([x * s + .012, y + r * .45, z + r * .62], r * .26, 'cabeza', '#ffffff', [.2, 1]); } };
export const aro = (r, n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * PI, r));
