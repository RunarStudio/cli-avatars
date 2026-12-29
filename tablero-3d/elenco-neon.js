// Los diez neón del elenco: nombre, pose, gesto y lo que lleva cada uno. Los cuerpos están en neon1.js y neon2.js.
import * as T from 'three';
const { sin, cos, abs, min, max, floor, PI } = Math, mez = (a, b, u) => a + (b - a) * u, suave = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const tramo = (c, a, b, r = .25) => suave(a, a + r, c) * suave(b, b - r, c), golpe = (c, a, r = .14) => max(0, 1 - abs(c - a) / r);
const q = new T.Quaternion(), r = new T.Quaternion(), s = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), e = new T.Euler(), v = new T.Vector3(), M = new T.Matrix4(), N = new T.Matrix4();
// Gira un hueso alrededor de un punto que no es el suyo; o y p, en reposo, desde su padre
const giraEn = (h, o, p, giro) => { h.quaternion.copy(giro); h.position.set(o[0] - p[0], o[1] - p[1], o[2] - p[2]).applyQuaternion(h.quaternion).add(v.set(...p)); };

// Un aro inclinado que rueda sobre su propio eje, con un vaivén que nunca le tapa el ojo
const rueda = (x, z, a, b) => { q.setFromEuler(e.set(x, 0, z)); return r.setFromEuler(e.set(.12 + .12 * b, 0, .14 * b)).multiply(q).multiply(s.setFromAxisAngle(Y, a)).multiply(q.invert()); };

// Además de lo que explica elenco.js: ancla, un punto del pecho donde va lo que lleva, en vez de la mano. solo: lo que lleva sale solo mientras trabaja.
// camina: su forma de ir. veces: cuántas copias de cada pieza. mueve: sus partes sueltas (h, huesos; m, piezas; si, trabajando ahora).
export const neon = posturas => ({
  vektor: {
    nombre: 'Vektor', que: 'corredor', mano: 'L', deja: [.05, [-1.45, 0, .3]], boya: .24, ore: 0, foto: .3,
    pose: { giro: -.3, y: -.02, pecho: [.12, .3, .06], cab: [-.4, .06, -.08], mL: [.52, .24, .02], mR: [-.4, .06, .3], pL: [.17, .06, .26], pR: [-.17, .16, -.26], punta: .35, obj: [-.1, -.35, -.5] },
    // Lanza el disco, que da su vuelta en el aire, y lo caza
    trabaja: p => { const f = posturas(p, 3, [
      [0, { giro: -.5, y: -.1, pecho: [.2, -.35, .05], mL: [.4, -.04, -.16], mR: [-.3, .1, .42], obj: [-.1, -.35, -1], pL: [.2, .06, .24], pR: [-.2, .06, -.2], punta: 0 }],
      [.42, { giro: -.55, y: -.13, pecho: [.24, -.45, .05], mL: [.36, -.1, -.22], mR: [-.28, .16, .44], obj: [-.1, -.35, -1.1], pL: [.2, .06, .24], pR: [-.2, .06, -.2], punta: 0 }],
      [.64, { giro: .1, y: .08, pecho: [-.1, .45, -.1], cab: [-.55, 0, -.1], mL: [.42, .56, .3], mR: [-.46, -.1, -.1], obj: [-.35, 0, -.2], pL: [.18, .06, .3], pR: [-.18, .14, -.3], punta: .5 }],
      [1.5, { giro: -.05, y: 0, pecho: [-.12, .2, -.06], cab: [-.62, 0, -.06], mL: [.44, .5, .2], mR: [-.46, 0, .1], obj: [-.35, 0, -.2], pL: [.18, .06, .2], pR: [-.18, .06, -.14], punta: 0 }],
      [1.86, { giro: -.2, y: .14, pecho: [-.12, .25, -.05], cab: [-.55, 0, -.06], mL: [.46, .58, .12], mR: [-.48, .3, .1], obj: [-.2, -.1, -.3], pL: [.18, .2, .1], pR: [-.18, .24, -.2], punta: .6 }],
      [2.2, { giro: -.45, y: -.12, pecho: [.18, .1, .06], mL: [.54, .1, .06], mR: [-.42, .02, .34], obj: [-.1, -.35, -.7], pL: [.22, .06, .24], pR: [-.22, .06, -.2], punta: 0 }]]);
      return t => { const c = t % 3, u = min(1, max(0, (c - .6) / 1.2)), s = sin(PI * u); return { ...f(t), tira: [-.04 * s, .62 * s, .3 * sin(2 * PI * u)] }; }; },
    // El disco gira sobre su centro, que está a .3 de donde lo coge, y vuelve siempre por una muesca
    mueve({ m, t, si }) { const c = t % 3, a = si ? 4 * PI * suave(.55, 1.95, c) : 0; m[0].rotation.z = a; m[0].position.set(.3 * sin(a), .3 - .3 * cos(a), 0); },
  },
  pulse: {
    nombre: 'Pulse', que: 'netrunner', mano: 'L', ancla: [0, .22, .48], solo: true, ore: 0, talle: [.31, .27], foto: 1.2,
    pose: { giro: .06, pecho: [.04, 0, .03], cab: [-.2, .1, -.08], mL: [.24, .1, .36], mR: [-.24, .02, .38], pL: [.15, .06, .05], pR: [-.15, .06, -.02], obj: [.35, 0, .04] },
    // Teclea a dos manos, siguiendo el renglón, y cierra con un golpe de intro
    trabaja: p => t => { const c = t % 4, b = tramo(c, 0, 2.9), i = tramo(c, 2.8, 3.95, .2), g = golpe(c, 3.3), z = sin(t * 1.9), a = sin(t * 15), d = sin(t * 12.3 + 1), n = sin(t * 7.6);
      return { ...p, giro: .06 + .08 * z * b - .2 * i, x: .02 * z, y: .025 * abs(n) * b + .07 * i - .12 * g, pecho: [.07 - .14 * i + .24 * g, .08 * z - .2 * i, .05 * z], cab: [-.24 + .07 * n * b - .1 * i + .14 * g, .1 - .22 * z * b, -.08 + .06 * n * b],
        mL: [.23 + .07 * z * b, .1 + .085 * max(0, a) * b, .37 + .04 * d], mR: [mez(-.23 + .07 * z, -.32, i), .06 + .085 * max(0, d) * b + .56 * i * (1 - g) - .02 * g, mez(.38 - .04 * a, .32 + .1 * g, i)], pR: [-.15, .06 + .07 * max(0, n) * b, .02], punta: .3 * max(0, n) * b }; },
  },
  kuro: {
    nombre: 'Kuro', que: 'ronin cyber', mano: 'L', deja: [1.1, [.1, .3, PI - .1]], ore: 0, talle: [.29, .26], foto: .72,
    pose: { giro: -.2, y: -.07, pecho: [.1, .2, -.05], cab: [-.32, .06, .06], mL: [.5, .04, .24], mR: [-.3, -.1, .24], pL: [.25, .06, .12], pR: [-.24, .06, -.1], obj: [-.35, .1, -.72] },
    // Dos cortes, uno de bajada y otro de subida, y la hoja quieta ante la máscara
    trabaja: p => posturas(p, 3.6, [
      [0, { mL: [.42, .3, .1], mR: [-.1, .16, .36], obj: [-.5, 0, -.25] }],
      [.42, { giro: -.35, y: .02, pecho: [-.14, .3, .06], mL: [.32, .58, .02], mR: [-.06, .5, .2], obj: [-.75, 0, -.1], punta: .3 }],
      [.6, { giro: .1, y: -.17, pecho: [.3, -.05, -.16], cab: [-.44, 0, .1], mL: [.46, -.08, .42], mR: [-.44, .1, .02], obj: [1.15, 0, -1.15], pL: [.3, .06, .26], pR: [-.28, .06, -.2] }],
      [1.05, { giro: .1, y: -.18, pecho: [.32, -.07, -.18], cab: [-.44, 0, .1], mL: [.47, -.1, .42], mR: [-.45, .08, 0], obj: [1.25, 0, -1.2], pL: [.3, .06, .26], pR: [-.28, .06, -.2] }],
      [1.22, { x: .07, giro: -.3, y: .04, pecho: [-.16, .25, .08], cab: [-.4, 0, 0], mL: [.5, .54, .16], mR: [-.46, -.1, .1], obj: [-.4, 0, -.35], punta: .3 }],
      [1.65, { x: .07, giro: -.32, y: .04, pecho: [-.18, .27, .08], cab: [-.4, 0, 0], mL: [.5, .56, .14], mR: [-.46, -.1, .1], obj: [-.45, 0, -.3], punta: .3 }],
      [2.2, { giro: 0, y: -.1, pecho: [.08, 0, 0], cab: [-.36, 0, 0], mL: [.13, .04, .42], mR: [-.02, .34, .4], obj: [-.12, .2, -.05], pL: [.24, .06, .06], pR: [-.24, .06, .02] }],
      [3.1, { giro: 0, y: -.12, pecho: [.1, 0, 0], cab: [-.34, 0, 0], mL: [.13, .04, .42], mR: [-.02, .42, .4], obj: [-.12, .2, -.05], pL: [.24, .06, .06], pR: [-.24, .06, .02] }]]),
    // Los cortes salen con el golpe, por detrás de la hoja, y se afilan hasta borrarse
    mueve({ m, t, si }) { const c = t % 3.6, b = c > .48 && c < 1.02, s = c > 1.27 && c < 1.7, u = b ? (c - .48) / .54 : (c - 1.27) / .43, k = suave(0, .15, u) * (1 - u * u); m[1].visible = si && (b || s); m[1].scale.set(b ? 1 : -1, .8 + .25 * k, 1).multiplyScalar(max(.01, .55 + .45 * k)); },
  },
  volt: {
    nombre: 'Volt', que: 'androide synth', mano: 'L', ancla: [.03, .02, .4], deja: [.05, [0, -.35, 0]], boya: .28, ore: 0, esc: 1.1, talle: [.27, .24], foto: .25,
    pose: { giro: -.06, pecho: [.02, .05, -.04], cab: [-.14, -.05, .14], mL: [.27, -.12, .3], mR: [-.4, .28, .26], pL: [.16, .06, .08], pR: [-.15, .06, -.02], obj: [.5, 0, -.04] },
    // A 120 por minuto: una mano al casco y la otra a los pads; luego las dos, y el brazo arriba con el golpe
    trabaja: p => t => { const c = t % 4, o = abs(sin(t * PI * 2)), z = sin(t * PI), a = tramo(c, 0, 2), d = tramo(c, 1.9, 3.1), u = tramo(c, 3, 4, .2), k = 1 - o;
      return { ...p, giro: -.06 + .16 * z, x: .05 * z, y: -.05 * k + .06 * u, cad: [0, 0, .07 * z], pecho: [.03 + .08 * k - .1 * u, .1 * z, -.1 * z], cab: [-.2 + .2 * k - .14 * u, -.1 * z, .14 * a + .12 * z],
        mL: [.2 + .08 * sin(t * PI * 4), .02 + .1 * o, .4], mR: [mez(-.4, -.18 + .06 * z, d) - .06 * u, .28 * a + (.02 + .12 * abs(cos(t * PI * 2))) * d + (.56 + .1 * o) * u, mez(.18, .4, d)], pL: [.17, .06, .06], pR: [-.17, .06 + .1 * o * (1 - u), .02], punta: .3 * o }; },
  },
  // No tiene piernas: flota dentro de sus dos aros
  nyx: {
    nombre: 'Nyx', que: 'dron orbital', mano: 'L', ancla: [0, .24, .12], solo: true, ore: 0, esc: 1.06, flota: .14, foto: 0,
    pose: { giro: -.1, y: .14, pecho: [.04, .06, -.05], cab: [-.12, -.05, .06], mL: [.5, .02, .3], mR: [-.52, -.02, .26], gafas: 1, obj: [0, 0, 0] },
    // Da vueltas sobre la caja y la barre con el haz
    trabaja: p => t => { const a = t * 1.7, s = sin(a), c = cos(a), b = sin(t * 2.6); return { ...p, x: .13 * s, z: .09 * c, y: .2 + .05 * sin(t * 2.2), giro: -.1 + .35 * c, pecho: [.1 * c, .06, -.16 * c], cab: [-.02 + .1 * b, .3 * b, .08 * s], mL: [.52, .06 + .1 * s, .26 + .1 * c], mR: [-.54, .06 - .1 * s, .26 - .1 * c], obj: [-.1 * c, 0, .13 * s] }; },
    camina: (f, prisa) => ({ y: .22 + .04 * sin(f * .7), z: 0, cad: [.1 + .24 * prisa, 0, .08 * sin(f * .5)], pecho: [0, 0, 0], cab: [-.3, .15 * sin(f * .5), 0], gafas: 1, mL: [.48, -.02, -.02 - .16 * prisa], mR: [-.48, -.02, -.02 - .16 * prisa] }),
    vida: (o, t, v) => { o.gafas = 1; o.y += .05 * v * sin(t * 2.6) - .1 * (o.parp > .8); },
    mueve({ h, m, t, si }) { const u = t * .8 % 1, k = 1.7 ** (u - 1); m[0].scale.setScalar(k); m[0].visible = m[1].visible = si; m[1].position.z = .26 * sin(t * 3.4); h.gafas.quaternion.copy(rueda(.42, .3, t * 1.9, sin(t * 1.3))); giraEn(h.parpL, [.15, .24, .23], [0, .21, 0], rueda(.22, -.42, -t * 1.3, cos(t * .9))); },
  },
  rivet: {
    nombre: 'Rivet', que: 'mecánica', mano: 'R', solo: true, ore: 0, esc: .98, talle: [.27, .24], foto: 1,
    pose: { giro: .16, y: -.02, pecho: [.04, -.1, .12], cab: [-.26, .0, -.1], mR: [-.64, .06, .12], mL: [.36, -.24, .12], pL: [.17, .06, -.02], pR: [-.18, .06, .08], obj: [0, 0, 0] },
    // Suelda con todo el peso, se aparta a mirar cómo ha quedado y se seca la frente
    trabaja: p => { const f = posturas(p, 4.4, [
      [0, { giro: .3, y: -.1, pecho: [.2, .14, .1], cab: [-.3, -.2, -.06], mR: [-.46, .04, .42], mL: [.4, .1, .2], pL: [.2, .06, -.1], pR: [-.22, .06, .16] }],
      [2.2, { giro: .34, y: -.12, pecho: [.24, .16, .1], cab: [-.3, -.22, -.06], mR: [-.44, .02, .44], mL: [.42, .12, .18], pL: [.2, .06, -.1], pR: [-.22, .06, .16] }],
      [2.6, { giro: .1, y: .02, pecho: [-.12, -.14, .06], cab: [-.3, .06, .16], mR: [-.62, .3, .14], mL: [.4, -.2, .14] }],
      [3.1, { giro: .1, y: .02, pecho: [-.12, -.12, .05], cab: [-.26, .1, .18], mR: [-.62, .28, .14], mL: [.2, .5, .3] }],
      [3.7, { giro: .1, y: 0, pecho: [-.08, -.12, .05], cab: [-.26, -.06, .1], mR: [-.62, .24, .14], mL: [.04, .5, .32] }]]);
      return t => { const c = t % 4.4, k = tramo(c, .1, 2.25, .15), o = f(t); return { ...o, x: .012 * sin(t * 61) * k, mR: [o.mR[0] + .05 * sin(t * 2.6) * k, o.mR[1] + .012 * sin(t * 47) * k, o.mR[2]] }; }; },
    // Al preguntar, el brazo grande va por delante para no tapar el cartel
    vida: o => { o.mR = o.mL[1] > .5 && o.mR[1] < .2 ? [-.3, .02, .44] : [min(o.mR[0], -.52), max(o.mR[1], .06), o.mR[2]]; },
    // La chispa va en la punta de la pinza
    mueve({ h, m, t, si }) { const c = t % 4.4, g = m[0].parent; m[0].visible = si && c > .2 && c < 2.2; v.set(-.505, -.595, .02); for (let b = h.anteR; b.isBone; b = b.parent) { b.updateMatrix(); v.applyMatrix4(b.matrix); } g.position.copy(v); g.rotation.set(0, 0, t * 9 % (2 * PI)); g.scale.setScalar(.85 + .35 * abs(sin(t * 31)) + .15 * sin(t * 17)); },
  },
  glitch: {
    nombre: 'Glitch', que: 'gato holograma', mano: 'L', ancla: [.01, -.02, .42], deja: [.1, [0, .5, 0]], boya: .26, ore: .8, talle: [.22, .22], foto: 1.1,
    pose: { giro: -.1, pecho: [.02, .05, .05], cab: [-.2, .06, .12], mL: [.25, -.12, .34], mR: [-.24, -.16, .34], pL: [.13, .06, .08], pR: [-.15, .06, -.02], obj: [.35, .5, .1] },
    // Da cuartos de vuelta al cubo entre las patas; a veces la imagen salta
    trabaja: p => t => { const c = t % 1.2, n = floor(t / 1.2), g = suave(.2, .55, c) * suave(1.1, .8, c), l = n % 2 ? 1 : -1, r = t % 3.7, s = r > 3.4 && r < 3.48 ? .09 : r > 3.48 && r < 3.56 ? -.07 : 0, z = sin(t * 2.6);
      return { ...p, x: s, y: .03 * sin(t * 5.2), giro: -.1 + .12 * z, pecho: [.06, .1 * l * g, .05 * z], cab: [-.16, .12 * l * g, .14 * l * (.4 + g)], ore: [.12 + .4 * g * (l > 0), .12 + .4 * g * (l < 0)], mL: [.25 - .03 * g, -.1 + .14 * l * g, .36 + .05 * g], mR: [-.24 + .03 * g, -.1 - .14 * l * g, .36 + .05 * g], ala: [0, .3 * z], parp: 0 }; },
    vida: (o, t, v) => { o.ala = [0, .1 + .3 * v * sin(t * 3)]; },
    // La cola gira por su raíz, no por el hueso que la lleva
    mueve({ h, m, t, si, va }) { const a = -h.alaR.rotation.y; giraEn(h.alaR, [-.08, .18, -.16], [0, -.17, -.14], q.setFromEuler(e.set(.2 * a, .5 * a, a * .8 + (va ? .35 : 0)))); const c = t % 1.2, n = floor(t / 1.2) + suave(.2, .55, c), k = si ? n * PI / 2 : 0; m[0].rotation.set(0, k, 0); m[0].position.y = si ? .025 * sin(t * 5.2) : 0; },
  },
  apex: {
    nombre: 'Apex', que: 'mini mecha', mano: 'L', deja: [.05, [0, .2, 1.5]], boya: .25, ore: 0, esc: 1.08, talle: [.31, .24], foto: .3,
    pose: { giro: -.12, y: -.01, pecho: [.02, .05, .0], cab: [-.1, -.06, -.05], mL: [.3, -.06, .36], mR: [-.46, -.16, .2], pL: [.2, .06, .05], pR: [-.2, .06, -.03], obj: [.6, 0, 1.0] },
    // Tres vueltas de llave al núcleo y, ya a punto, saca pecho
    trabaja: p => t => { const c = t % 4, a = tramo(c, 0, 2.5), k = a * suave(0, .45, c % .8) * suave(.8, .55, c % .8), u = tramo(c, 2.5, 3.95, .22), z = sin(t * 26) * u;
      return { ...p, giro: -.12 + .1 * k * a, x: .006 * z, y: -.04 * a - .04 * k + .08 * u, pecho: [.08 * a + .06 * k - .2 * u, .05 - .16 * k, -.06 * k], cab: [mez(-.1, .04, a) - .22 * u, -.1 * a, -.08 * k], mL: [mez(.28 - .07 * k, .56, u), mez(.02 + .1 * k, .32, u), mez(.4, .16, u)], mR: [mez(-.3, -.56, u), mez(-.12, .32, u), mez(.32, .16, u)], obj: [mez(.6, 0, u), 0, mez(1 + .9 * k, -.2, u)], pL: [.22, .06, .06], pR: [-.22, .06, -.03], punta: .2 * u }; },
  },
  echo: {
    nombre: 'Echo', que: 'patinador LED', mano: 'L', solo: true, ore: .5, talle: [.27, .25], foto: 1.1,
    pose: { giro: .62, y: -.01, pecho: [.14, -.1, .1], cab: [-.26, -.4, -.02], mL: [.4, .2, .34], mR: [-.54, .12, -.02], pL: [.1, .06, .12], pR: [-.26, .2, -.34], punta: .35, obj: [.05, -.75, -.08] },
    // Se desliza de un pie a otro mirando el visor, pasa pantallas con el dedo y cierra con un giro
    trabaja: p => t => { const c = t % 4.6, w = sin(t * 2.73), g = suave(3.5, 4.4, c), h = tramo(c, 3.4, 4.6, .2), d = tramo(c % 1.15, .2, .9, .2) * (1 - h);
      return { ...p, x: (.07 + .08 * w) * (1 - h), y: -.03 + .03 * abs(w) + .05 * h, giro: .3 + .22 * w + 2 * PI * g, pecho: [.1, -.05, -.12 * w * (1 - h)], cab: [-.24, -.2 - .1 * w, .06 * w], ore: [.2 * w, -.2 * w], mL: [.36, .22 + .26 * h, .34 - .2 * h], mR: [mez(mez(.02, -.2, suave(.3, .8, c % 1.15)), -.44, 1 - d), .22 * d + .1 + .4 * h, mez(.02, .46, d)],
        pL: [.12 + .04 * w, .06 + .16 * max(0, -w) * (1 - h), .08 - .22 * max(0, -w)], pR: [-.12 + .04 * w, .06 + .16 * max(0, w) * (1 - h) + .22 * h, .04 - .24 * max(0, w) - .1 * h], punta: .25 * abs(w), obj: [.05, -.3 - .2 * w, -.08], parp: 0 }; },
    // Patina: empuja con un pie mientras el otro rueda
    camina: (f, prisa) => { const s = sin(f * .5), a = max(0, s), b = max(0, -s), k = .7 + .3 * prisa; return { y: -.07 + .03 * abs(s), x: .06 * s, cad: [.1 * k, .1 * s, -.1 * s], pecho: [.24 * k, -.22 * s, -.06 * s], cab: [-.5, .1 * s, .1 * s], ore: [.3 - .3 * s, .3 + .3 * s], mL: [.44, .02 + .16 * b, .1 - .34 * s], mR: [-.44, .02 + .16 * a, .1 + .34 * s], pL: [.13 + .16 * b * k, .06 + .18 * b * b, .1 - .42 * b * k], pR: [-.13 - .16 * a * k, .06 + .18 * a * a, .1 - .42 * a * k], punta: .35 * abs(s) * k, parp: .05 }; },
  },
  // La túnica llega al suelo: no anda ni se sienta, se posa
  prism: {
    nombre: 'Prism', que: 'arquitecto de datos', mano: 'L', deja: [0, [0, .4, 0]], boya: .2, ore: 0, esc: .95, talle: [.24, .24], veces: [1, 6], foto: 1.7,
    pose: { giro: -.06, pecho: [.0, .04, -.03], cab: [-.16, .1, .03], mL: [.5, .16, .24], mR: [-.4, -.06, .3], obj: [0, .1, 0] },
    // Alza el cubo, lo abre como un plano, lo repasa y lo cierra
    trabaja: p => t => { const c = t % 5, a = tramo(c, 1, 4.1, .6), z = sin(t * 1.26); return { ...p, x: .08, y: .05 + .03 * sin(t * 2.5), giro: -.06 + .12 * z, pecho: [-.04 * a, .05 * z, -.03 + .03 * z], cab: [-.16 - .12 * a, .16 + .1 * z, .03 + .05 * z], mL: [.46, .16 + .14 * a, .26], mR: [mez(-.4, -.22 + .12 * z, a), mez(-.02, .26, a), .34], obj: [0, 0, 0] }; },
    camina: (f, prisa) => ({ y: .05 + .02 * sin(f * .5), cad: [.1 * prisa, 0, .03 * sin(f * .5)], pecho: [.06 * prisa, 0, 0], cab: [-.2, .1 * sin(f * .4), 0], mL: [.44, .04 + .1 * prisa, .16], mR: [-.4, -.06, .04 - .12 * prisa], obj: [0, 0, 0] }),
    vida: (o, t, v) => { if (o.cad[0] > -1) { o.y = max(o.y, 0) + .02 * v * sin(t * 2); o.cad = [0, 0, .05 * v * sin(t * 1.4)]; } },
    // Las caras: 0 a 3, los lados; 4, la tapa, que cuelga del primero; 5, el suelo
    mueve({ m, t, si }) { const S = .13, c = t % 5, u = si ? tramo(c, 1.1, 4, .7) : 0, g = si ? t * 1.2 : .65, y = .34 + .05 * u, base = M.makeRotationFromEuler(e.set(mez(.5, .95, u), 0, 0)).multiply(N.makeRotationY(g)).setPosition(0, y, 0); m[0].matrixAutoUpdate = false; m[0].matrix.copy(base).multiply(N.makeTranslation(0, S * u * 1.1, 0));
      for (let i = 0; i < 6; i++) { const x = m[i + 1]; x.matrixAutoUpdate = false; x.matrix.copy(base).multiply(N.makeRotationY(i < 4 ? i * PI / 2 : 0)).multiply(N.makeTranslation(0, -S, S)); if (i < 5) x.matrix.multiply(N.makeRotationX(u * PI / 2)); if (i === 4) x.matrix.multiply(N.makeTranslation(0, 2 * S, 0)).multiply(N.makeRotationX(-PI / 2 * (1 - u))); if (i === 5) x.matrix.multiply(N.makeRotationX(-PI / 2)); } },
  },
});
