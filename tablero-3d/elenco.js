// El elenco: quién puede salir en el tablero, qué lleva cada uno y cómo se mueve. Los cuerpos están en cuerpos1.js y cuerpos2.js; los diez neón, en elenco-neon.js, y los nueve clásicos, en elenco-clasicos.js.
import { neon } from './elenco-neon.js';
import { clasicos } from './elenco-clasicos.js';
const { sin, cos, abs, sqrt, min, max, PI } = Math, mez = (a, b, u) => a + (b - a) * u, suave = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const en = (c, a, b) => suave(a, a + .3, c) * suave(b, b - .3, c);
// Un gesto por posturas clave: [segundo, lo que cambia de la pose]. Pasa suave de una a otra y al final vuelve a la primera
const posturas = (pose, fin, l) => {
  const L = l.map(([s, o]) => [s, { ...pose, ...o }]), claves = [...new Set(L.flatMap(q => Object.keys(q[1])))];
  return t => {
    const c = t % fin, i = L.findLastIndex(q => q[0] <= c), [a, A] = L[i], [b, B] = L[i + 1] ?? [fin, L[0][1]], u = suave(a, b, c), o = {};
    for (const n of claves) { const x = A[n] ?? CERO[n], y = B[n] ?? CERO[n]; o[n] = typeof x === 'number' ? mez(x, y, u) : x.map((v, i) => mez(v, y[i], u)); }
    return o;
  };
};
const CERO = { x: 0, y: 0, giro: 0, cad: [0, 0, 0], punta: 0, tira: [0, 0, 0] };
const espejo = ([x, y, z]) => [-x, y, z], giraEspejo = ([x, y, z]) => [x, -y, -z];

// pose: de pie, como en la lámina; obj es el giro de lo que lleva. trabaja: su gesto. foto: su segundo más claro, para cuando no hay animaciones.
// mano: con cuál lo lleva; pos: lo aparta de ella. deja: [altura, giro] cuando lo suelta a su lado; boya: cuánto más sube si es en el agua. ore: cuánto le mueve la oreja. talle: medio ancho y fondo, para no meterse las manos.
export const ELENCO = {
  cinder: {
    nombre: 'Cinder', que: 'caballero de runas', mano: 'L', deja: [1.06, [.1, .3, PI - .1]], ore: .12, foto: 3.6,
    pose: { giro: -.12, pecho: [-.02, .1, .02], cab: [-.18, -.06, .03], mL: [.47, -.03, .22], mR: [-.4, -.2, .1], pL: [.2, .06, .06], pR: [-.19, .06, -.05], y: -.01, obj: [.12, -.15, -.38] },
    trabaja: p => posturas(p, 4.4, [
      [0, { giro: -.3, pecho: [-.05, -.2, .1], mL: [.3, .34, .3], obj: [-.2, 0, .3], mR: [-.46, -.05, .05] }],
      [.75, { giro: .3, pecho: [.14, .35, -.16], y: -.08, mL: [.56, -.02, .3], obj: [.3, 0, -1.25], mR: [-.46, .1, -.1], pL: [.26, .06, .16] }],
      [1.5, { giro: -.3, pecho: [-.05, -.2, .1], mL: [.3, .34, .3], obj: [-.2, 0, .3], mR: [-.46, -.05, .05] }],
      [2.25, { giro: .3, pecho: [.14, .35, -.16], y: -.08, mL: [.56, -.02, .3], obj: [.3, 0, -1.25], mR: [-.46, .1, -.1], pL: [.26, .06, .16] }],
      [3, { pecho: [-.2, 0, 0], cab: [-.4, 0, 0], y: .1, mL: [.2, .6, .2], obj: [-.12, 0, -.12], mR: [-.06, .5, .24], punta: .4 }],
      [3.8, { pecho: [-.2, 0, 0], cab: [-.4, 0, 0], y: .14, mL: [.2, .64, .2], obj: [-.12, 0, -.12], mR: [-.06, .54, .24], punta: .5 }]]),
  },
  kabuto: {
    nombre: 'Kabuto', que: 'samurái', mano: 'R', deja: [.88, [.08, .3, PI - .08]], ore: 0, talle: [.3, .27], foto: 1.9,
    pose: { giro: .16, pecho: [.02, -.12, 0], cab: [-.24, -.04, 0], mR: [-.45, -.02, .25], mL: [.3, -.2, .16], pL: [.17, .06, .08], pR: [-.2, .06, -.07], obj: [.35, -.5, .62] },
    trabaja: p => posturas(p, 3.8, [
      [0, { giro: .1, mR: [-.3, .1, .34], mL: [-.08, -.06, .36], obj: [.1, 0, .1] }],
      [.6, { giro: .2, pecho: [-.16, .1, 0], y: .06, mR: [-.14, .62, .1], mL: [.04, .54, .18], obj: [-.6, 0, .05], punta: .3 }],
      [1.2, { giro: .2, pecho: [-.18, .12, 0], y: .08, mR: [-.14, .64, .08], mL: [.04, .56, .16], obj: [-.7, 0, .05], punta: .4 }],
      [1.42, { giro: -.1, x: .05, pecho: [.3, -.1, -.12], cab: [-.44, .1, .08], y: -.12, mR: [.1, -.02, .46], mL: [.28, -.14, .4], obj: [.7, 0, -1.7], pL: [.26, .06, .28], pR: [-.24, .06, -.16] }],
      [2.5, { giro: -.1, x: .05, pecho: [.32, -.1, -.12], cab: [-.44, .1, .08], y: -.13, mR: [.1, -.02, .46], mL: [.28, -.14, .4], obj: [.7, 0, -1.75], pL: [.26, .06, .28], pR: [-.24, .06, -.16] }],
      [3.1, { giro: .3, pecho: [0, .3, 0], mR: [-.34, .26, .28], mL: [-.1, .1, .36], obj: [-.1, 0, -.1] }]]),
  },
  gong: {
    nombre: 'Gong', que: 'oni', mano: 'R', deja: [.9, [0, 0, PI]], ore: .6, esc: 1.06, talle: [.36, .36], foto: .8,
    pose: { giro: .08, pecho: [.02, -.08, .03], cab: [-.24, .06, -.04], mR: [-.47, .06, .26], mL: [.5, -.2, .16], pL: [.21, .06, .04], pR: [-.21, .06, -.02], y: -.02, obj: [-.35, 0, .5] },
    trabaja: p => posturas(p, 3.2, [
      [0, { mR: [-.42, .14, .26], obj: [-.3, 0, .2] }],
      [.5, { cad: [0, 0, -.12], pecho: [-.06, 0, -.2], cab: [-.3, .1, .16], x: -.06, y: .02, mR: [-.36, .52, .1], mL: [.54, .16, .2], obj: [-.5, 0, .05], pL: [.36, .38, .1] }],
      [.9, { cad: [0, 0, -.12], pecho: [-.06, 0, -.22], cab: [-.3, .1, .16], x: -.06, y: .03, mR: [-.36, .55, .1], mL: [.54, .2, .2], obj: [-.55, 0, .05], pL: [.37, .42, .1] }],
      [1.05, { pecho: [.26, 0, .06], cab: [-.46, 0, 0], y: -.14, mR: [-.3, .14, .38], mL: [.5, -.2, .3], obj: [.7, 0, -.1], pL: [.28, .06, .1] }],
      [1.5, { pecho: [.2, 0, .04], cab: [-.42, 0, 0], y: -.1, mR: [-.3, .16, .38], mL: [.5, -.2, .3], obj: [.6, 0, -.1], pL: [.28, .06, .1] }],
      [2, { cad: [0, 0, .12], pecho: [-.06, 0, .16], cab: [-.3, -.1, -.12], x: .06, y: .02, mR: [-.3, .56, .1], mL: [.54, .1, .2], obj: [-.55, 0, -.1], pR: [-.36, .4, .1] }],
      [2.3, { cad: [0, 0, .12], pecho: [-.06, 0, .18], cab: [-.3, -.1, -.12], x: .06, y: .03, mR: [-.3, .58, .1], mL: [.54, .14, .2], obj: [-.6, 0, -.1], pR: [-.37, .42, .1] }],
      [2.45, { pecho: [.26, 0, -.04], cab: [-.46, 0, 0], y: -.14, mR: [-.26, .14, .38], mL: [.5, -.2, .3], obj: [.7, 0, -.15], pR: [-.28, .06, .1] }],
      [2.85, { pecho: [.2, 0, -.02], cab: [-.42, 0, 0], y: -.1, mR: [-.28, .16, .38], mL: [.5, -.2, .3], obj: [.6, 0, -.1], pR: [-.28, .06, .1] }]]),
  },
  // No tiene piernas: flota, y la cola le va detrás
  wisp: {
    nombre: 'Wisp', que: 'espíritu del farol', mano: 'L', deja: [.55, [0, .3, 0]], boya: .24, ore: .3, esc: .98, flota: .14, foto: .5,
    pose: { giro: -.1, y: .14, pecho: [.02, .06, -.04], cab: [-.24, -.1, .1], mL: [.5, .16, .22], mR: [-.4, .02, .2], obj: [0, .3, .06] },
    trabaja: p => t => { const w = t * 2.6, c = cos(w), s = sin(w); return { ...p, x: .07 * c, y: .26 + .13 * sin(t * 2.6 + .6), giro: .4 * sin(t * 1.3), pecho: [.02 - .1 * s, .1, .16 * c], cab: [-.34 - .1 * s, .22 * sin(t * 1.3), .16 * c], mL: [.44 + .14 * c, .26 + .3 * s, .26], mR: [-.44, .12 - .24 * s, .2 + .1 * c], obj: [.25 * s, .3, .5 * c], cola: [.3 * s, .45 * c] }; },
    vida: (o, t, v) => { o.y += .05 * v * sin(t * 3); o.cola = [o.cola[0] + .16 * v * sin(t * 3.4), .3 * v * sin(t * 2.1)]; },
  },
  needle: {
    nombre: 'Needle', que: 'heroína araña', mano: 'L', deja: [1, [.1, 0, PI - .12]], ore: 0, foto: .2,
    pose: { giro: -.1, y: -.05, pecho: [.1, .12, .03], cab: [-.3, -.02, -.08], mL: [.43, .02, .26], mR: [-.4, -.12, .2], pL: [.21, .06, .1], pR: [-.2, .06, -.08], obj: [.25, 0, -.42] },
    trabaja: p => { const f = posturas(p, 2.4, [
      [0, { giro: .15, pecho: [-.14, .25, .12], y: .04, mL: [.46, .52, .16], mR: [-.3, .02, .34], obj: [0, 0, -.35], ala: [.3, -.2], punta: .3 }],
      [.45, { giro: .15, pecho: [-.16, .28, .14], y: .06, mL: [.48, .55, .14], mR: [-.3, .02, .34], obj: [-.05, 0, -.4], ala: [.35, -.15], punta: .4 }],
      [.85, { giro: -.2, pecho: [.34, -.16, -.06], cab: [-.5, .1, .05], y: -.17, mL: [.22, -.1, .46], mR: [-.12, -.16, .42], obj: [2.2, 0, -.2], ala: [-.25, .35], pL: [.26, .06, .22] }],
      [1.2, { giro: -.2, pecho: [.36, -.18, -.06], cab: [-.5, .1, .05], y: -.18, mL: [.2, -.12, .46], mR: [-.12, -.16, .42], obj: [2.3, 0, -.2], ala: [-.3, .3], pL: [.26, .06, .22] }],
      [1.7, { giro: .1, pecho: [.05, .3, 0], mL: [.54, .12, .26], mR: [-.26, -.1, .4], obj: [.6, 0, -1.1], ala: [.1, .1] }]]); return t => { const o = f(t); return { ...o, ala: o.ala.map((a, i) => a + .1 * sin(t * 11 + i * 2)) }; }; },
    eje: 'z', vida: (o, t, v) => { o.ala = [.14 * v * sin(t * 6), .14 * v * sin(t * 6 + 2)]; },
  },
  rubble: {
    nombre: 'Rubble', que: 'gólem', mano: 'L', ore: 0, esc: 1.08, talle: [.34, .34], foto: 1.8,
    pose: { giro: .1, pecho: [.1, -.06, .04], cab: [-.22, .1, 0], mL: [.5, -.22, .16], mR: [-.45, .08, .3], pL: [.2, .06, .02], pR: [-.2, .06, .04], y: -.02, obj: [0, 0, 0] },
    trabaja: p => { const L = { giro: -.2, pecho: [.1, -.25, .16], y: 0, mL: [.42, .5, .26], mR: [-.3, -.2, .46], cab: [-.36, -.1, 0] }, R = { giro: .2, pecho: [.1, .25, -.16], y: -.05, mR: [-.42, .5, .26], mL: [.3, -.2, .46], cab: [-.36, .1, 0] };
      return posturas(p, 3.2, [[0, L], [.42, R], [.84, L], [1.26, R], [1.7, { pecho: [-.24, 0, 0], cab: [-.3, 0, 0], y: .06, mL: [.4, .7, .1], mR: [-.4, .7, .1], punta: .3 }], [2.05, { pecho: [-.28, 0, 0], cab: [-.3, 0, 0], y: .08, mL: [.4, .74, .06], mR: [-.4, .74, .06], punta: .3 }], [2.2, { pecho: [.42, 0, 0], cab: [-.56, 0, 0], y: -.17, mL: [.26, -.22, .5], mR: [-.26, -.22, .5] }], [2.75, { pecho: [.38, 0, 0], cab: [-.52, 0, 0], y: -.15, mL: [.26, -.22, .5], mR: [-.26, -.22, .5] }]]); },
  },
  morel: {
    nombre: 'Morel', que: 'ermitaño seta', mano: 'L', deja: [.62, [0, -.2, 0]], ore: 0, talle: [.27, .26], foto: 4.4,
    pose: { giro: -.05, pecho: [.03, .05, 0], cab: [-.14, -.04, .05], mL: [.43, .06, .22], mR: [-.36, -.24, .16], pL: [.15, .06, .03], pR: [-.15, .06, 0], obj: [.02, -.2, -.06] },
    // Remueve con el cayado y luego lo alza con un brinco
    trabaja: p => t => { const c = t % 5, w = c * 4.2, alza = en(c, 3.6, 5), r = 1 - alza, s = sin(w), k = cos(w), b = abs(sin((c - 3.6) * PI * 2.1)) * alza;
      return { ...p, giro: .14 * k * r, x: .05 * k * r, y: -.04 * r + .24 * b, pecho: [.14 * r + .1 * s * r - .16 * alza, .16 * k * r, -.13 * k * r], cab: [-.3 + .1 * s * r - .06 * alza, .1, .14 * k * r + .1 * sin(t * 9) * alza],
        mL: [mez(.32 + .12 * k, .42, alza), mez(.12, .56, alza), mez(.36 + .1 * s, .2, alza)], mR: [mez(.02 + .12 * k, -.42, alza), mez(-.04, .5, alza), mez(.4 + .06 * s, .16, alza)], obj: [.3 * s * r, -.2, -.34 * k * r - .1 * alza], pL: [.15, .06 + .24 * b, .03], pR: [-.15, .06 + .24 * b, 0], punta: .5 * b, parp: .12 }; },
  },
  // La cabeza es la tapa: moverla es morder
  latch: {
    nombre: 'Latch', que: 'cofre mímico', mano: 'R', deja: [.01, [0, .5, 0]], boya: .27, ore: 0, cab: .35, talle: [.42, .32], foto: .75,
    pose: { giro: -.14, pecho: [-.12, .06, .03], cab: [-.02, 0, .02], mR: [-.52, .2, .22], mL: [.52, -.12, .22], pL: [.21, .06, .05], pR: [-.19, .06, -.03], y: -.01, obj: [-.1, -.1, .15] },
    // Lanza la moneda, la caza y muerde de contento
    trabaja: p => t => { const c = t % 2.6, u = min(1, max(0, (c - .3) / .95)), vuela = 4 * u * (1 - u), come = en(c, 1.3, 2.6), m = abs(sin((c - 1.3) * PI * 2.3)) * come, a = suave(0, .3, c) * suave(.6, .3, c);
      return { ...p, giro: -.14 + .2 * sin(t * 2.4), y: -.07 * suave(0, .15, c) * suave(.35, .2, c) + .09 * a + .16 * m, pecho: [-.12 - .1 * vuela, .06, .03 + .14 * sin(t * 4.8) * come], cab: [-.1 * vuela + .42 * m, 0, .02], mR: [-.54, .06 + .36 * a + .1 * vuela, .24], mL: [.54, -.1 + .4 * m, .22], obj: [-.1 + 4 * PI * u * (u < 1), -.1, .15], tira: [.1 * vuela, 1.05 * vuela, 0], pL: [.21, .06 + .16 * m, .05], pR: [-.19, .06 + .16 * m, -.03] }; },
  },
  quill: {
    nombre: 'Quill', que: 'cuervo hechicero', mano: 'L', deja: [.5, [.12, -.3, -.1]], ore: 0, cab: .6, talle: [.27, .27], foto: 1.2,
    pose: { giro: -.16, pecho: [-.02, .06, 0], cab: [-.3, .12, .05], mL: [.46, .04, .2], mR: [-.36, -.06, .24], pL: [.13, .06, .05], pR: [-.13, .06, .02], obj: [.08, -.25, -.16] },
    // Escribe un renglón en el aire, da un toque y vuelve
    trabaja: p => t => { const c = t % 3, u = suave(0, 2.1, c) * suave(3, 2.45, c), q = suave(0, .2, c) * suave(2.2, 2, c), s = sin(t * 15), moja = en(c, 2.05, 2.6);
      return { ...p, giro: -.3 + .5 * u, x: -.05 + .1 * u, y: .03 * s * q - .05 * moja, pecho: [.06 + .1 * moja, -.12 + .3 * u, .05 - .1 * u], cab: [-.36, -.2 + .45 * u, .05 + .04 * s * q], mL: [.12 + .42 * u, .2 + .1 * s * q - .2 * moja, .42 - .1 * u], mR: [-.3, .02, .36], obj: [.12 + .08 * cos(t * 7.5) * q + .3 * moja, -.25, -.12 - .3 * u + .24 * s * q] }; },
  },
  lumen: {
    nombre: 'Lumen', que: 'polilla archivera', mano: 'L', pos: [-.23, .05, .06], deja: [.08, [-1.2, .2, .06]], boya: .27, ore: .35, foto: 1.1,
    pose: { giro: .08, pecho: [.02, -.03, 0], cab: [-.16, -.06, -.06], mL: [.24, -.04, .33], mR: [-.24, -.04, .33], pL: [.14, .06, .03], pR: [-.14, .06, 0], obj: [-.95, -.1, .06] },
    // Lee en el aire: las alas la sostienen y la cabeza sigue los renglones
    trabaja: p => t => { const a = sin(t * 6.5), l = t % 2.2 / 2.2, r = suave(0, .8, l) * suave(1, .86, l), z = sin(t * 1.4); return { ...p, x: .06 * z, y: .2 - .07 * cos(t * 6.5), giro: .16 * z, pecho: [.06, 0, .08 * z], cab: [-.1, .3 - .6 * r, .06 * z], ore: [.3 + .5 * a, .3 + .5 * a], mL: [.24, .04 + .04 * z, .35], mR: [-.24, .04 - .04 * z, .35], obj: [-.75, -.1, .08 * z], ala: [.55 * a + .05, .55 * a + .05], pL: [.12, .24 + .04 * a, -.06], pR: [-.12, .2 - .04 * a, -.12], punta: .7 }; },
    vida: (o, t, v, anda) => { const a = (o.cad[0] < -1 ? .9 : .3 - .3 * v) + .42 * v * sin(t * (anda ? 13 : 5)); o.ala = [a, a]; },
  },
  goblin: { nombre: 'Duende', que: 'alquimista', mano: 'L' },
  ...neon(posturas),
  ...clasicos(posturas),
};
for (const E of Object.values(ELENCO)) if (E.trabaja) E.trabaja = E.trabaja(E.pose);

// Un gesto del duende llevado a otro cuerpo. t: su reloj; v (0 a 1): cuánto se mueve ahora
export function adapta(E, o, t, v, anda) {
  const p = E.pose, n = o.cab, k = E.cab ?? .8;
  if (E.mano === 'R') Object.assign(o, { x: -o.x, giro: -o.giro, cad: giraEspejo(o.cad), pecho: giraEspejo(o.pecho), cab: giraEspejo(n), mL: espejo(o.mR), mR: espejo(o.mL), pL: espejo(o.pR), pR: espejo(o.pL), ore: [o.ore[1], o.ore[0]], acc: espejo(o.acc) });
  o.cab = [p.cab[0] + (o.cab[0] + .42) * k, o.cab[1] * k, o.cab[2] * k]; o.y += E.flota ?? 0; o.obj = p.obj;
  if (E.talle) for (const m of ['mL', 'mR']) { const [x, y, z] = o[m], [a, b] = E.talle, q = 1 - (x / a) ** 2; if (y < .3 && z > 0 && q > 0) o[m] = [x, y, max(z, b * sqrt(q))]; }
  if (o.acc[1] === .3) o.acc[1] += E.boya ?? 0;
  if (E.flota) o.cola = [anda ? .8 : 0, 0]; E.vida?.(o, t, v, anda); return o;
}

/* ---------- quién sale y quién lleva cada cuerpo; se guarda en este navegador ---------- */
const TODOS = Object.keys(ELENCO), CABEN = 400;
let store, no = new Set(), de = new Map(), mano = new Set(); // mano: los id a los que se les eligió a mano
const guarda = () => store?.set('elenco', { no: [...no], de: [...de].slice(-CABEN), mano: [...mano].filter(id => de.has(id)) });
const mezcla = l => { l = [...l]; for (let i = l.length; i > 1;) { const j = Math.floor(Math.random() * i--); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const elenco = {
  abre(s) { store = s; const g = s.get('elenco', {}); no = new Set(g.no); de = new Map(g.de); mano = new Set(g.mano); if (TODOS.every(c => no.has(c))) no.clear(); },
  sale: c => !no.has(c),
  // El que ya tiene un chat, si aún vale: lo elegido a mano vale aunque esté desmarcado
  tiene(id) { const c = de.get(id); return ELENCO[c] && (!no.has(c) || mano.has(id)) ? c : undefined; },
  // El cuerpo de un chat: el suyo de siempre o, si no puede salir, uno de los que menos se ven ahora ("puestos")
  cuerpo(id, puestos) {
    let c = this.tiene(id); if (c) return c;
    const n = c => puestos.filter(x => x === c).length, l = TODOS.filter(c => !no.has(c)), m = min(...l.map(n)), k = l.filter(c => n(c) === m); c = k[Math.floor(Math.random() * k.length)]; this.pone([[id, c]]); return c;
  },
  // Marca o quita uno. Siempre queda alguno
  pon(c, si) { if (!si && TODOS.every(x => x === c || no.has(x))) return false; no[si ? 'delete' : 'add'](c); guarda(); return true; },
  fijo: id => mano.has(id),
  // Una tarea cambia de nombre: sus IAs sin chat se guardan con él
  muda(pasa) { if (pasa(de) | pasa(mano)) guarda(); },
  // Da cuerpos: [id, cuerpo, a mano]. Devuelve lo que había, en la misma forma, para deshacerlo
  pone(l) { const antes = l.map(([id]) => [id, de.get(id), mano.has(id)]); for (const [id, c, m] of l) { de.delete(id); if (c) de.set(id, c); mano[m ? 'add' : 'delete'](id); } guarda(); return antes; },
  // Reparte de nuevo entre [id, cuerpo]: solo los marcados, con las menos repeticiones posibles y sin que nadie se quede el suyo si hay otro
  baraja(l) {
    const T = TODOS.filter(c => !no.has(c)); let mejor, menos = Infinity;
    for (let n = 0; n < 200 && menos; n++) { const k = []; while (k.length < l.length) k.push(...mezcla(T)); k.length = l.length; const q = mezcla(k), iguales = q.filter((c, i) => c === l[i][1]).length; if (iguales < menos) { menos = iguales; mejor = q; } }
    return l.map(([id], i) => [id, mejor[i]]);
  },
};
