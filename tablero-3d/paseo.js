// El paseo: por dónde van a pie los avatares. Rodean el tablero y usan los pasillos entre zonas; nunca pisan cajas ni rótulos.
import { Vector3 } from 'three';

// y: la altura del suelo en la skin puesta
export const camino = { suelo: null, version: 0, y: 0 };
const { abs, hypot, min, max } = Math, SALTO = 3;
let carriles = [];

// h: va a lo ancho. c: su línea. a, b: extremos. coste: cuánto se evita. m: cuánto se arriman a su derecha para cruzarse
export function trazar(l) { carriles = l; camino.version++; }

// Puntos del suelo entre p y q por el camino más corto; al primero y desde el último se llega de un salto
export function ruta(p, q) {
  const N = [{ x: p.x, z: p.z, l: [], d: 0 }, { x: q.x, z: q.z, l: [], d: 1 / 0 }];
  const nodo = (x, z) => { const i = N.findIndex((n, i) => i > 1 && abs(n.x - x) + abs(n.z - z) < .01); return i < 0 ? N.push({ x, z, l: [], d: 1 / 0 }) - 1 : i; };
  const une = (i, j, coste, c) => { N[i].l.push([j, coste, c]); N[j].l.push([i, coste, c]); };
  for (const c of carriles) {
    const en = new Map(), mete = v => { v = min(c.b, max(c.a, v)); const i = c.h ? nodo(v, c.c) : nodo(c.c, v); en.set(i, v); return i; };
    for (const o of carriles) if (o.h !== c.h && c.c > o.a - .01 && c.c < o.b + .01 && o.c > c.a - .01 && o.c < c.b + .01) mete(o.c);
    [p, q].forEach((e, i) => { const j = mete(c.h ? e.x : e.z); une(i, j, SALTO * hypot(N[j].x - e.x, N[j].z - e.z)); });
    const l = [...en].sort((a, b) => a[1] - b[1]); for (let i = 1; i < l.length; i++) une(l[i - 1][0], l[i][0], (l[i][1] - l[i - 1][1]) * c.coste, c);
  }
  for (const libres = new Set(N.keys()); libres.size;) {
    let i = -1; for (const j of libres) if (i < 0 || N[j].d < N[i].d) i = j; libres.delete(i); if (i === 1 || N[i].d === 1 / 0) break;
    for (const [j, coste, c] of N[i].l) if (N[i].d + coste < N[j].d) Object.assign(N[j], { d: N[i].d + coste, de: i, por: c });
  }
  // Tramos rectos, cada uno por la derecha de su carril; las esquinas son sus cruces
  const pasos = []; for (let i = N[1].de; i > 1; i = N[i].de) pasos.unshift(N[i]); if (!pasos.length) return [];
  const T = []; for (let i = 1; i < pasos.length; i++) { const c = pasos[i].por, a = pasos[i - 1], b = pasos[i], de = c.h ? a.x : a.z, hasta = c.h ? b.x : b.z; if (T.at(-1)?.c === c) T.at(-1).hasta = hasta; else T.push({ c, de, hasta }); }
  if (!T.length) return [new Vector3(pasos[0].x, camino.y, pasos[0].z)];
  const P = (c, k, v) => c.h ? new Vector3(v, camino.y, k) : new Vector3(k, camino.y, v); for (const t of T) t.k = t.c.c + (t.hasta > t.de === t.c.h ? 1 : -1) * t.c.m;
  return [P(T[0].c, T[0].k, T[0].de), ...T.slice(1).map((t, i) => P(t.c, t.k, T[i].k)), P(T.at(-1).c, T.at(-1).k, T.at(-1).hasta)];
}
