// Herramientas de los diez cuerpos del elenco: formas, capas y paletas. Solo las carga el taller (taller.js).
import * as T from 'three';
import { medir as mide, Taller, rampa, une, elip, cono, lim, H, HUESOS, col, suave, mez, hypot, uni } from './avatares.js';
export { T, rampa, une, elip, cono, lim, H, col, suave, mez, hypot, uni };
const { min, max, abs, sin, cos, PI, atan2, sqrt, exp, floor } = Math;
export const R = {
  hierro: ['#0c0b12', '#262430', '#4b4858', '#86839a', '#dcd9e8'], hueso: ['#4a352f', '#937a66', '#d3bd9b', '#f3e6c9', '#fffaf0'], piedra: ['#1a1522', '#3d3548', '#6d6376', '#a096a6', '#ddd4df'],
  cuero: ['#170c0b', '#3f241c', '#6e4431', '#a06f4e', '#d9ae86'], tela: ['#0f0815', '#271830', '#432d4f', '#6c5279', '#aa93b5'], oro: ['#2c180b', '#6e4620', '#b8863f', '#e8c178', '#fff3c8'], negro: ['#08060c', '#17131f', '#2c2637', '#544b62', '#9389a3'],
};
const CELDA = .022;
// La forma de un cuerpo no cambia con la IA: se esculpe una vez y luego solo se pinta. Las capas van siempre en el mismo orden
let formas = [], turno = 0;
export const conMemoria = (l, haz) => { formas = l; turno = 0; return haz(); };
const forma = (...a) => formas[turno++] ??= mide(...a);
export const LADOS = [[1, 'L'], [-1, 'R']];
export const S1 = [.19, .63, 0], S2 = [.385, .445, 0], S3 = [.595, .235, .02];
export const esp = ([x, y, z], s) => [x * s, y, z];
export const caja = (c, h, r = .02) => (x, y, z) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };
export const gira = (f, c, e) => { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...e)).invert().elements; return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return f(c[0] + m[0] * x + m[4] * y + m[8] * z, c[1] + m[1] * x + m[5] * y + m[9] * z, c[2] + m[2] * x + m[6] * y + m[10] * z); }; };
// Tubo por una curva suave, con radio que cambia de punta a punta (r: lista repartida por igual)
export const curva = (pts, r, n = 14, plano) => { n *= 3;
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))).getPoints(n).map(p => p.toArray()), rr = i => { const x = i / n * (r.length - 1), k = min(r.length - 2, floor(x)); return mez(r[k], r[k + 1], x - k); }, rad = c.map((_, i) => rr(i));
  const b = c.reduce((m, p) => [min(m[0], p[0]), min(m[1], p[1]), min(m[2], p[2]), max(m[3], p[0]), max(m[4], p[1]), max(m[5], p[2])], [9, 9, 9, -9, -9, -9]), R = max(...r), kz = plano || 1;
  return (x, y, z) => {
    const q = hypot(max(b[0] - x, 0, x - b[3]), max(b[1] - y, 0, y - b[4]), max(b[2] - z, 0, z - b[5])); if (q > R + .12) return q - R;
    // Primero el punto más cercano a saltos; luego solo los tramos de alrededor
    let m = 9e9, j = 0; for (let i = 0; i <= n; i += 3) { const p = c[i], e = hypot(x - p[0], y - p[1], z - p[2]) - rad[i]; if (e < m) { m = e; j = i; } }
    let d = 9; for (let i = max(0, j - 4); i < min(n, j + 4); i++) { const [ax, ay, az] = c[i], [bx, by, bz] = c[i + 1], ux = bx - ax, uy = by - ay, uz = bz - az, t = lim(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)); d = min(d, hypot(x - ax - ux * t, y - ay - uy * t, (z - az - uz * t) * kz) - mez(rad[i], rad[i + 1], t)); }
    return d;
  };
};
// Piedra tallada: un poliedro de caras al azar
export const roca = (c, r, semilla, n = 13, k = .012) => {
  let s = semilla * 9301 + 49297; const az = () => (s = (s * 9301 + 49297) % 233280) / 233280, N = [];
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + az() * .9, q = sqrt(1 - y * y), v = uni([cos(a) * q + .3 * (az() - .5), y + .3 * (az() - .5), sin(a) * q + .3 * (az() - .5)]); N.push([...v, hypot(v[0] * r[0], v[1] * r[1], v[2] * r[2]) * (.84 + .16 * az())]); }
  return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let d = -9; for (const q of N) { const e = x * q[0] + y * q[1] + z * q[2] - q[3]; d = -une(-d, -e, k); } return d; };
};
const pal = (r, mas = .06) => (x, y, z, n, luz) => rampa(r, luz + mas);
export const en = (x, y, z, e, s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...(e || [0, 0, 0]))), new T.Vector3(...(s || [1, 1, 1])));

// Soga de tres cabos cerrada en anillo, tumbada
export function soga(r, g, vueltas = 14, sx = 1, sz = 1) {
  const geo = new T.TorusGeometry(r, g, 14, 150), p = geo.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const u = floor(i % 151) / 150 * 2 * PI, a = floor(i / 151) / 14 * 2 * PI, q = g * (.74 + .34 * abs(cos(1.5 * a + vueltas * u * .5))), k = r + q * cos(a); v.set(k * cos(u) * sx, q * sin(a), k * sin(u) * sz); p.setXYZ(i, v.x, v.y, v.z); }
  geo.index.array.reverse(); geo.computeVertexNormals(); return geo;
}
export const paja = (x, y, z, n) => rampa(R.hueso, .48 + .3 * n[1] + .16 * n[2]);
export const ACERO = ['#23242f', '#565b6e', '#98a0b4', '#d5dbe8', '#ffffff'];
// Un cuerpo por capas: cada capa es una lista de piezas fundidas que se pinta y se cuelga de los huesos
export class Cuerpo extends Taller {
  capa(pinta, fx, haz, o = {}) {
    const P = [], pon = (h, k, f) => P.push({ h: H[h].i, k, f }), par = (h, k, f) => { for (const [s, l] of LADOS) pon(h + l, k, f(s)); }, menos = [];
    haz(pon, par, f => menos.push(f));
    const campo = Q => (x, y, z) => { let d = 9; for (const q of Q) d = une(d, q.f(x, y, z), q.k); for (const m of menos) d = -une(-d, m(x, y, z), .012); return d; }, f = campo(P);
    f.cerca = (x, y, z, r) => { const D = P.map(q => q.f(x, y, z)), d = min(...D); return campo(P.filter((q, i) => D[i] < d + r * 2 + .1)); };
    const D = new Float64Array(HUESOS.length), pesos = (x, y, z) => { D.fill(9); let d0 = 9; for (const q of P) { const d = q.f(x, y, z); if (d < D[q.h]) D[q.h] = d; if (d < d0) d0 = d; } const l = []; let t = 0; D.forEach((d, h) => { if (d < d0 + .12) l.push([h, exp((d0 - d) / .022)]); }); l.sort((a, b) => b[1] - a[1]).length = min(4, l.length); for (const q of l) t += q[1]; for (const q of l) q[1] /= t; return l; };
    this.añade(forma(f, o.caja || [-1, -.04, -.62, 1, 1.75, .8], (o.c || 1) * CELDA, pesos), Array.isArray(pinta) ? pal(pinta) : pinta, fx); return f;
  }
  bola(p, r, hueso, c, fx = [.2, 0], s, e) { this.pieza(new T.SphereGeometry(r, 18, 12), hueso, c, fx, en(...p, e, s)); }
  tubo(pts, r, hueso, c, fx = [.4, 0], n = 24) { this.pieza(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 7), hueso, c, fx); }
  // Trazo pegado a la superficie, visto de frente
  trazo(f, pts, r, hueso, c, fx, z1 = .7) { const L = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k <= 5; k++) { if (k === 5 && i < pts.length - 2) continue; const x = mez(pts[i][0], pts[i + 1][0], k / 5), y = mez(pts[i][1], pts[i + 1][1], k / 5); let z = z1; for (let n = 0; n < 60 && z > -.5; n++) { const d = f(x, y, z); if (d < .004) break; z -= max(d * .8, .003); } L.push([x, y, z]); } this.tubo(L, r, hueso, c, fx, L.length * 2); }
}
// Un objeto suelto con la misma pintura; su origen es por donde se coge
export function objeto(haz) { const t = new Cuerpo(); haz(t); return t.geometria(); }
export function campoSuelto(t, f, pinta, fx, cajaF, c = 1) { t.añade(forma(f, cajaF, CELDA * c, [[[0, 1]]]), Array.isArray(pinta) ? pal(pinta) : pinta, fx); }
