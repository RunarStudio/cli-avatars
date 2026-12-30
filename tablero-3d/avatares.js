// Avatares 3D de los bots: figura, esqueleto y gestos, hechos en código. index.html usa quien(), posar(), sinSitio(), alLlegar() y tick(); ajustes.js, cambia(); vestidor.js, muda(), baraja() y lleva(); poule.js, suelta() y las herramientas de escultura.
import * as T from 'three';
import { camino, ruta } from './paseo.js';
import { ELENCO, elenco, adapta } from './elenco.js';
import { DUO, FILO, aura } from './puente.js';
import { APAGA, mov } from './movimiento.js';
import { funde } from './fundido.js';
import { lugares, recorte } from './avatares-caja.js';

/* ---------- pieles: los datos que cambian de un bot a otro ---------- */
// piel y tela van de sombra a luz. bots: nombres con los que firma, sin emojis y en minúsculas; los del duende verde salen de «goblinBots», en config.json.
const PIELES = {
  'simulador-matraz': {
    bots: [], cuerpo: 'goblin', gafas: true, accesorio: 'matraz',
    piel: ['#22300a', '#47600f', '#7c9e1b', '#a9cd31', '#dcf47a'], tela: ['#2a2c3c', '#50526a', '#83869c', '#c3c6d6'],
    cuero: '#6b3f26', metal: '#c08a45', ojo: '#ffe27a', liquido: '#6fe9ff', pelo: '#3a2a1c',
  },
};
// Ayudantes: una piel por IA, de su color, para todo el que no tiene la suya
const AYUDANTE = { bots: [], cuerpo: 'goblin', gafas: true, accesorio: 'matraz', tela: ['#160c1c', '#2f1d38', '#54405f', '#83708d', '#c4b3cb'], cuero: '#3b2430', metal: '#cfc6d6' };
Object.assign(PIELES, {
  Claude: { ...AYUDANTE, piel: ['#4d1a04', '#a8440a', '#f07a12', '#ff9e3d', '#ffd394'], ojo: '#fff0b8', liquido: '#ff8420' },
  Cursor: { ...AYUDANTE, piel: ['#08204f', '#1450a3', '#2f88f0', '#6bb6ff', '#c6e5ff'], ojo: '#fff3c4', liquido: '#3a97ff' },
  Grok: { ...AYUDANTE, piel: ['#29084f', '#5c22a6', '#a052ee', '#c78bff', '#ecd2ff'], ojo: '#fff0b8', liquido: '#a94dff' },
});
const nombre = s => String(s || '').toLowerCase().replace(/[^\p{L}\d ]+/gu, '').replace(/\s+/g, ' ').trim();
export const pielDe = s => { const n = nombre(s); return Object.keys(PIELES).find(k => PIELES[k].bots.includes(n)); };
export const conDuende = l => { PIELES['simulador-matraz'].bots = (l || []).map(nombre); };
// Identidad de un avatar: con piel propia es el mismo bot en todas partes; si no, cada chat es uno
export const quien = c => { const p = c.ia === 'Grok' && pielDe(c.title); return { id: p || c.id, piel: p || c.ia, ia: c.ia, nombre: c.title }; };


/* ---------- escultura: campos de distancia fundidos y convertidos en malla ---------- */
const { min, max, abs, sin, cos, sqrt, exp, PI } = Math, hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z);
const lim = (x, a = 0, b = 1) => min(b, max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const une = (a, b, k) => { const h = lim(.5 + .5 * (b - a) / k); return mez(b, a, h) - k * h * (1 - h); };
const elip = ([cx, cy, cz], [rx, ry, rz]) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = hypot(x / rx, y / ry, z / rz), b = hypot(x / rx / rx, y / ry / ry, z / rz / rz); return b ? a * (a - 1) / b : -min(rx, ry, rz); };
const cono = (a, b, ra, rb) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = lim((x * d[0] + y * d[1] + z * d[2]) / l); return hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - mez(ra, rb, t); }; };
const uni = v => { const l = hypot(...v); return v.map(x => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const girada = (c, u, frente, f) => { u = uni(u); const v = uni(cruz(frente, u)), w = cruz(u, v); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return f(x * u[0] + y * u[1] + z * u[2], x * v[0] + y * v[1] + z * v[2], x * w[0] + y * w[1] + z * w[2]); }; };

// El mismo campo, solo con las piezas que llegan a ese punto
const cerca = (f, x, y, z, r) => f.cerca ? f.cerca(x, y, z, r) : f;
// Redes de superficie: un vértice por celda cortada, ajustado después a la superficie real.
function malla(f, [x0, y0, z0, x1, y1, z1], c) {
  const X = Math.ceil((x1 - x0) / c) + 1, Y = Math.ceil((y1 - y0) / c) + 1, Z = Math.ceil((z1 - z0) / c) + 1, v = new Float32Array(X * Y * Z), at = (i, j, k) => i + X * (j + Y * k), B = 4;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const m = [x0 + (i + 1.5) * c, y0 + (j + 1.5) * c, z0 + (k + 1.5) * c], d = f(...m), lejos = abs(d) > c * 6 + .02, g = lejos ? f : cerca(f, ...m, c * 4);
    for (let n = k; n < min(Z, k + B); n++) for (let o = j; o < min(Y, j + B); o++) for (let l = i; l < min(X, i + B); l++) v[at(l, o, n)] = lejos ? d : g(x0 + l * c, y0 + o * c, z0 + n * c);
  }
  const LADOS = [[1, X, X * Y], [X, X * Y, 1], [X * Y, 1, X]], pos = [], idx = [], id = new Int32Array(X * Y * Z).fill(-1), P = [0, 1, X, X + 1, X * Y, X * Y + 1, X * Y + X, X * Y + X + 1], A = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const o = at(i, j, k), s = v[o] < 0; let n = 0, px = 0, py = 0, pz = 0;
    if (s === v[o + P[1]] < 0 && s === v[o + P[2]] < 0 && s === v[o + P[3]] < 0 && s === v[o + P[4]] < 0 && s === v[o + P[5]] < 0 && s === v[o + P[6]] < 0 && s === v[o + P[7]] < 0) continue;
    for (let e = 0; e < 24; e += 2) { const a = A[e], b = A[e + 1], va = v[o + P[a]], vb = v[o + P[b]]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); n++; px += mez(a & 1, b & 1, t); py += mez(a >> 1 & 1, b >> 1 & 1, t); pz += mez(a >> 2, b >> 2, t); }
    id[o] = pos.length / 3; pos.push(x0 + (i + px / n) * c, y0 + (j + py / n) * c, z0 + (k + pz / n) * c);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = at(i, j, k), s = v[o] < 0; if (id[o] < 0) continue;
    for (const [d, a, b] of LADOS) if (s !== v[o + d] < 0) { const q = [id[o], id[o - a], id[o - a - b], id[o - b]]; if (!s) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  const nor = [], e = c * .5;
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], n; const g = cerca(f, x, y, z, c * 2);
    for (let r = 0; r < 3; r++) { n = uni([g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)]); if (r < 2) { const d = lim(g(x, y, z), -c, c) * .9; x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; } }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nor.push(...n);
  }
  return { pos, nor, idx };
}

/* ---------- goblin: huesos (nombre, padre, posición) y cuerpo; mide 1,3 de los pies a la coronilla ---------- */
const H = {}, HUESOS = [['cadera', '', 0, .36, 0], ['pecho', 'cadera', 0, .5, 0], ['cabeza', 'pecho', 0, .76, .02], ['orejaL', 'cabeza', .29, .99, 0], ['orejaR', 'cabeza', -.29, .99, 0], ['parpL', 'cabeza', .15, 1, .25], ['parpR', 'cabeza', -.15, 1, .25], ['gafas', 'cabeza', 0, .97, .02],
  ['brazoL', 'pecho', .19, .63, 0], ['anteL', 'brazoL', .385, .445, 0], ['brazoR', 'pecho', -.19, .63, 0], ['anteR', 'brazoR', -.385, .445, 0],
  ['musloL', 'cadera', .11, .33, 0], ['tibiaL', 'musloL', .125, .19, .03], ['pieL', 'tibiaL', .13, .06, 0], ['musloR', 'cadera', -.11, .33, 0], ['tibiaR', 'musloR', -.125, .19, .03], ['pieR', 'tibiaR', -.13, .06, 0],
  ['alaL', 'pecho', .08, .68, -.16], ['alaR', 'pecho', -.08, .68, -.16]];
HUESOS.forEach(([n, , ...p], i) => H[n] = { i, p });
const MANO = [.595, .235, .02], esp = ([x, y, z], s) => [x * s, y, z];

const CELDA = .032;
function goblin() {
  const P = [], pon = (h, k, f) => P.push({ h: H[h].i, k, f }), par = (h, k, f) => { for (const [s, l] of [[1, 'L'], [-1, 'R']]) pon(h + l, k, f(s)); };
  pon('cadera', .01, elip([0, .36, 0], [.2, .15, .17])); pon('pecho', .06, elip([0, .47, .035], [.225, .18, .2])); pon('pecho', .07, elip([0, .62, -.02], [.185, .13, .14]));
  pon('cabeza', .05, elip([0, .98, .01], [.36, .285, .31])); pon('cabeza', .08, elip([0, .84, .09], [.25, .13, .2]));
  pon('cabeza', .05, cono([-.17, 1.075, .235], [.17, 1.075, .235], .065, .065));
  for (const s of [1, -1]) { pon('cabeza', .06, elip([.21 * s, .885, .17], [.12, .1, .12])); pon('cabeza', .025, elip([.052 * s, .885, .335], [.05, .04, .055])); }
  pon('cabeza', .04, cono([0, .95, .27], [0, .85, .5], .085, .06)); pon('cabeza', .03, cono([0, .85, .5], [0, .765, .565], .058, .03));
  par('oreja', .05, s => cono([.27 * s, .99, 0], [.42 * s, 1.05, -.03], .09, .06));
  par('oreja', .03, s => {
    const hoja = girada([.57 * s, 1.13, -.06], [.8 * s, .5, -.16], [0, .5, .86], (u, v, w) => { const a = lim((u + .29) / .61), r = .16 * sin(PI * a ** .6) ** .75 * (1 - .3 * a) + .008, q = (hypot(v / r, w / .042) - 1) * .042, e = abs(u) - .3; return e > 0 ? hypot(e, max(q, 0)) : q; });
    const hueco = girada([.545 * s, 1.135, -.01], [.8 * s, .5, -.16], [0, .5, .86], (u, v, w) => (hypot(u / .2, v / .075, w / .034) - 1) * .034), mella = elip([.67 * s, 1.05, -.05], s > 0 ? [.045, .06, .09] : [.001, .001, .001]);
    return (x, y, z) => max(-une(-hoja(x, y, z), hueco(x, y, z), .02), -mella(x, y, z));
  });
  par('brazo', .05, s => cono([.17 * s, .625, 0], [.385 * s, .445, 0], .078, .058)); par('ante', .02, s => cono([.385 * s, .445, 0], [.555 * s, .275, .015], .058, .072));
  par('ante', .03, s => elip(esp([.59, .24, .02], s), [.082, .078, .07]));
  for (const [a, b] of [[[.615, .225, .06], [.645, .16, .1]], [[.645, .225, .025], [.69, .155, .035]], [[.635, .22, -.02], [.675, .155, -.035]], [[.555, .225, .06], [.545, .18, .115]]]) par('ante', .022, s => cono(esp(a, s), esp(b, s), .034, .026));
  par('muslo', .05, s => cono([.105 * s, .33, 0], [.125 * s, .19, .03], .105, .08)); par('tibia', .03, s => cono([.125 * s, .19, .03], [.13 * s, .07, 0], .076, .056));
  par('pie', .03, s => cono([.13 * s, .055, -.02], [.155 * s, .05, .15], .058, .062)); for (const [x, z] of [[.105, .205], [.16, .225], [.21, .195]]) par('pie', .018, s => elip([x * s, .042, z], [.036, .04, .045]));
  const campo = P => (x, y, z) => { let d = 9; for (const q of P) d = une(d, q.f(x, y, z), q.k); return max(d, -boca(x, y, z)); }, f = campo(P);
  f.cerca = (x, y, z, r) => { const D = P.map(q => q.f(x, y, z)), d = min(...D); return campo(P.filter((q, i) => D[i] < d + r * 2 + .1)); };
  // Huesos que mueven cada punto: los de las piezas más cercanas
  const D = new Float64Array(HUESOS.length), pesos = (x, y, z) => { D.fill(9); let d0 = 9; for (const q of P) { const d = q.f(x, y, z); if (d < D[q.h]) D[q.h] = d; if (d < d0) d0 = d; } const l = []; let t = 0; D.forEach((d, h) => { if (d < d0 + .12) l.push([h, exp((d0 - d) / .022)]); }); l.sort((a, b) => b[1] - a[1]).length = min(4, l.length); for (const q of l) t += q[1]; for (const q of l) q[1] /= t; return l; };
  // Chaleco abierto, faldón, cinturón y correa de las gafas: capas sobre el torso y el cráneo
  const torso = (x, y, z) => une(une(P[0].f(x, y, z), P[1].f(x, y, z), .06), P[2].f(x, y, z), .07), craneo = P[3].f, abre = (x, y) => .075 + .22 * suave(.45, .7, y) - abs(x), corta = (a, b) => -une(-a, -b, .02), T1 = [-.34, .16, -.32, .34, .78, .34];
  return {
    piel: medir(f, [-.95, -.03, -.36, .95, 1.42, .66], CELDA, pesos),
    chaleco: medir((x, y, z) => corta(abs(torso(x, y, z) - .014) - .026, max((z > 0 ? abre(x, y) : -1) * .9, y - .7, .395 - y)), T1, CELDA * .85, pesos),
    faldon: medir((x, y, z) => corta(abs(hypot(x, z * 1.12) - mez(.262, .19, lim((y - .2) / .2))) * .92 - .024, max(y - .41, .215 + .022 * sin(Math.atan2(x, z) * 7) - y)), T1, CELDA * .85, pesos),
    cinto: medir((x, y, z) => max(abs(torso(x, y, z) - .026) - .02, abs(y - .4 - .02 * z) - .034), T1, CELDA * .85, [[[H.cadera.i, .5], [H.pecho.i, .5]]]),
    correa: medir((x, y, z) => max(abs(craneo(x, y, z) - .022) - .016, abs(y - .985 - (z - .02) * .1) - .032, z - .27), [-.46, .85, -.4, .46, 1.12, .4], CELDA * .85, [[[H.gafas.i, 1]]]),
  };
}
// Sonrisa ladeada, tallada en la mandíbula
const boca = (x, y, z) => z < .1 ? 9 : hypot(y - .815 - 1.1 * x * x - .06 * x, max(abs(x) - .17, 0), max(.2 - z, 0, z - .37)) - .019 * (1 - lim(abs(x) / .3));

/* ---------- pintura: rampa por oclusión, aristas y altura, como una miniatura ---------- */
const col = c => new T.Color(c), rampas = new Map();
const rampa = (r, t) => { let l = rampas.get(r); if (!l) rampas.set(r, l = r.map(col)); const x = lim(t) * (l.length - 1), i = min(l.length - 2, Math.floor(x)); return l[i].clone().lerp(l[i + 1], x - i); };
// Lo caro se hace una vez por cuerpo: malla, luz (rincones oscuros, aristas claras) y huesos de cada vértice
function medir(f, caja, c, pesos) {
  const m = malla(f, caja, c), { pos, nor } = m; m.luz = []; m.pesos = Array.isArray(pesos) ? pesos : [];
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], n = [nor[i], nor[i + 1], nor[i + 2]], g = cerca(f, x, y, z, .16), u = uni(cruz(n, abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cruz(n, u); let ao = 0, cv = 0;
    for (const h of [.03, .07, .14]) ao += lim(g(x + n[0] * h, y + n[1] * h, z + n[2] * h) / h) / 3;
    for (const s of [.03, -.03]) for (const q of [u, w]) cv += g(x + q[0] * s, y + q[1] * s, z + q[2] * s) / .12;
    m.luz.push(.5 + .2 * n[1] + .6 * (ao - .86) + lim(cv, -.5, .5) * .8); if (m.pesos !== pesos) m.pesos.push(pesos(x, y, z));
  }
  return m;
}
class Taller {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; this.si = []; this.sw = []; this.idx = []; }
  // color(x,y,z,n,luz) → T.Color; fx: [rugosidad, luz propia]
  añade({ pos, nor, idx, luz, pesos }, color, fx = [.72, 0]) {
    const b = this.pos.length / 3; for (const i of idx) this.idx.push(b + i);
    for (let i = 0; i < pos.length; i += 3) {
      const p = [pos[i], pos[i + 1], pos[i + 2]], n = [nor[i], nor[i + 1], nor[i + 2]], c = color(...p, n, luz?.[i / 3] ?? .5 + .2 * n[1]), w = pesos[i / 3] || pesos[0];
      this.pos.push(...p); this.nor.push(...n); this.col.push(c.r, c.g, c.b); this.fx.push(...fx);
      for (let k = 0; k < 4; k++) { this.si.push(w[k]?.[0] ?? 0); this.sw.push(w[k]?.[1] ?? 0); }
    }
  }
  // Geometría de three.js ya colocada, pegada a un hueso
  pieza(g, hueso, color, fx, m) { if (m) g.applyMatrix4(m); const h = hueso ? H[hueso].i : 0, c = typeof color === 'function' ? color : () => col(color); this.añade({ pos: [...g.attributes.position.array], nor: [...g.attributes.normal.array], idx: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()], pesos: [[[h, 1]]] }, c, fx); g.dispose(); }
  geometria(huesos) {
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setIndex(this.idx);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('fx', f(this.fx, 2));
    if (huesos) { g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); }
    return g;
  }
}
const MANCHAS = [[.12, 1.26, -.06, .1], [-.02, 1.24, -.17, .07], [-.2, 1.21, -.02, .06], [.26, 1.13, -.16, .07], [-.12, 1.27, .1, .035], [.2, 1.22, .1, .03], [-.3, 1.1, -.12, .05], [-.35, .62, .02, .05], [.42, .4, -.03, .05]];
const mira = (p, d, s = [1, 1, 1], giro = 0) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...d).normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), giro)), new T.Vector3(...s));
const EJE = s => [.3 * s, .42, 1], OJO = .108;

const CUERPOS = { goblin }, cuerpos = {};
export function figura(id) {
  const K = PIELES[id], G = cuerpos[K.cuerpo] ??= CUERPOS[K.cuerpo](), t = new Taller(), calido = col('#d98a3c'), noche = col('#1b1408');
  t.añade(G.piel, (x, y, z, n, luz) => {
    const barriga = suave(.17, .06, abs(x)) * suave(.05, .15, z) * suave(.3, .4, y) * suave(.7, .58, y), oreja = suave(.36, .5, abs(x)) * (y > .95), hueco = oreja * suave(.2, .7, n[2]), punta = suave(.46, .57, z), nudillo = suave(.6, .67, abs(x)) * (y < .36);
    const k = rampa(K.piel, luz + .1 * barriga + .1 * suave(.95, 1.25, y) - .16 * hueco - .08 * (y < .3));
    k.lerp(calido, .3 * punta + .22 * hueco + .12 * nudillo + .1 * suave(.1, 0, abs(abs(x) - .22)) * suave(.08, 0, abs(y - .89)) * (z > .1));
    let mancha = 0; for (const [a, b, d, q] of MANCHAS) mancha = max(mancha, suave(q, q * .55, hypot(x - a, y - b, z - d) + .012 * sin(x * 47 + z * 31))); k.lerp(rampa(K.piel, luz - .3), mancha * .55);
    return boca(x, y, z) < .012 ? k.lerp(noche, .9) : k;
  }, [.62, 0]);
  const tela = (x, y, z, n, luz) => rampa(K.tela, luz + .06), piel0 = col(K.cuero), cuero = (x, y, z, n, luz) => piel0.clone().multiplyScalar(.55 + luz * 1.1);
  t.añade(G.chaleco, tela, [.85, 0]); t.añade(G.faldon, tela, [.85, 0]); t.añade(G.cinto, cuero, [.5, 0]);
  t.pieza(new T.TorusGeometry(.04, .012, 6, 4), 'cadera', K.metal, [.3, 0], mira([0, .405, .262], [0, 0, 1], [1.1, 1, 1], PI / 4));
  // Cabeza: ojos, párpados y colmillos
  for (const [s, l] of [[1, 'L'], [-1, 'R']]) {
    const o = [.15 * s, 1, .25], e = uni(EJE(s)), en = k => o.map((v, i) => v + e[i] * k);
    t.pieza(new T.SphereGeometry(OJO, 18, 12), 'cabeza', (x, y, z) => col(K.ojo).lerp(calido, .55 * suave(.75, .3, ((x - o[0]) * e[0] + (y - o[1]) * e[1] + (z - o[2]) * e[2]) / OJO)), [.18, .35], new T.Matrix4().makeTranslation(...o));
    t.pieza(new T.SphereGeometry(.05, 16, 12), 'cabeza', '#120c10', [.15, 0], mira(en(.082).map((v, i) => v - [.02 * s, 0, 0][i]), e, [.62, 1.12, .75])); t.pieza(new T.SphereGeometry(.018, 8, 6), 'cabeza', '#ffffff', [.2, 1], mira(uni([e[0] - .36, e[1] + .3, e[2]]).map((v, i) => o[i] + v * .094), e));
    t.pieza(new T.SphereGeometry(OJO * 1.09, 18, 9, 0, 2 * PI, 0, PI * .52), 'parp' + l, (x, y, z, n) => rampa(K.piel, y < o[1] ? .05 : .62 + .2 * n[1]), [.6, 0], new T.Matrix4().makeTranslation(...o));
    t.pieza(new T.ConeGeometry(.026, .1, 7), 'cabeza', '#f3e9cf', [.35, 0], new T.Matrix4().makeRotationZ(-.18 * s).setPosition(.105 * s, .865, .3));
  }
  if (K.pelo) for (const [x, z, a, b, l] of [[0, .02, .1, -.1, .2], [.045, -.03, .5, -.35, .16], [-.045, -.02, -.45, -.3, .17], [.01, -.07, .05, -.8, .15]]) t.pieza(new T.ConeGeometry(.022, l, 6).translate(0, l / 2, 0), 'cabeza', (px, y) => col(K.pelo).lerp(calido, suave(1.33, 1.46, y) * .5), [.8, 0], mira([x, 1.25, z], [a, 1, b]).multiply(new T.Matrix4().makeRotationX(PI / 2)));
  if (K.gafas) {
    t.añade(G.correa, cuero, [.55, 0]);
    for (const s of [1, -1]) { const e = uni(EJE(s)), en = k => [.15 * s + e[0] * k, 1 + e[1] * k, .25 + e[2] * k];
      t.pieza(new T.CylinderGeometry(.125, .138, .1, 22, 1, true).rotateX(PI / 2), 'gafas', col(K.cuero).multiplyScalar(.7).getStyle(), [.6, 0], mira(en(.06), e));
      t.pieza(new T.TorusGeometry(.126, .026, 8, 24), 'gafas', K.metal, [.28, 0], mira(en(.115), e)); t.pieza(new T.SphereGeometry(.118, 20, 6, 0, 2 * PI, 0, PI / 2).rotateX(PI / 2), 'gafas', (x, y) => col(K.liquido).lerp(col('#ffffff'), suave(1, 1.1, y + x * .3)).multiplyScalar(.95), [.1, .75], mira(en(.105), e, [1, 1, .35])); }
    t.pieza(new T.CylinderGeometry(.02, .02, .09, 8).rotateZ(PI / 2), 'gafas', K.metal, [.28, 0], new T.Matrix4().makeTranslation(0, 1.05, .385));
  }
  return t.geometria(true);
}

/* ---------- material: color por vértice, brillo propio y un filo de luz crema ---------- */
function material(extra) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, ...extra }), u = m.userData = { brillo: { value: 1 }, tono: { value: 1 }, ritmo: { value: -1 }, forja: { value: 0 }, pie: { value: new T.Vector2(0, 1) }, aura: { value: new T.Color() }, puente: { value: 0 }, ...DUO };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx;varying vec2 vFx;varying float vAlto;uniform vec2 pie;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=fx;').replace('#include <project_vertex>', '#include <project_vertex>\nvAlto=((modelMatrix*vec4(transformed,1.)).y-pie.x)*pie.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx;varying float vAlto;uniform float brillo,tono,ritmo,forja,puente;uniform vec3 aura,duoA,duoB;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFx.x;')
      .replace('#include <emissivemap_fragment>', `float luz=vFx.y;if(luz>=2.){float n=floor(luz)-2.,ola=ritmo<0.?.15:.5+.5*sin(ritmo*(4.+mod(n*3.7,6.))+n*2.3)*(.65+.35*sin(ritmo*2.3+n));luz=smoothstep(-.06,.06,ola-fract(luz));diffuseColor.rgb*=.16+.84*luz;}
        totalEmissiveRadiance+=diffuseColor.rgb*luz*brillo;diffuseColor.rgb*=1.-.75*luz*brillo;`)
      .replace('#include <opaque_fragment>', 'float filo=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=vec3(1.,.93,.8)*filo*' + (extra?.transparent ? '.9;diffuseColor.a=mix(diffuseColor.a,1.,filo)' : '.22') + `;outgoingLight*=tono;${FILO}
        if(forja>0.){float corte=forja*2.7-.3,luz=smoothstep(.05,-.05,vAlto-corte),raya=.5+.5*sin(vAlto*46.-corte*30.),canto=pow(1.-saturate(dot(normal,normalize(vViewPosition))),1.5);
          outgoingLight=mix(outgoingLight,aura*(.72+.22*raya)+canto*.6,luz)+(aura*.6+.5)*exp(-abs(vAlto-corte)*13.);${extra?.transparent ? 'diffuseColor.a=max(diffuseColor.a,luz);' : ''}}
        #include <opaque_fragment>`); };
  return m;
}
const nada = () => {};
export { medir, Taller, material, rampa, une, elip, cono, lim, H, HUESOS, PIELES, col, suave, mez, hypot, uni };

/* ---------- el taller: los cuerpos se hacen en unos pocos workers y se piden de uno en uno ---------- */
const hechos = {}, encargos = [], obreros = [], CUANTOS = min(4, max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) >> 1)), avisos = { llega: nada, estalla: nada }; let fuentes, cargan, cierre;
// Un worker no conoce el import map: recibe los módulos con sus direcciones ya puestas, y three, comprobado con su hash
async function traeFuentes() {
  const mapa = JSON.parse(document.querySelector('script[type=importmap]').textContent), three = mapa.imports.three, url = {};
  const trae = async (n, dir, o) => { const t = await (await fetch(dir, o)).text(); url[n] = URL.createObjectURL(new Blob([n === 'three' ? t : t.replace(/^(import .* from) '(.+)';/gm, (x, i, de) => `${i} '${url[de]}';`)], { type: 'text/javascript' })); };
  await trae('three', three, { integrity: mapa.integrity?.[three] ?? '' }); for (const n of ['paseo', 'movimiento', 'fundido', 'elenco-neon', 'elenco-clasicos', 'elenco', 'puente', 'avatares-caja', 'avatares', 'escultor', 'cuerpos1', 'cuerpos2', 'neon', 'neon1', 'neon2', 'clasicos', 'clasicos1', 'clasicos2', 'taller']) await trae(`./${n}.js`, `/${n}.js`);
  return url;
}
function contrata() {
  const w = new Worker(fuentes['./taller.js'], { type: 'module' }), o = { w, sabe: new Set() }; obreros.push(o); w.onerror = e => console.error('El taller de avatares ha fallado:', e.message);
  w.onmessage = ({ data: { partes } }) => {
    o.hace.r(partes.map(p => { if (!p) return; const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(p.index, 1)); for (const [n, a, k] of p.attrs) g.setAttribute(n, new T.BufferAttribute(a, k)); return g; }));
    o.hace = null; manda(); if (!obreros.some(o => o.hace)) cierre = setTimeout(() => { for (const o of obreros.splice(0)) o.w.terminate(); }, 2e4);
  };
}
// Al que está parado, un cuerpo que ya esculpió (solo es repintar) o el primero que nadie sepa hacer
function manda() {
  while (encargos.length && obreros.length < CUANTOS && obreros.every(o => o.hace)) { contrata(); const o = obreros.at(-1); if (!da(o)) break; }
  for (const o of obreros) if (!o.hace) da(o);
}
function da(o) {
  let i = encargos.findIndex(e => o.sabe.has(e.cuerpo)); if (i < 0) i = encargos.findIndex(e => !obreros.some(o => o.sabe.has(e.cuerpo))); if (i < 0) return false;
  const [e] = encargos.splice(i, 1), { clave, cuerpo, piel } = e; o.hace = e; o.sabe.add(cuerpo); o.w.postMessage({ clave, cuerpo, piel }); return true;
}
const pide = (clave, cuerpo, piel) => hechos[clave] ??= new Promise(async r => { clearTimeout(cierre); encargos.push({ clave, cuerpo, piel, r }); fuentes = await (cargan ??= traeFuentes()); manda(); });

/* ---------- accesorios: cada uno da su objeto y cómo se mueve ---------- */
const lat = (pts, n = 24) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
const ACC = {
  // Matraz: el origen es el cuello, por donde lo coge
  matraz(K) {
    const g = new T.Group(), fijo = new Taller(), arco = (r, a, b, n, y) => Array.from({ length: n + 1 }, (_, i) => { const q = mez(a, b, i / n); return [r * sin(q), y - r * cos(q)]; });
    fijo.pieza(lat([...arco(.175, 0, 1.95, 12, -.235), [0, -.17]]), '', (x, y) => col(K.liquido).lerp(col('#ffffff'), suave(-.3, -.17, y) * .42), [.3, 1]);
    fijo.pieza(new T.TorusGeometry(.068, .02, 8, 20).rotateX(PI / 2), '', '#e9eef6', [.2, .2], new T.Matrix4().makeTranslation(0, .1, 0));
    fijo.pieza(new T.SphereGeometry(.03, 8, 6), '', '#ffffff', [.2, 1], mira([-.1, -.15, .13], [-.5, .5, .7], [.8, 1.9, .5], .5));
    const mat = material(), vm = material({ transparent: true, opacity: .22, depthWrite: false }), vt = new Taller();
    vt.pieza(lat([...arco(.2, 0, 2.72, 16, -.235), [.06, -.02], [.058, .1]]), '', '#dff3f7', [.08, 0]);
    const tapon = new Taller(); tapon.pieza(new T.CylinderGeometry(.062, .048, .1, 12), '', K.cuero, [.8, 0], new T.Matrix4().makeTranslation(0, .13, 0));
    const f = new T.Mesh(fijo.geometria(), mat), v = new T.Mesh(vt.geometria(), vm), c = new T.Mesh(tapon.geometria(), mat); v.renderOrder = 2;
    const N = 7, pompas = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: K.liquido, emissive: K.liquido, emissiveIntensity: .45, roughness: .15 }), N), M = new T.Matrix4(); pompas.frustumCulled = false; pompas.renderOrder = 3;
    g.add(f, v, c, pompas); f.castShadow = true;
    return { g, mats: [mat, vm], suelo: .435, tick(e, t, fuerza) {
      c.visible = e !== 'trabaja'; pompas.visible = fuerza > .02; mat.userData.brillo.value = { trabaja: .82 + .18 * sin(t * 5) * fuerza, aparcado: .12, hecho: .4 }[e] ?? .62;
      if (pompas.visible) { for (let i = 0; i < N; i++) { const q = (t * .55 + i / N) % 1, r = fuerza * (.028 + .03 * ((i * 7) % 5) / 5) * suave(0, .12, q) * suave(1, .86, q); pompas.setMatrixAt(i, M.makeScale(r, r, r).setPosition(.09 * sin(i * 2.4 + q * 7) * q + .02 * sin(i), .1 + q * .62, .07 * cos(i * 1.7 + q * 5) * q)); } pompas.instanceMatrix.needsUpdate = true; }
    } };
  },
};

/* ---------- carteles: la pregunta, el sueño y la falta de conexión ---------- */
// Lo que lleva uno del elenco: comparte geometría con los que llevan su cuerpo, y material con su dueño
const deElenco = (geos, mat, veces) => { const g = new T.Group(); geos.forEach((geo, i) => { for (let n = geo ? veces?.[i] ?? 1 : 0; n--;) { const m = new T.Mesh(geo, mat); m.castShadow = !i; g.add(m); } }); return { g, mats: [], comun: true, tick: nada }; };
const letreros = {};
function letrero(k) {
  return letreros[k] ??= (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.textAlign = 'center'; g.lineJoin = 'round';
    if (k === '?') { g.fillStyle = '#24122b'; g.strokeStyle = '#fbf1ec'; g.lineWidth = 9; g.beginPath(); g.roundRect(18, 8, 92, 88, 30); g.stroke(); g.fill(); g.beginPath(); g.moveTo(34, 86); g.lineTo(26, 120); g.lineTo(62, 94); g.stroke(); g.fill(); g.fillRect(34, 72, 34, 22); g.fillStyle = '#fbf1ec'; g.font = '800 78px system-ui,sans-serif'; g.fillText('?', 64, 80); }
    else if (k === 'sin') {
      const onda = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (const r of [26, 50, 74]) { g.beginPath(); g.arc(64, 100, r, PI * 1.25, PI * 1.75); g.stroke(); } g.beginPath(); g.moveTo(64, 100); g.lineTo(64, 100); g.stroke(); }, tacha = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(22, 20); g.lineTo(106, 112); g.stroke(); };
      onda('#24122b', 26); onda('#fbf1ec', 12); tacha('#24122b', 30); tacha('#ff5c9d', 14);
    } else { g.strokeStyle = '#24122b'; g.fillStyle = '#e9dcf0'; for (const [x, y, s] of [[30, 118, 58], [84, 66, 92]]) { g.font = `800 ${s}px system-ui,sans-serif`; g.lineWidth = s / 3.5; g.strokeText('z', x, y); g.fillText('z', x, y); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
}

/* ---------- el cambio de avatar: la luz que lo tapa mientras se hace el cuerpo nuevo ---------- */
let runas;
function circulo(color) {
  runas ??= (() => {
    const pinta = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
    const suelo = pinta(512, 512, g => {
      g.translate(256, 256); g.strokeStyle = g.fillStyle = '#fff'; const aro = (r, l) => { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }; const q = g.createRadialGradient(0, 0, 20, 0, 0, 236); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 236, 0, 7); g.fill(); g.fillStyle = '#fff'; aro(238, 12); aro(176, 6);
      for (let i = 0; i < 48; i++) { g.save(); g.rotate(i * PI / 24); g.fillRect(-2, -(i % 4 ? 226 : 236), 4, i % 4 ? 14 : 34); g.restore(); }
      for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * PI / 6 + .13); g.translate(0, -193); g.lineWidth = 5; g.beginPath(); g.moveTo(-8, 9); g.lineTo(i % 3 - 1, -10); g.lineTo(9, i % 2 ? 9 : 0); if (i % 4) { g.moveTo(-9, -4); g.lineTo(9, i % 5 - 2); } g.stroke(); g.restore(); }
      g.lineWidth = 6; for (const a of [0, PI / 4]) { g.save(); g.rotate(a); g.strokeRect(-124, -124, 248, 248); g.restore(); }
    });
    const haz = pinta(4, 128, g => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.8)'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); });
    return { suelo, haz, gSuelo: new T.PlaneGeometry(1.7, 1.7).rotateX(-PI / 2), gHaz: new T.CylinderGeometry(.8, .72, 1.9, 40, 1, true).translate(0, .95, 0) };
  })();
  const g = new T.Group(), m = map => new T.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, side: T.DoubleSide }); g.add(new T.Mesh(runas.gSuelo, m(runas.suelo)), new T.Mesh(runas.gHaz, m(runas.haz))); g.traverse(o => o.raycast = nada); return g;
}

/* ---------- gestos: cada estado dice dónde van manos, pies y cabeza ---------- */
// mL/mR: manos respecto al pecho; largo estira el brazo libre. pL/pR: pies respecto al suelo. y: altura de la cadera. gafas 1 = puestas. parp 1 = cerrado. coge 1 = accesorio en la mano.
const BASE = { x: 0, y: 0, z: 0, giro: 0, cad: [0, 0, 0], pecho: [0, 0, 0], cab: [-.42, 0, 0], ore: [0, 0], mL: [.44, -.12, .16], mR: [-.42, -.16, .1], pL: [.14, .06, .02], pR: [-.14, .06, .02], punta: 0, gafas: 0, parp: .12, coge: 1, acc: [.5, 0, 0], incl: [0, 0], pompas: 0, largo: 0, obj: [0, 0, 0], tira: [0, 0, 0], ala: [0, 0], cola: [0, 0] };
const CICLO = 6.4;
const GESTOS = {
  // Agita con todo el cuerpo, mira el matraz al trasluz, brinca con el hallazgo y se inclina a apuntarlo
  trabaja: t => {
    const c = t % CICLO, en = (a, b) => suave(a, a + .3, c) * suave(b, b - .3, c), agita = en(0, 2.5), alza = en(2.4, 3.9), brinca = en(3.8, 4.9), apunta = en(4.8, CICLO), a = t * 10, s = sin(a), v = sin(a / 2), b = abs(sin((c - 3.9) * PI * 2)) * brinca, e = sin(t * 7);
    return { giro: .1 + .3 * v * agita - .45 * apunta, x: .07 * v * agita - .05 * apunta, y: -.05 + .08 * abs(v) * agita + .08 * alza + .3 * b - .07 * apunta, cad: [0, .1 * v * agita, .12 * v * agita],
      pecho: [.12 - .3 * alza - .2 * brinca + .3 * apunta, .16, -.05 + .2 * v * agita], cab: [-.5 - .15 * alza, .2 - .1 * alza + .25 * e * apunta, .14 * v * agita], ore: [.1 + .5 * alza + .5 * b + .2 * s * agita, .1 + .5 * alza + .5 * b - .2 * s * agita],
      mL: [.36 - .06 * agita + .06 * brinca, .06 + (.24 + .26 * s) * agita + .62 * alza + .6 * brinca, .38 - .12 * alza - .2 * brinca], mR: [-.2 + .04 * agita - .24 * alza - .22 * brinca - (.12 + .2 * e) * apunta, .06 + (.2 + .26 * s) * agita - .2 * alza + .6 * brinca + .06 * cos(t * 14) * apunta, .37 - .3 * alza - .2 * brinca + .1 * apunta],
      pL: [.2, .06 + .3 * b, .05], pR: [-.2, .06 + .3 * b, -.03 - .1 * apunta], punta: .5 * alza + .5 * b, gafas: 1, incl: [.45 * s * agita, .3 * cos(a) * agita], pompas: mez(.55, 1, max(alza, brinca)) };
  },
  pregunta: t => { const s = sin(t * 9), b = abs(sin(t * 4.5)); return { giro: -.08, y: .09 * b, cad: [0, 0, -.05 * s], pecho: [-.04, -.06, .12 + .05 * s], cab: [-.42, -.1, .12 * s], ore: [.34, -.62], mL: [.4, -.12, .16], largo: .4, mR: [-.52 - .2 * s, .7, .12], punta: .45 * b, pL: [.13, .06 + .09 * b, .02], pR: [-.13, .06 + .09 * b, .02], parp: -.1 }; },
  aparcado: (t, a) => ({ y: -.23 + .05 * a * sin(t * 2), z: .1, pecho: [.3 + .02 * sin(t * 1.3) - .3 * a, 0, -.1 + .2 * a * sin(t * 2)], cad: [-.1, 0, 0], cab: [.02 + .03 * sin(t * 1.3), -.12, -.3], ore: [-.7 + .8 * a, -.95 + .8 * a * abs(sin(t * 5))], mL: [.18, -.2, .3], mR: [-.18, -.2, .29], pL: [.13, -.18, .37], pR: [-.13, -.17, .36], parp: 1, coge: 0, acc: [.44, 0, -.02] }),
  hecho: t => ({ y: -.23, z: .1, pecho: [-.22, 0, 0], cad: [-.12, 0, 0], cab: [-.26, -.14, -.12], ore: [.16, .16], mL: [.34, -.27, -.2], mR: [-.36, -.27, -.2], pL: [.15, -.1 + .05 * sin(t * 3), .42], pR: [-.13, -.17, .37], parp: .62, coge: 0, acc: [.47, 0, .02] }),
  // En la poule. a (0 a 1) es el gesto de quien tiene el turno; con 0 la pose no se mueve
  orilla: (t, a) => ({ y: -.23, z: -.04, giro: .3 * a * sin(t * 1.6), cad: [-.12, 0, 0], pecho: [-.2 + .12 * a, 0, .16 * a * sin(t * 3.2)], cab: [-.28, -.14 + .5 * a * sin(t * 1.6), -.12 + .12 * a], ore: [.12 + .3 * a, .06 + .4 * a], mL: [.34, -.27, -.2], mR: [mez(-.36, -.46 - .16 * sin(t * 8), a), mez(-.27, .6, a), mez(-.2, .1, a)], pL: [.15, -.1 + .17 * a * sin(t * 8), .27 + .06 * a], pR: [-.14, -.1 - .17 * a * sin(t * 8), .27 + .06 * a], parp: .5 - .5 * a, coge: 0, acc: [.5, 0, -.08] }),
  remojo: (t, a) => ({ y: a * (.1 + .1 * sin(t * 3)), giro: .5 * a * sin(t * 1.5), pecho: [-.14, 0, .14 * a * sin(t * 3)], cab: [-.5, .12, .16 - .3 * a], ore: [-.3 + .7 * a, -.4 + .8 * a], mL: [.5, .02 + a * (.26 + .3 * sin(t * 6)), .14], mR: [-.5, .02 + a * (.26 - .3 * sin(t * 6)), .14], parp: 1 - .9 * a, coge: 0, acc: [.74, .3, .16] }),
  flota: (t, a) => ({ x: .22 * a * sin(t * 1.5), y: .2 + .05 * a * sin(t * 4), z: .22, giro: .55 * a * sin(t * 1.5), cad: [-1.38, 0, 0], cab: [.34, 0, .1 - .2 * a], ore: [.1, .1], mL: [.52, .1 + .32 * a * sin(t * 5), .02 + .2 * a * cos(t * 5)], mR: [-.52, .1 + .32 * a * sin(t * 5), .02 - .2 * a * cos(t * 5)], pL: [.2, .56 + .14 * a * sin(t * 10), .5], pR: [-.2, .56 - .14 * a * sin(t * 10), .5], punta: -.9, parp: .9 - .7 * a, coge: 0, acc: [.78, .3, .3] }),
  acodado: (t, a) => ({ y: .14 * a, giro: .3 * a * sin(t * 2), pecho: [.16, 0, .12 * a * sin(t * 4)], cab: [-.36, .16 - .7 * a * sin(t * 2), .2], ore: [-.25 + .4 * a, .1 + .4 * a], mL: [.2, .14, .34], mR: [mez(-.24, -.42 - .16 * sin(t * 8), a), mez(.14, .56, a), mez(.33, .16, a)], parp: .6 - .6 * a, coge: 0, acc: [.68, .72, .6] }),
  // En la lava, con el agua al cuello: pide ayuda con un brazo y salva el matraz con el otro
  lava: t => { const s = sin(t * 5.2), v = sin(t * 1.9), b = abs(sin(t * 2.6)); return { giro: .28 * v, x: .06 * v, y: .02 + .08 * b, pecho: [-.06, 0, .13 * s], cad: [0, 0, .05 * v], cab: [-.5 - .08 * b, .2 * v, .1 * s], ore: [-.3 + .5 * b, -.3 + .5 * b], mL: [.4, .62 + .05 * s, .16], mR: [-.46 - .16 * s, .66, .12], largo: .3, parp: -.1, incl: [.12 * s, 0], pompas: .25 }; },
  // f: fase del paso, un giro por zancada. prisa: 1 si va a trabajar, 0 si vuelve de paseo
  camina: (f, prisa) => { const s = sin(f), c = cos(f); return { y: -.03 + .07 * abs(s), cad: [0, .12 * c, .07 * s], pecho: [.06 + .16 * prisa, -.16 * c, -.07 * s], cab: [-.36, .1 * c, .08 * s], ore: [.1 + .3 * abs(s), .1 + .3 * abs(s)],
    mL: [.46 - .1 * prisa, -.08 + .3 * prisa, .12 + .22 * prisa - .24 * c * (1 - prisa)], mR: [-.42, -.1 + .1 * prisa, .1 + .28 * c], pL: [.12, .06 + .17 * max(0, -s), .3 * c], pR: [-.12, .06 + .17 * max(0, s), -.3 * c], punta: .2 * abs(s), gafas: prisa, parp: .05, pompas: .3 * prisa }; },
  // Se despide de quien lo releva
  saluda: t => { const s = sin(t * 9); return { giro: .12, pecho: [-.06, -.05, .07 * s], cab: [-.36, -.08, .1 * s], ore: [.34, .3 + .1 * s], mL: [.36, -.12, .2], mR: [-.5 - .17 * s, .74, .12], largo: .3, parp: -.05 }; },
  // De paso: al terminar, y mientras la caja vuela o la arrastran
  celebra: t => { const b = abs(sin(t * 7)); return { y: .2 * b, cab: [-.45, 0, .1 * sin(t * 7)], ore: [.4, .4], mL: [.42, .64, .15], mR: [-.42, .64, .15], pL: [.15, .06 + .2 * b, .02], pR: [-.15, .06 + .2 * b, .02], punta: .5 * b, parp: 0, pompas: 1 }; },
  vuela: t => ({ y: .1, pecho: [.1, 0, .1 * sin(t * 13)], cab: [-.35, 0, -.1 * sin(t * 13)], ore: [.75, .75], mL: [.44, .6, .1 + .1 * sin(t * 15)], mR: [-.44, .6, .1 - .1 * sin(t * 15)], pL: [.18, .17, .1 * sin(t * 15)], pR: [-.18, .17, -.1 * sin(t * 15)], punta: .6, parp: -.1 }),
};
const V = (...a) => new T.Vector3(...a), _d = V(), _p = V(), _e = V(), _f = V(), _a = V(), _q = new T.Quaternion(), _m = new T.Matrix4(), resta = (a, b) => V(...a).sub(V(...b));
// Dos huesos hacia un punto; "polo" es hacia dónde dobla el codo o la rodilla
function alcanza(m, hombro, codo, destino, polo, estira = 1) {
  const { ra, rb } = m, la = m.la * estira, lb = m.lb * estira; m.A.scale.setScalar(estira); _d.copy(destino).sub(hombro); const L = lim(_d.length(), abs(la - lb) + .02, la + lb - .002); _d.normalize(); const a = (la * la - lb * lb + L * L) / (2 * L);
  _p.copy(polo).addScaledVector(_d, -polo.dot(_d)).normalize(); _e.copy(_d).multiplyScalar(a).addScaledVector(_p, sqrt(max(0, la * la - a * a))); _f.copy(_d).multiplyScalar(L).sub(_e).normalize();
  m.A.quaternion.setFromUnitVectors(ra, _e.normalize()); codo.quaternion.copy(m.A.quaternion).invert().multiply(_q.setFromUnitVectors(rb, _f));
}

/* ---------- un bot en su sitio, o de camino a él ---------- */
const ARRIBA = V(0, 1, 0), ESC = .86, ZANCADA = 1.03, VACIA = new T.BufferGeometry(), vivos = new Set(), sombras = new Set(), idos = [], FUNDE = 220, llano = (a, b) => hypot(b.x - a.x, b.z - a.z);
let inversas, fase = 0, salida = 0;
class Avatar {
  constructor(bot) {
    this.bot = bot; this.id = bot.id; this.raiz = new T.Group(); this.raiz.scale.setScalar(ESC); this.g = new T.Group(); this.raiz.add(this.g);
    this.h = {}; const l = HUESOS.map(([n, padre, ...p]) => { const b = this.h[n] = new T.Bone(), q = padre ? H[padre].p : [0, 0, 0]; b.position.set(...p.map((v, i) => v - q[i])); if (padre) this.h[padre].add(b); return b; });
    this.mat = material(); const m = this.piel = new T.SkinnedMesh(VACIA, this.mat); m.add(this.h.cadera); m.updateMatrixWorld(true); m.bind(new T.Skeleton(l, inversas), new T.Matrix4()); inversas ??= m.skeleton.boneInverses; m.castShadow = m.receiveShadow = true; m.visible = false;
    m.boundingSphere = new T.Sphere(V(0, .8, .05), 1.5); this.g.add(m);
    // Para el puntero basta una bola: recorrer la malla con huesos sale caro
    const bola = new T.Sphere(), hit = V(); m.raycast = (r, out) => { bola.set(hit.set(0, .75, .05).applyMatrix4(m.matrixWorld), .42 * this.raiz.scale.x); if (r.ray.intersectSphere(bola, hit)) out.push({ distance: r.ray.origin.distanceTo(hit), point: hit.clone(), object: m }); };
    this.aviso = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); this.aviso.raycast = nada; this.aviso.visible = false; this.aviso.renderOrder = 5; this.g.add(this.aviso);
    const tramo = (a, b, r) => { const p = H[a].p, q = H[b].p, u = resta(q, p), v = resta(r, q); return { A: this.h[a], B: this.h[b], S: V(...p), la: u.length(), lb: v.length(), ra: u.normalize(), rb: v.normalize() }; };
    this.br = [tramo('brazoL', 'anteL', MANO), tramo('brazoR', 'anteR', esp(MANO, -1))]; this.pi = [tramo('musloL', 'tibiaL', H.pieL.p), tramo('musloR', 'tibiaR', H.pieR.p)];
    this.c = structuredClone(BASE); this.muelle = [0, 0]; this.ore = [0, 0]; this.vy = 0; this.desde = -1e9; fase = (fase + .382) % 1; this.t0 = fase * CICLO; this.forja = this.vuelta = 0; this.miraHasta = 0; this.miraQuieto = false; this.nuevo = true; this.vivo = 0; this.mudo = mov.seco; vivos.add(this);
  }
  // Se pone el cuerpo que le toca. Mientras se hace sigue con el que tenía; si es el primero, aún no se le ve
  // Con "turno" (0 a 1, su puesto en la ola) el cambio se ve: se vuelve luz, y se queda así hasta que llegue
  async viste(turno) {
    const { piel, ia } = this.bot, cuerpo = this.toca = lleva(rolDe(this), piel), suya = cuerpo === 'goblin', clave = suya ? piel : cuerpo + '-' + ia;
    if (clave === this.clave) return; this.clave = clave; if (turno !== undefined && this.acc) { const t = performance.now() + turno * 700; this.hechizo = { t, pronto: t + 650 }; }
    const partes = await pide(clave, cuerpo, suya ? piel : ia); if (this.clave !== clave || !vivos.has(this)) return;
    if (this.hechizo) this.hechizo.trae = () => this.pon(cuerpo, partes); else this.pon(cuerpo, partes);
  }
  pon(cuerpo, [g, ...objeto]) {
    const { piel } = this.bot; this.sueltaAcc(); HUESOS.forEach(([n, padre, ...p]) => { const q = H[padre]?.p ?? [0, 0, 0]; this.h[n].position.set(...p.map((v, i) => v - q[i])); this.h[n].scale.setScalar(1); }); this.E = ELENCO[cuerpo]; this.piel.geometry = g; this.piel.boundingBox = null; this.piel.visible = true; this.acc = this.E.pose ? deElenco(objeto, this.mat, this.E.veces) : ACC[PIELES[piel].accesorio](PIELES[piel]); this.g.add(this.acc.g); this.acc.g.traverse(o => o.raycast = nada);
    if (!this.hechizo) this.llego = performance.now(); this.recien = true; avisos.llega();
  }
  // La luz sube de los pies a la cabeza, gira hasta que llega el cuerpo nuevo y baja dejándolo a la vista
  muda(now, dt, calma) {
    let H = this.hechizo; if (calma) { this.hechizo = null; H?.trae?.(); this.forja = this.vuelta = 0; H = null; }
    const va = H && now >= H.t; if (va || this.forja) this.forja = lim(this.forja + (va ? dt / .32 : -dt / .75));
    if (va && !mov.suave) this.vuelta += dt * 15 * this.forja; else if (this.vuelta) { this.vuelta *= exp(-dt * 4); if (abs(this.vuelta) < .01) this.vuelta = 0; }
    if (H?.trae && this.forja === 1 && now >= H.pronto) { H.trae(); this.hechizo = null; if (!mov.suave) { this.vuelta = this.vuelta % (2 * PI) - 2 * PI; this.muelle[1] -= 4.5; this.alegre = now + 750; avisos.estalla(this.raiz.getWorldPosition(V()), this.bot.ia); } }
    const f = this.forja; for (const m of [this.mat, ...this.acc.mats]) m.userData.forja.value = f; if (!f) { this.quitaAro(); return; }
    const { x, y } = this.raiz.scale, pie = this.raiz.getWorldPosition(_a).y, color = PIELES[this.bot.ia].liquido; for (const m of [this.mat, ...this.acc.mats]) { m.userData.pie.value.set(pie, 1 / y); m.userData.aura.value.set(color); }
    if (!this.aro) this.raiz.add(this.aro = circulo(color)); const [s, h] = this.aro.children, fin = this.hechizo ? 0 : 1 - f; this.aro.position.y = max(.03, (.19 - pie) / x); this.aro.rotation.y = -now / 700; s.scale.setScalar(fin ? 1 + .55 * fin : .3 + .7 * suave(0, 1, f)); s.material.opacity = f; h.scale.set(1 - .35 * fin, .25 + .75 * f, 1 - .35 * fin); h.material.opacity = .5 * f;
  }
  // La luz de quien dirige a otra IA. Es de la IA y no del cuerpo: sigue ahí al cambiar de avatar, y se apaga sola al dejar de dirigir
  tiende(t, dt, calma) {
    this.luz = calma ? +!!this.puente : lim((this.luz ?? 0) + (this.puente ? dt : -dt) / .6); const n = this.luz * (1 - this.forja), M = [this.mat, ...this.acc.mats]; for (const m of M) m.userData.puente.value = n;
    if (!this.luz) { this.quitaAura(); return; } if (!this.aura) this.raiz.add(this.aura = aura()); const u = this.aura.material.uniforms; u.t.value = calma ? 1.4 : t % 900; u.nivel.value = n; u.tono.value = this.mat.userData.tono.value;
  }
  quitaAura() { this.aura?.removeFromParent(); this.aura?.material.dispose(); this.aura = null; }
  quitaAro() { this.aro?.removeFromParent(); this.aro?.children.forEach(m => m.material.dispose()); this.aro = null; }
  sueltaAcc() { if (this.tenue) funde(this.raiz, 1); this.acc?.g.removeFromParent(); if (this.acc && !this.acc.comun) this.acc.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  estado(e, now) { if (e === this.e) return; this.antes = this.e; this.e = e; this.desde = now; const m = { pregunta: '?', aparcado: 'z', lava: 'sin' }[e]; this.aviso.material.map = m ? letrero(m) : null; this.aviso.material.needsUpdate = true; }
  // Deja dicho dónde estaba: quien aparezca luego con su id, o con su alias, sale de ahí
  fuera(mudo) { const t = performance.now(); while (idos[0] && t - idos[0].t > 5e3) idos.shift(); if (!mudo) idos.push({ id: this.alias ?? this.id, era: this.id, debe: this.debe, bot: this.bot, p: this.raiz.getWorldPosition(V()), k: this.raiz.scale.x, t }); vivos.delete(this);
    if (mov.suave && !mov.seco && this.acc && this.raiz.parent) { camino.suelo.attach(this.raiz); this.seVa = t; sombras.add(this); } else this.borra(); }
  borra() { sombras.delete(this); funde(this.raiz, 1); this.raiz.removeFromParent(); this.piel.skeleton.dispose(); this.mat.dispose(); this.aviso.material.dispose(); this.quitaAro(); this.quitaAura(); this.sueltaAcc(); }
  // Su sitio: grupo, punto y escala. De camino va suelto por el suelo y se queda en él al llegar
  vive(g, p, k) { this.casa = { g, p, k }; if (!this.viaje) this.posa(); }
  posa() { const { g, p, k } = this.casa; this.viaje = null; this.debe = false; if (this.raiz.parent !== g) g.add(this.raiz); this.raiz.position.copy(p); this.raiz.rotation.y = 0; this.raiz.scale.setScalar(k); }
  // Sale de "o" ({ p, k }) hacia su sitio: salta al suelo, camina y salta a su sitio. Los que salen a la vez se separan un poco
  parte(o, now, sigue) {
    const { g, p } = this.casa; g.updateWorldMatrix(true, false); const a = o.p.clone(), fin = g.localToWorld(V().copy(p)), r = ruta(a, fin), pie = r.length && abs(a.y - camino.y) < .02, d1 = llano(a, r[0] ?? fin), d2 = r.length ? llano(r.at(-1), fin) : 0, prisa = +['trabaja', 'pregunta'].includes(this.e);
    let L = 0; for (let i = 1; i < r.length; i++) L += llano(r[i - 1], r[i]); const vel = 3.3 + 1.1 * prisa;
    this.viaje = { a, r, L, vel, prisa, fin, k: o.k, version: camino.version, t: sigue ? now : salida = max(now, salida + 380), d1: pie ? d1 / vel : .44 + .05 * d1, h1: pie ? 0 : .5 + .1 * d1, d2: .44 + .05 * d2, h2: .6 + .1 * d2 };
    const v = this.viaje; if (!sigue && this.espera) v.t = max(v.t, this.espera - (v.d1 + L / vel + (r.length ? v.d2 : 0)) * 1e3); // que no llegue antes de que se vaya a quien releva
    const q = r[0] ?? fin; if (!sigue) this.rumbo = Math.atan2(q.x - a.x, q.z - a.z); camino.suelo.add(this.raiz); this.raiz.position.copy(a);
  }
  // Un paso del viaje. Si su sitio se mueve o cambian los pasillos, sigue desde donde está
  anda(now, dt) {
    const { g, p, k } = this.casa, R = this.raiz; let v = this.viaje; g.updateWorldMatrix(true, false); const fin = g.localToWorld(_a.copy(p)); if (now > v.t && (v.version !== camino.version || llano(fin, v.fin) > .8)) { this.parte({ p: R.position, k: R.scale.x }, now, true); v = this.viaje; }
    if (this.debe && now > v.t + v.d1 * 1e3) { this.debe = false; this.para = now + 950; }
    if (now < this.para) { v.t += dt * 1e3; this.rumbo -= Math.atan2(sin(this.rumbo), cos(this.rumbo)) * (1 - exp(-dt * 11)); R.rotation.y = this.rumbo; return ['saluda', now / 1e3, 0]; }
    const s = (now - v.t) / 1e3, x = R.position.x, z = R.position.z, salta = (a, b, q, h) => { R.position.lerpVectors(a, b, q); R.position.y += h * 4 * q * (1 - q); }; let e = ESC, obj, gesto = 'camina', f = 0;
    if (s < v.d1) { const q = v.d1 ? max(0, s) / v.d1 : 1; salta(v.a, v.r[0] ?? fin, q, v.h1); e = mez(v.k, ESC, q); if (s > 0 && v.h1) gesto = 'vuela'; else f = q * v.d1 * v.vel; }
    else if ((s - v.d1) * v.vel < v.L) { let d = (s - v.d1) * v.vel, i = 1, l; f = d; while (d > (l = llano(v.r[i - 1], v.r[i])) && i < v.r.length - 1) { d -= l; i++; } R.position.lerpVectors(v.r[i - 1], v.r[i], min(1, d / (l || 1))); }
    else { const q = v.r.length ? (s - v.d1 - v.L / v.vel) / v.d2 : 1; if (q >= 1) { this.posa(); this.desde = this.llego = now; this.muelle[1] -= 3; this.cae?.(); if (v.prisa) avisos.sube?.(this, now); return; } salta(v.r.at(-1), fin, q, v.h2); e = mez(ESC, k, q); gesto = 'vuela'; if (q > .5) obj = g.rotation.y; }
    const dx = R.position.x - x, dz = R.position.z - z; obj ??= hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : this.rumbo; this.rumbo += (((obj - this.rumbo + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * (1 - exp(-dt * 11));
    if (v.prisa && gesto === 'camina') avisos.pisa?.(this);
    R.rotation.y = this.rumbo; R.scale.setScalar(e); return [gesto, gesto === 'camina' ? f / ZANCADA * 2 * PI : now / 1e3, v.prisa];
  }
  // Devuelve en cuántos ms quiere el próximo fotograma: 0 = ya, Infinity = duerme
  tick(now, caja, tenue, calma) {
    if (!this.clave) this.viste(); if (!this.acc) return Infinity; this.recien = false; const dt = lim((now - (this.ult ?? now)) / 1e3, 0, .1); if (this.hechizo || this.forja || this.vuelta) this.muda(now, dt, calma); const E = this.E;
    if (this.nuevo) { this.nuevo = false; this.llego = now; const i = idos.findLastIndex(o => o.id === (this.alias ?? this.id) && now - o.t < 5e3), o = i < 0 ? this.origen : idos.splice(i, 1)[0]; this.era = o?.era; this.debe = o?.debe; if (o && !calma && !mov.suave && !this.mudo) { this.parte(o, now); this.viene = true; } else { if (o && mov.suave) this.llego = now + FUNDE; if (!calma) this.llego = max(this.llego, this.espera ?? 0); } }
    if (this.viaje && (calma || mov.suave)) this.posa();
    const va = this.viaje && this.anda(now, dt), t = now / 1e3 + this.t0, edad = now - this.desde, aire = !calma && !va && !caja.ruta && caja.p.y > .4, fiesta = !calma && (this.e === 'hecho' && this.antes && edad < 1900 || now < this.alegre && !va), s = calma || this.viene ? 1 : lim((now - this.llego) / 450), crece = mov.suave ? 1 : s; this.ult = now;
    const ronda = edad % 7e3, descansa = this.e === 'pregunta' && ronda > 2600, gesto = va ? va[0] : aire ? 'vuela' : now < this.saluda ? 'saluda' : fiesta ? 'celebra' : this.e, tt = va ? va[1] : calma ? ({ trabaja: 2.9, pregunta: .17 }[this.e] ?? 1) : fiesta ? edad / 1e3 : descansa ? .17 : t;
    // Mezcla hacia la pose del gesto
    const si = gesto === 'trabaja', suyo = si ? E.trabaja : gesto === 'camina' && E.camina, o = { ...BASE, ...(suyo ? si ? E.trabaja(calma ? E.foto : t) : E.camina(tt, va[2]) : GESTOS[gesto](tt, va ? va[2] : this.vivo)) }, c = this.c, k = calma || !this.listo ? 1 : 1 - exp(-dt * (gesto === 'vuela' || va ? 20 : 13)); this.listo = true;
    if (E.pose && !suyo) adapta(E, o, t, calma ? 0 : va || ['pregunta', 'saluda', 'lava', 'vuela', 'celebra'].includes(gesto) ? 1 : this.vivo, !!va || gesto === 'vuela');
    if (mov.suave && ['trabaja', 'pregunta', 'celebra'].includes(gesto)) { o.y = min(o.y, E.flota ?? 0); for (const p of ['pL', 'pR']) o[p] = [o[p][0], min(o[p][1], .06), o[p][2]]; } // la pose cambia, los pies no dejan el suelo
    c.giro -= 2 * PI * Math.round((c.giro - o.giro) / 2 / PI);
    for (const n in o) if (typeof o[n] === 'number') c[n] += (o[n] - c[n]) * k; else for (let i = 0; i < o[n].length; i++) c[n][i] += (o[n][i] - c[n][i]) * k;
    // Muelle: la figura se aplasta al caer y las orejas llegan tarde
    const m = this.muelle, dv = va ? 0 : lim(caja.v3.y - this.vy, -8, 8); this.vy = caja.v3.y; if (!calma) for (let n = 0; n < 3; n++) { const q = dt / 3; m[1] += (-260 * m[0] - 17 * m[1]) * q; m[0] = lim(m[0] + m[1] * q, -.3, .3); } if (dv > 1.5) m[1] -= dv * .32;
    this.pose(c, m[0], va ? 0 : lim(caja.v3.x * .03, -.3, .3));
    if (E.solo) this.acc.g.visible = si; if (E.mueve) E.mueve({ h: this.h, m: this.acc.g.children, t: calma ? E.foto : t, si, va: !!va, c });
    if (s === 1 && !this.viene && !this.cayo) { this.cayo = true; this.cae?.(); } const f = this.hechizo ? this.forja : 0; this.g.scale.set(1 - .1 * f, 1 + m[0] + .1 * f, 1 - .1 * f).multiplyScalar(max(.01, 1 - (1 - crece) ** 3) * (E.esc ?? 1)); this.g.position.y = mov.suave ? 0 : .16 * suave(0, 1, this.forja); if (mov.suave && s < 1) { funde(this.raiz, s); this.tenue = true; } else if (this.tenue) { funde(this.raiz, 1); this.tenue = false; } this.g.rotation.y += this.vuelta;
    if (this.miraHasta && now < this.miraHasta) { const w = sin(PI * min(1, 1 - (this.miraHasta - now) / 900)); if (!this.miraQuieto && !calma && !mov.suave) { this.g.rotation.y += .55 * w; this.g.position.z = .12 * w; } else this.g.position.z = 0; } else { if (this.miraHasta) this.miraHasta = 0; this.g.position.z = 0; }
    this.acc.tick(gesto === 'celebra' ? 'trabaja' : this.e, tt, c.pompas * (calma ? .8 : 1)); if (E.pose) { this.mat.userData.ritmo.value = c.parp > .5 ? -1 : calma ? E.foto : t; this.mat.userData.brillo.value = c.parp > .5 ? .55 : calma ? .9 : .88 + .12 * sin(now / 140) * sin(now / 233); } if (this.miraHasta && now < this.miraHasta && (this.miraQuieto || calma || mov.suave)) this.mat.userData.brillo.value = 1.15; const tono = tenue ? .45 : 1; for (const q of [this.mat, ...this.acc.mats]) q.userData.tono.value = tono; if (this.puente || this.luz) this.tiende(now / 1e3, dt, calma); this.aviso.material.color.setScalar(tono);
    this.aviso.visible = !va && !!this.aviso.material.map; if (this.aviso.visible) { const p = this.e !== 'aparcado', a = calma ? 1 : suave(0, 260, edad) * (p ? 1 + .12 * sin(min(edad, 700) / 700 * PI) : 1); this.aviso.position.set(...{ lava: [0, 1.94, .1], aparcado: [.5, 1.12, .1] }[this.e] ?? [.6, E.mano === 'R' ? 1.84 : 1.62, .1]); this.aviso.scale.setScalar(({ pregunta: .8, lava: .56 }[this.e] ?? .66) * max(a, .01)); if (this.vuelta) this.aviso.position.applyAxisAngle(ARRIBA, -this.vuelta); }
    if (calma) return Infinity;
    if (va || aire || fiesta || this.hechizo || this.forja || this.vuelta || this.adios || this.miraHasta > now || s < 1 || edad < 900 || now - this.llego < 900 || abs(m[1]) > .05) return 0;
    return this.e === 'trabaja' ? 50 : this.e === 'pregunta' ? ronda > 3200 ? 7e3 - ronda : 50 : Infinity;
  }
  pose(c, aplasta, vaiven) {
    const h = this.h, E = this.E, q = E.ore ?? 1, R = E.mano === 'R'; this.g.rotation.y = c.giro; h.cadera.position.set(c.x, H.cadera.p[1] + c.y, c.z); h.cadera.rotation.set(...c.cad); h.pecho.rotation.set(c.pecho[0], c.pecho[1], c.pecho[2] + vaiven * .4); h.cabeza.rotation.set(c.cab[0] - aplasta * .6, c.cab[1], c.cab[2] + vaiven);
    h.orejaL.rotation.set(0, -.25 * c.ore[0] * q, (c.ore[0] + aplasta * 2.2) * q); h.orejaR.rotation.set(0, .25 * c.ore[1] * q, (-c.ore[1] - aplasta * 2.2) * q); h.gafas.rotation.x = -.82 * (1 - c.gafas); h.parpL.rotation.x = h.parpR.rotation.x = mez(-.95, 1.05, c.parp);
    const S = V(), P = V(), polo = V();
    this.br.forEach((b, i) => { S.copy(b.S).sub(V(...H.pecho.p)); P.set(...c[i ? 'mR' : 'mL']).add(V(0, .13, 0)); alcanza(b, S, b.B, P, polo.set(i ? -.8 : .8, -.5, -.5), !i === R ? 1 + c.largo : 1); });
    h.cadera.updateMatrix(); _m.copy(h.cadera.matrix).invert(); const giro = _q.clone();
    this.pi.forEach((b, i) => { S.copy(b.S).sub(V(...H.cadera.p)); P.set(...c[i ? 'pR' : 'pL']).applyMatrix4(_m); alcanza(b, S, b.B, P, polo.set(i ? -.25 : .25, .3, 1)); giro.copy(h.cadera.quaternion).multiply(b.A.quaternion).multiply(b.B.quaternion).invert(); h[i ? 'pieR' : 'pieL'].quaternion.copy(giro.multiply(_q.setFromAxisAngle(polo.set(1, 0, 0), c.punta))); });
    h.alaL.rotation.set(0, E.eje ? 0 : c.ala[0], E.eje ? c.ala[0] : 0); h.alaR.rotation.set(0, E.eje ? 0 : -c.ala[1], E.eje ? -c.ala[1] : 0);
    if (E.flota) for (const l of 'LR') { h['muslo' + l].rotation.set(c.cola[0], 0, c.cola[1]); h['tibia' + l].rotation.set(0, 0, l === 'L' ? 1.4 * c.cola[0] + .7 * c.cola[1] : 0); h['pie' + l].quaternion.identity(); }
    // Accesorio: en su mano, o de pie en la caja
    h.pecho.updateMatrix(); const mano = E.ancla ? P.set(...E.ancla) : P.set(...c[R ? 'mR' : 'mL']).add(V(0, .13, 0)); mano.applyMatrix4(h.pecho.matrix).applyMatrix4(h.cadera.matrix); if (E.pos) mano.add(S.set(...E.pos).multiplyScalar(1 - suave(.25, .5, c.mL[1]))); mano.add(S.set(...c.tira)); const [alto, giros] = E.deja ?? [this.acc.suelo ?? 0, BASE.obj], gira = i => mez(giros[i], c.obj[i], c.coge);
    this.acc.g.position.set(c.acc[0], alto + c.acc[1], c.acc[2]).lerp(mano, c.coge); this.acc.g.rotation.set(gira(0) + c.incl[0], gira(1), gira(2) + c.incl[1]);
  }
}

/* ---------- lo que usa index.html ---------- */
// Sitio de cada avatar según cuántos haya: [x, z, escala]. Hasta 8; el resto lo dice la caja con +N
// Deja en la caja a "bots" (identidad y estado) y devuelve sus avatares. Al terminar la tarea lo celebran allí antes de irse ("adios").
// Quien deja de trabajar sigue en su sitio lo que tarda en apagarse su luz, salvo si estrena otra caja ("mudan"). relevos: parejas [quien se va, quien llega], que comparten sitio
export function posar(avs, caja, file, bots, hecho, mudan, relevos = []) {
  const now = performance.now();
  if (hecho) avs = avs.filter(a => { if (mov.seco) { a.fuera(); return false; } a.estado('hecho', now); a.adios ||= now + 1900; return now <= a.adios || a.fuera(); });
  else {
    const antes = new Map(avs.map(a => [a.id, a])), aqui = new Set(bots.map(b => b.id)), releva = new Map();
    for (const [sale, entra] of relevos) { const a = antes.get(sale) ?? [...vivos, ...idos].findLast(a => a.era === sale && (a.viaje || !a.raiz)); if (a && !aqui.has(sale)) { a.debe = true; releva.set(entra, a); } }
    const van = avs.filter(a => { if (aqui.has(a.id)) return false; if (mov.quieto || mov.seco || !a.brilla || mudan?.has(a.id)) return a.fuera(); if (a.debe) { a.debe = false; a.saluda = a.adios = now + 1100; } a.adios ||= now + APAGA; return now <= a.adios || a.fuera(); });
    const vis = recorte(bots).visibles;
    const son = vis.map(b => { const a = antes.get(b.id) ?? new Avatar(b), s = releva.get(b.id); if (s?.adios) a.espera = s.adios + 350; a.adios = 0; a.puente = b.puente; a.brilla = b.brilla; a.estado(b.estado, now); return a; });
    // Mientras alguien se va, los demás no cambian de sitio
    const sitios = van.length ? avs.filter(a => van.includes(a) || aqui.has(a.id)).map(a => [a]) : []; for (const a of son) if (!sitios.some(s => s.includes(a))) (sitios.find(s => s[0] === releva.get(a.id)) ?? sitios[sitios.push([]) - 1]).push(a);
    while (sitios.length > 8) { const i = sitios.findIndex(s => van.includes(s[0]) && !s[1]); if (i < 0) break; van.splice(van.indexOf(sitios[i][0]), 1)[0].fuera(); sitios.splice(i, 1); }
    const L = lugares(sitios.length); sitios.forEach((s, i) => { const [x, z, k] = L[i] || L[L.length - 1] || [1.1, .74, ESC]; for (const a of s) a.casa = { p: V(x, 0, z), k }; }); avs = [...son, ...van];
  }
  for (const a of avs) { a.piel.userData.f = file; a.vive(caja.v.cima, a.casa.p.setY(caja.v.h), a.casa.k); }
  return avs;
}
// Un bot fuera de las cajas, en el sitio que le den
export const suelta = (bot, sitio) => { const av = new Avatar(bot); av.vive(sitio.v.g, V(), ESC); return av; };
// Los que se han ido y no están en "aqui" (los id con sitio); cada uno sale una vez
export const sinSitio = aqui => idos.filter(o => !o.va && !aqui.has(o.id) && (o.va = true));
// En «suaves» quien se va no anda: se apaga donde estaba. Como tick(): 0 si aún queda alguno
export function seVan(now) { for (const a of [...sombras]) { const k = 1 - (now - a.seVa) / FUNDE; if (k > 0 && mov.suave) funde(a.raiz, k); else a.borra(); } return sombras.size ? 0 : Infinity; }
// Quien quiera saber cuándo llega un cuerpo nuevo, para despertar el bucle
export const alLlegar = f => { avisos.llega = f; };
// Y quien quiera adornar un cambio de avatar: recibe dónde y de qué IA
export const alEstallar = f => { avisos.estalla = f; };
// Quien va a una tarea: cada paso por el suelo, y cuando sube a su caja
export const alAndar = (pisa, sube) => Object.assign(avisos, { pisa, sube });
// A nombre de quién se guarda el cuerpo de un avatar: el suyo o el de quien se lo presta
const rolDe = a => a.rol ??= a.alias ?? a.id;
export const rol = id => { const a = [...vivos].find(a => a.id === id); return a ? rolDe(a) : id; };
// El cuerpo que lleva, o llevará. Quien tiene piel propia es un duende mientras no se le elija otro
export const lleva = (rol, piel) => PIELES[piel].bots.length ? elenco.tiene(rol) ?? 'goblin' : elenco.cuerpo(rol, [...vivos].map(a => a.toca));
export const donde = rol => [...vivos].find(a => a.rol === rol && a.acc)?.raiz.getWorldPosition(V());
// Al invocar: el de esa IA en la caja (o el que se le pase) se gira hacia ella y da un paso corto. En quietas o suaves solo se aclara un momento.
export function reaccionaInvoca(avs, ia, now, quieto) {
  const a = (avs || []).find(x => (x.bot?.ia === ia || x.ia === ia) && !x.adios); if (!a) return false;
  a.miraHasta = now + 900; a.miraQuieto = !!quieto; return true;
}
// Cambia cuerpos ([id, cuerpo, a mano]) en ola, de izquierda a derecha. Devuelve cómo estaban
export function muda(l, calma) {
  const antes = elenco.pone(l), x = a => a.raiz.getWorldPosition(_a).x, A = [...vivos].filter(a => l.some(q => q[0] === rolDe(a))).map(a => [x(a), a]).sort((a, b) => a[0] - b[0]);
  A.forEach(([, a], i) => a.viste(calma ? undefined : i / A.length)); return antes;
}
export const baraja = calma => muda(elenco.baraja([...new Map([...vivos].map(a => [rolDe(a), a.toca]))]), calma);
// Marca o quita un cuerpo. Quien lo llevaba pasa a otro; si vuelve y nadie lo lleva, se lo pone uno de los repetidos
export function cambia(c, si) {
  if (!elenco.pon(c, si)) return false; const l = [...vivos].filter(a => a.rol), veces = x => l.filter(a => a.toca === x).length;
  if (si && !veces(c)) { const a = l.filter(a => !PIELES[a.bot.piel].bots.length && !elenco.fijo(a.rol)).sort((a, b) => veces(b.toca) - veces(a.toca))[0]; if (a && veces(a.toca) > 1) elenco.pone([[a.rol, c]]); }
  for (const a of l) a.toca = elenco.tiene(a.rol); for (const a of l) a.viste(); return true;
}
