// Los nueve clásicos del elenco: nombre, pose, gesto y lo que lleva cada uno. Los cuerpos están en clasicos1.js y clasicos2.js; los campos se explican en elenco.js y elenco-neon.js.
import * as T from 'three';
const { sin, cos, abs, min, max, exp, PI } = Math, mez = (a, b, u) => a + (b - a) * u, suave = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const tramo = (c, a, b, r = .25) => suave(a, a + r, c) * suave(b, b - r, c), golpe = (c, a, r = .14) => max(0, 1 - abs(c - a) / r);
const q = new T.Quaternion(), r = new T.Quaternion(), s = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), e = new T.Euler(), v = new T.Vector3(), w = new T.Vector3(), d = new T.Vector3();
const gira = (x, y, z) => q.setFromEuler(e.set(x, y, z));
// Gira un hueso alrededor de un punto que no es el suyo; o y p, en reposo, desde su padre
const giraEn = (h, o, p, giro) => { h.quaternion.copy(giro); h.position.set(o[0] - p[0], o[1] - p[1], o[2] - p[2]).applyQuaternion(h.quaternion); h.position.x += p[0]; h.position.y += p[1]; h.position.z += p[2]; };
// Un aro inclinado que rueda sobre su propio eje, con un vaivén
const rueda = (x, z, a, b) => { q.setFromEuler(e.set(x, 0, z)); return r.setFromEuler(e.set(.08 * b, 0, .08 * b)).multiply(q).multiply(s.setFromAxisAngle(Y, a)).multiply(q.invert()); };
// Pone una pieza suelta en un punto de la figura, aunque cuelgue de la mano
const fija = (m, x, y, z) => { const g = m.parent; m.quaternion.copy(g.quaternion).invert(); m.position.set(x, y, z).sub(g.position).applyQuaternion(m.quaternion); };
const palma = (h, l) => { v.set(l === 'L' ? .21 : -.21, -.2, .03); for (let b = h['ante' + l]; b.isBone; b = b.parent) { b.updateMatrix(); v.applyMatrix4(b.matrix); } return v; };
// Cuánto cierra los ojos: dormido, o un pestañeo de vez en cuando
const cierra = (c, t) => max(suave(.35, .85, c.parp), 1 - abs(t % 3.9 - 3.75) / .09);
// Los ojos se achatan a su altura (y); los párpados redondos giran alrededor del ojo
const ojos = (h, c, t, y) => { const k = 1 - .9 * cierra(c, t); for (const l of 'LR') { const b = h['parp' + l]; b.rotation.x = 0; b.scale.y = k; b.position.y = .24 + (y - 1) * (1 - k); } };
const parpados = (h, c, t, l) => { const k = cierra(c, t); 'LR'.split('').forEach((n, i) => { const b = h['parp' + n], x = i ? -.15 : .15; giraEn(b, [x, .24, .23], l[i], gira(mez(-.9, .75, k), 0, 0)); b.scale.setScalar(k > .03 ? 1 : .001); }); };
const cola = (h, t, k, x = 0) => giraEn(h.alaR, [-.08, .18, -.16], [0, -.17, -.17], gira(x + .1 * k * sin(t * 1.7 + 1), .22 * k * sin(t * 1.3), .16 * k * sin(t * 2.1)));
const sentado = c => suave(-.02, -.16, c.y);

// Malabares: cada tiro del compás, a cuántos golpes vuelve a la mano. Siete normales, tres altos, y dos huecos para la vuelta
const GOLPE = .46, tiro = n => n % 12 < 7 ? 3 : n % 12 < 10 ? 5 : 0;
const manoEn = (l, u) => { const k = u < .4 ? suave(0, .4, u) : 1 - suave(.4, 1, u); return [(l ? -1 : 1) * mez(.36, .58, k), u < .4 ? .06 : .06 - .12 * sin((u - .4) / .6 * PI) + .05 * suave(.85, 1, u), mez(.38, .2, k)]; };

export const clasicos = posturas => ({
  kosmo: {
    nombre: 'Kosmo', que: 'gato astronauta', mano: 'L', deja: [.7, [0, -.5, -.05]], boya: -.1, ore: .12, esc: .95, talle: [.28, .26], foto: 3.4,
    pose: { giro: -.1, y: -.01, pecho: [.02, .04, .04], cab: [-.2, .06, -.08], mL: [.5, .0, .2], mR: [-.46, .3, .2], pL: [.2, .06, .08], pR: [-.16, .06, -.02], obj: [0, -.15, -.1] },
    // Un salto con la gravedad de la Luna, planta la bandera y saluda
    trabaja: p => posturas(p, 5, [
      [0, { mR: [-.4, .0, .3] }],
      [.45, { y: -.15, pecho: [.22, .04, 0], cab: [-.44, 0, 0], mL: [.46, .12, .2], mR: [-.44, -.16, .1], obj: [.1, -.15, -.06] }],
      [1.1, { y: .19, pecho: [-.1, .1, .1], cab: [-.4, .1, -.12], mL: [.46, .1, .2], mR: [-.52, .4, .12], pL: [.22, .34, .2], pR: [-.2, .24, -.18], punta: .7, obj: [-.12, -.15, -.16] }],
      [1.6, { y: .2, pecho: [-.06, -.1, -.08], cab: [-.4, -.1, .1], mL: [.46, .1, .2], mR: [-.52, .44, .1], pL: [.2, .3, -.14], pR: [-.2, .38, .2], punta: .6, obj: [-.1, -.15, -.04] }],
      [2.2, { y: -.11, pecho: [.16, .16, -.06], cab: [-.36, .1, 0], mL: [.42, .1, .28], mR: [.2, .02, .38], pL: [.24, .06, .1], pR: [-.2, .06, -.06], obj: [0, -.15, 0] }],
      [2.5, { y: -.13, pecho: [.18, .16, -.06], cab: [-.36, .1, 0], mL: [.42, .12, .28], mR: [.2, .04, .38], pL: [.24, .06, .1], pR: [-.2, .06, -.06], obj: [0, -.15, 0] }],
      [2.95, { y: .02, pecho: [-.1, -.04, 0], cab: [-.26, 0, .05], mL: [.5, .0, .16], mR: [-.33, .5, .3], pL: [.13, .06, .04], pR: [-.13, .06, .02] }],
      [4.4, { y: .02, pecho: [-.1, -.04, 0], cab: [-.28, .06, .08], mL: [.5, .0, .16], mR: [-.33, .52, .3], pL: [.13, .06, .04], pR: [-.13, .06, .02] }]]),
    // La tela ondea más cuanto más lejos del palo
    mueve({ h, m, t, si, va, c }) {
      ojos(h, c, t, .985); cola(h, t, c.parp > .5 ? .3 : 1, .5 * sentado(c)); const g = m[1].geometry, P = g.attributes.position, N = g.attributes.normal, f = g.userData, a = (va ? .07 : .045) * (c.parp > .5 ? .4 : 1), k = va ? 13 : 5; m[1].castShadow = true; f.z ??= Float32Array.from(P.array.filter((_, i) => i % 3 === 2));
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), l = suave(0, .18, x), u = x * 11 - t * k, n = -a * l * 11 * cos(u), z = Math.sign(f.z[i]) / Math.hypot(1, n); P.setZ(i, f.z[i] + a * l * sin(u)); N.setXYZ(i, n * z, 0, z); } P.needsUpdate = N.needsUpdate = true;
    },
  },
  michimaru: {
    nombre: 'Michimaru', que: 'samurái', mano: 'R', deja: [1.06, [.1, .3, PI - .1]], ore: .14, esc: .83, talle: [.28, .25], foto: 3.4,
    pose: { x: .13, giro: .1, y: -.02, pecho: [-.02, -.06, -.03], cab: [-.18, .06, .05], mR: [-.36, -.02, .3], mL: [.47, .04, .22], pL: [.2, .06, .06], pR: [-.19, .06, -.03], obj: [-1.0, 0, .16] },
    // Un tajo dando la vuelta entera, la hoja quieta y otra vez al hombro
    trabaja: p => { const f = posturas(p, 4.8, [
      [0, { giro: .1, y: -.08, pecho: [.08, -.1, 0], cab: [-.3, 0, 0], mR: [-.16, .12, .38], mL: [.08, .0, .38], obj: [-.3, 0, .14], pL: [.24, .06, .1], pR: [-.24, .06, -.08] }],
      [.55, { giro: .5, y: -.16, pecho: [.14, .3, .06], cab: [-.34, -.3, 0], mR: [-.3, .02, .36], mL: [-.06, -.04, .38], obj: [-.35, 0, .75], pL: [.26, .06, .12], pR: [-.26, .06, -.12] }],
      [.75, { giro: .55, y: -.17, pecho: [.14, .34, .06], cab: [-.34, -.3, 0], mR: [-.3, .02, .36], mL: [-.06, -.04, .38], obj: [-.35, 0, .8], pL: [.26, .06, .12], pR: [-.26, .06, -.12] }],
      [1.05, { y: .08, pecho: [0, -.2, -.1], cab: [-.36, 0, 0], mR: [-.48, .14, .26], mL: [.46, .2, -.02], obj: [.75, 0, .75], pL: [.2, .16, .1], pR: [-.2, .14, -.1], punta: .6 }],
      [1.45, { giro: -.15, y: -.17, pecho: [.18, -.25, -.1], cab: [-.4, .16, .06], mR: [-.4, .02, .34], mL: [.48, .2, -.06], obj: [1.0, 0, -.2], pL: [.28, .06, .2], pR: [-.27, .06, -.16] }],
      [2.2, { giro: -.15, y: -.18, pecho: [.2, -.25, -.1], cab: [-.4, .16, .06], mR: [-.4, .02, .34], mL: [.48, .22, -.06], obj: [1.05, 0, -.2], pL: [.28, .06, .2], pR: [-.27, .06, -.16] }],
      [2.9, { pecho: [-.1, -.08, -.04], cab: [-.1, .1, .06] }], [4.1, { pecho: [-.11, -.06, -.04], cab: [-.08, .16, .08] }]]);
      return t => { const o = f(t); return { ...o, giro: o.giro - 2 * PI * suave(.75, 1.3, t % 4.8) }; }; },
    // El espíritu flota aparte: no gira con él, y le da una vuelta cuando acaba. La estela sale solo con el tajo
    mueve({ h, m, t, si, va, c }) {
      ojos(h, c, t, .972); const n = t % 4.8, z = c.parp > .5, u = si ? suave(2.2, 4, n) : 0; h.gafas.rotation.set(-.05 + .03 * sin(t * 1.9) - (va ? .14 : 0), 0, .02 * sin(t * 1.4)); h.gafas.position.z = 0;
      giraEn(h.alaL, [.08, .18, -.16], [0, 0, 0], gira(0, .1 - c.giro - 2 * PI * u, 0)); h.alaL.position.y += (z ? -.16 : .05 * sin(t * 2.1)) - (sin(2 * PI * u) > 0 ? .42 : .2) * sin(2 * PI * u); const mL = suave(.2, .55, c.mL[1]); h.alaL.position.x += .1 * mL; h.alaL.position.y -= .3 * mL; h.alaL.position.z += va ? -.12 : 0;
      const k = si ? suave(.78, .95, n) * (1 - suave(1.2, 1.6, n)) : 0; m[1].visible = k > .02; m[1].scale.set(.7 + .3 * k, k, .7 + .3 * k); fija(m[1], 0, .62 + c.y, 0); m[1].scale.y = max(.02, k);
    },
  },
  // No tiene piernas: va flotando, y para sentarse se aplasta en el suelo
  glup: {
    nombre: 'Glup', que: 'burbuja', mano: 'L', deja: [.18, [0, -.35, -.05]], boya: .2, ore: 0, esc: .95, cab: .35, talle: [.47, .4], flota: .1, veces: [1, 5], foto: 2.35,
    pose: { giro: -.08, y: .14, pecho: [-.04, .04, .04], cab: [-.08, .04, .02], mL: [.62, .02, .22], mR: [-.6, -.1, .2], obj: [0, -.1, -.12] },
    // Coge aire, sopla cinco pompas por el aro y las mira subir
    trabaja: p => { const f = posturas(p, 4.6, [
      [0, { mL: [.56, -.1, .34], obj: [.05, 0, .2] }],
      [.55, { y: .2, pecho: [-.16, .02, .02], mL: [.46, -.24, .42], obj: [.1, 0, .55] }],
      [.85, { y: .22, pecho: [-.18, .02, .02], mL: [.46, -.24, .42], obj: [.1, 0, .6] }],
      [1.1, { y: .1, pecho: [.12, .02, -.02], mL: [.44, -.27, .42], mR: [-.58, .06, .1], obj: [.05, 0, .62] }],
      [2.3, { y: .1, pecho: [.1, .02, -.02], mL: [.44, -.27, .42], mR: [-.58, .1, .1], obj: [.05, 0, .62] }],
      [2.9, { y: .17, giro: .02, pecho: [-.16, .16, .08], mL: [.62, .0, .2], mR: [-.58, .36, .2] }],
      [4, { y: .16, giro: .04, pecho: [-.18, .2, .1], mL: [.62, .02, .2], mR: [-.58, .42, .2] }]]);
      return t => { const o = f(t); return { ...o, y: o.y + .025 * sin(t * 2.7) }; }; },
    camina: (f, prisa) => { const s = abs(sin(f * .5)); return { y: .1 + .16 * s, cad: [.14 * prisa, 0, .07 * sin(f * .5)], pecho: [0, 0, 0], cab: [-.08, 0, 0], mL: [.6, .04 + .2 * s, .1], mR: [-.6, .04 + .2 * s, .1], obj: [0, -.1, -.12] }; },
    vida: (o, t, k, anda) => { if (o.cad[0] < -1) o.cad = [-.5, 0, 0]; else o.cad = o.cad.map(x => x * .4); if (!anda) o.y = max(o.y, -.16); },
    // La panza respira y tiembla; las pompas nacen en el aro y siguen solas
    mueve({ h, m, t, si, c }) {
      parpados(h, c, t, [[.163, .183, .322], [-.172, .15, .332]]); const n = t % 4.6, a = c.parp > .5 ? .02 * sin(t * 1.4) : .014 * sin(t * 5.4) + (si ? .07 * tramo(n, .3, 1.15, .3) - .05 * tramo(n, 1.05, 2.5, .2) : 0), b = .09 * sentado(c); h.cadera.scale.set(1 + a + b, 1 - .6 * a - b, 1 + a + b);
      w.set(0, .49, 0).applyQuaternion(m[0].parent.quaternion).add(m[0].parent.position);
      for (let i = 0; i < 5; i++) { const x = m[i + 1], u = (n - 1.05 - .26 * i) / 2, k = suave(0, .2, u), j = suave(.08, .5, u); x.visible = si && u > 0 && u < 1; if (!x.visible) continue; const l = [.9, .5, 1.05, .6, .75][i] * k * (1 + .5 * suave(.94, 1, u)); fija(x, mez(w.x, .16, j) + (-.25 + .2 * ((i * 3) % 5)) * u + .03 * sin(t * 3 + i * 2), mez(w.y, .8, j) + (.95 + .1 * ((i * 2) % 5)) * u, mez(w.z, .5, j) + .1 * k); x.scale.set(l * (1 + .07 * sin(t * 9 + i)), l * (1 - .07 * sin(t * 9 + i)), l); }
    },
  },
  bravo: {
    nombre: 'Bravo', que: 'maestro de ceremonias', mano: 'R', deja: [.45, [-.08, 0, .1]], boya: .1, ore: 0, esc: .91, talle: [.28, .25], foto: 3.15,
    pose: { x: .12, giro: .1, y: 0, pecho: [-.04, -.08, .06], cab: [-.3, .08, -.08], mR: [-.46, .2, .24], mL: [.56, .08, .2], pL: [.12, .06, .12], pR: [-.14, .06, -.04], obj: [.1, 0, .06] },
    // Voltea el bastón, coge impulso y «¡tachán!»: brazos abiertos y el sombrero por los aires
    trabaja: p => { const f = posturas(p, 4.8, [
      [0, { mR: [-.42, .14, .34] }],
      [.4, { giro: .2, pecho: [-.02, -.16, .1], cab: [-.24, .2, -.12], mR: [-.44, .16, .36], mL: [.36, -.14, .16], obj: [.1, 0, 0] }],
      [1.7, { giro: .2, pecho: [-.02, -.18, .1], cab: [-.24, .22, -.12], mR: [-.44, .18, .36], mL: [.36, -.14, .16], obj: [.1, 0, 0] }],
      [2.3, { giro: 0, y: -.14, pecho: [.26, 0, 0], cab: [-.44, 0, 0], mR: [-.24, .06, .42], mL: [.22, -.04, .42], obj: [0, 0, -.35], pL: [.16, .06, .06], pR: [-.16, .06, .02] }],
      [2.65, { giro: 0, y: .05, pecho: [-.16, 0, 0], cab: [-.36, 0, 0], mR: [-.46, .48, .18], mL: [.54, .52, .16], obj: [0, 0, .06], pL: [.22, .06, .1], pR: [-.2, .06, -.02], punta: .3 }],
      [4, { giro: 0, y: .03, pecho: [-.16, 0, .04], cab: [-.36, 0, .06], mR: [-.48, .44, .18], mL: [.56, .48, .16], obj: [0, 0, .1], pL: [.22, .06, .1], pR: [-.2, .06, -.02] }]]);
      return t => { const o = f(t), n = t % 4.8; return { ...o, y: o.y + .035 * abs(sin(t * 6)) * tramo(n, .3, 1.8) }; }; },
    // Los faldones cuelgan de la espalda; sentado, quedan tendidos detrás
    mueve({ h, m, t, si, va, c }) {
      parpados(h, c, t, [[.092, .37, .145], [-.092, .37, .145]]); const n = t % 4.8, u = si ? min(1, max(0, (n - 2.6) / 1.05)) : 0, a = .5 * sentado(c) * 2.2 + (va ? .35 : .05) + .1 * sin(t * 3.1);
      for (const l of [1, -1]) giraEn(l > 0 ? h.alaL : h.alaR, [.08 * l, .18, -.16], [.09 * l, -.02, -.12], gira(a + (va ? .12 * sin(t * 9 + l) : 0), 0, .05 * l * sin(t * 2.3)));
      m[0].rotation.z = si ? 4 * PI * suave(.45, 1.75, n) : 0; h.gafas.rotation.set(.5 * sin(PI * 2 * u) * (1 - u), 2 * PI * suave(0, 1, u), 0); h.gafas.position.y = .21 + 1.8 * u * (1 - u) + .02 * abs(sin(t * 6)) * (si ? 1 : 0) * (1 - suave(0, .1, u));
    },
  },
  ember: {
    nombre: 'Ember Mage', que: 'mago de fuego', mano: 'L', deja: [.03, [0, 0, 0]], boya: .2, ore: 0, esc: .88, talle: [.29, .28], veces: [1, 9], foto: 3.05,
    pose: { giro: -.12, pecho: [.02, .04, .0], cab: [-.18, .1, -.04], mL: [.5, .16, .26], mR: [-.46, -.02, .24], pL: [.13, .06, .04], pR: [-.13, .06, .02], obj: [0, .1, -.05] },
    // Aviva la llama con la otra mano y la suelta de golpe hacia arriba
    trabaja: p => { const f = posturas(p, 4.6, [
      [0, { mL: [.38, .04, .38], mR: [-.2, .12, .36] }],
      [.5, { giro: -.02, y: -.03, pecho: [.1, .06, -.04], cab: [-.24, .24, -.06], mL: [.34, .0, .42], mR: [-.06, .16, .42] }],
      [2, { giro: -.02, y: -.05, pecho: [.12, .06, -.04], cab: [-.24, .24, -.06], mL: [.34, .0, .42], mR: [-.06, .18, .42] }],
      [2.4, { giro: 0, y: -.12, pecho: [.24, 0, 0], cab: [-.36, .1, 0], mL: [.36, -.1, .4], mR: [-.24, -.08, .4] }],
      [2.72, { giro: -.1, y: .08, pecho: [-.18, .12, .04], cab: [-.38, .12, -.04], mL: [.46, .56, .2], mR: [-.52, .3, .12], punta: .4 }],
      [3.7, { giro: -.1, y: .04, pecho: [-.16, .12, .04], cab: [-.38, .12, -.04], mL: [.47, .52, .2], mR: [-.54, .26, .12] }]]);
      return t => { const o = f(t), k = tramo(t % 4.6, .3, 2.3); return { ...o, mR: [o.mR[0] + .12 * sin(t * 7) * k, o.mR[1] + .07 * cos(t * 7) * k, o.mR[2]] }; }; },
    // La llama baila sobre la palma; las chispas suben despacio y con el fogonazo salen de ella
    mueve({ h, m, t, si, c }) {
      ojos(h, c, t, .995); const n = t % 4.6, z = c.parp > .5, u = si ? min(1, max(0, (n - 2.62) / 1.5)) : 0, b = u && (1 - u) ** 2, k = (z ? .62 : 1) + (si ? .3 * tramo(n, .3, 2.7, .8) : 0) + .8 * b;
      m[0].rotation.y = t * 1.7; m[0].scale.set(k * (1 + .05 * sin(t * 13)), k * (1 + .1 * sin(t * 17) + .06 * sin(t * 7.3) + .35 * b), k * (1 + .05 * cos(t * 13)));
      for (let i = 0; i < 9; i++) { const x = m[i + 1], [X, W, Z] = [[.24, .5, .05], [-.26, .42, .08], [.16, .78, -.05], [-.2, .72, 0], [-1.05, .35, .1], [-1.12, .66, 0], [-.94, .9, -.1], [.3, .16, .1], [-.05, .95, .02]][i], j = (t * .45 + i * .37) % 1, l = u > 0 && u < 1 ? 1 : 0, a = i / 9 * 2 * PI, o = 1 - (1 - u) ** 3; x.visible = !z;
        x.position.set(l ? .55 * o * cos(a) : X + .03 * sin(t * 3 + i), l ? .3 + (.35 + .1 * (i % 3)) * o - .25 * u * u : W - .1 + .26 * j, l ? .4 * o * sin(a) : Z); x.rotation.y = t * 4 + i; x.scale.setScalar(l ? 1.5 * (1 - u) + .01 : (.5 + .5 * (i % 2)) * 1.3 * sin(PI * j) + .01); }
    },
  },
  scout: {
    nombre: 'Forest Scout', que: 'explorador del bosque', mano: 'L', deja: [.6, [0, .5, -.12]], ore: .12, boya: .1, esc: .95, talle: [.27, .25], veces: [1, 2, 1], foto: 2.2,
    pose: { giro: -.1, y: -.05, pecho: [.02, .3, .04], cab: [-.18, .16, .04], mL: [.6, .1, .18], mR: [.1, .04, .3], pL: [.27, .06, .12], pR: [-.23, .06, -.1], obj: [0, .12, .1] },
    // Saca una flecha de la espalda, tensa, apunta y suelta
    trabaja: p => posturas(p, 4.2, [
      [0, { pecho: [0, .1, .1], cab: [-.24, .1, .06], mL: [.5, -.08, .26], mR: [-.3, .44, .0] }],
      [.4, { pecho: [0, .06, .12], cab: [-.24, .06, .08], mL: [.5, -.08, .26], mR: [-.26, .54, -.08] }],
      [1, { pecho: [.06, .3, 0], cab: [-.24, .26, 0], mL: [.56, .06, .24], mR: [.42, .08, .3] }],
      [1.15, { pecho: [.06, .3, 0], cab: [-.24, .26, 0], mL: [.57, .07, .22], mR: [.4, .08, .3] }],
      [1.8, { y: -.08 }], [2.6, { y: -.09, pecho: [.02, .32, .05], mR: [.07, .05, .29] }],
      [2.72, { x: -.02, y: -.05, pecho: [-.06, .24, .1], cab: [-.22, .2, .06], mL: [.61, .14, .16], mR: [-.18, .12, .16], obj: [0, .12, -.12] }],
      [3.4, { y: -.02, pecho: [-.08, .2, .1], cab: [-.34, .3, .08], mL: [.58, .1, .18], mR: [-.3, .02, .16], obj: [0, .12, 0] }]]),
    // La cuerda va de punta a punta del arco pasando por los dedos; m: arco, dos medias cuerdas y flecha, en ese orden
    mueve({ h, m, t, si, c }) {
      ojos(h, c, t, .995); const n = t % 4.2, g = m[0].parent, tensa = si && n > 1.1 && n < 2.64, f = n - 2.64, vibra = si && f > 0 && f < .5 ? .04 * sin(f * 70) * exp(-f * 9) : 0;
      palma(h, 'R'); if (tensa || n < 1.1) w.copy(v).sub(g.position).applyQuaternion(q.copy(g.quaternion).invert()); if (!tensa) { d.copy(w); w.set(-.08 + vibra, 0, 0); } else d.copy(w);
      for (const i of [1, 2]) { const x = m[i]; v.set(-.08, i > 1 ? .6 : -.6, 0).sub(w); x.position.copy(w); x.scale.set(1, v.length(), 1); x.quaternion.setFromUnitVectors(Y, v.normalize()); }
      const x = m[3], u = suave(.55, 1, n); x.visible = si && (n > .4 && n < 1.1 || tensa || f > 0 && f < .2); x.scale.setScalar(f > 0 ? max(.01, 1 - f * 4) : suave(.38, .55, n));
      if (f > 0) { x.position.set(-.08 + 3.4 * f, 0, 0); x.quaternion.identity(); } else { x.position.copy(d); v.set(.045, 0, 0).sub(d).normalize(); v.lerp(w.set(.25, .95, .1), 1 - u).normalize(); x.quaternion.setFromUnitVectors(w.set(1, 0, 0), v); }
    },
  },
  frost: {
    nombre: 'Frost Wanderer', que: 'caminante del hielo', mano: 'L', deja: [.62, [-.04, .3, -.12]], ore: 0, esc: .95, talle: [.33, .3], veces: [1, 1, 4], foto: 2.1,
    pose: { giro: -.08, y: -.01, pecho: [.08, .04, .03], cab: [-.24, .0, -.04], mL: [.5, .04, .22], mR: [-.4, -.1, .24], pL: [.16, .06, .1], pR: [-.15, .06, -.04], obj: [.04, .1, -.1] },
    // Levanta el báculo, golpea el suelo y brota una corona de hielo
    trabaja: p => posturas(p, 4.8, [
      [0, {}], [.55, { y: .06, pecho: [-.12, .06, .06], cab: [-.36, .06, -.02], mL: [.48, .32, .24], mR: [-.48, .16, .2], obj: [-.04, .1, -.08], punta: .3 }],
      [1, { y: .08, pecho: [-.14, .06, .06], cab: [-.38, .06, -.02], mL: [.48, .35, .22], mR: [-.48, .2, .18], obj: [-.05, .1, -.08], punta: .4 }],
      [1.16, { y: -.13, pecho: [.18, .0, -.02], cab: [-.4, 0, 0], mL: [.48, .1, .3], mR: [-.5, -.04, .08], obj: [.02, .1, 0], pL: [.2, .06, .12], pR: [-.2, .06, -.08] }],
      [1.9, { y: -.12, pecho: [.16, .0, -.02], cab: [-.38, 0, 0], mL: [.48, .1, .3], mR: [-.5, .0, .1], obj: [.02, .1, 0], pL: [.2, .06, .12], pR: [-.2, .06, -.08] }],
      [2.6, { pecho: [-.04, .0, .02], cab: [-.24, -.16, .04], mR: [-.42, .2, .36] }], [3.7, { pecho: [-.04, .0, .02], cab: [-.24, -.2, .06], mR: [-.42, .26, .36] }]]),
    // El hielo sale del suelo, no de la mano; los copos rondan el cristal y saltan con el golpe
    mueve({ h, m, t, si, c }) {
      ojos(h, c, t, .995); const n = t % 4.8, k = si ? suave(1.13, 1.32, n) * (1 - suave(3.5, 4.5, n)) : 0, b = si ? golpe(n, 1.38, .3) : 0; m[1].visible = k > .02; fija(m[1], 0, 0, 0); m[1].scale.set(.8 + .2 * k, max(.02, k * (1 + .35 * b)), .8 + .2 * k);
      for (let i = 0; i < 4; i++) { const x = m[i + 2], a = t * 1.1 + i * PI / 2, l = .2 + .04 * (i % 2) + .3 * b; x.visible = c.parp < .5; x.position.set(l * sin(a), 1.12 + .13 * sin(t * 1.6 + i * 2) + .12 * (i % 2) + .16 * b, l * cos(a)); x.rotation.y = t * 3; x.scale.setScalar(.7 + .3 * sin(t * 4 + i * 2) + .6 * b); }
    },
  },
  // En loto y sin tocar el suelo; los aros y las rocas van con él a todas partes
  meowatar: {
    nombre: 'Meowatar', que: 'gato que levita', mano: 'L', ancla: [0, .1, .02], ore: .4, esc: .87, cab: .5, flota: .12, veces: [1, 1, 4, 5], foto: 1.1,
    pose: { x: .06, giro: -.06, y: .16, pecho: [-.02, .02, 0], cab: [-.1, .04, .04], mL: [.4, -.16, .3], mR: [-.4, -.16, .3], obj: [0, 0, 0] },
    // Dirige las rocas: con una pata, con la otra y, con las dos, les da una vuelta entera
    trabaja: p => { const f = posturas(p, 6, [
      [0, {}], [.7, { giro: -.02, pecho: [-.02, .1, .12], cab: [-.16, .2, -.06], mL: [.44, .34, .3], y: .18 }], [1.5, { giro: -.02, pecho: [-.02, .1, .12], cab: [-.16, .2, -.06], mL: [.46, .4, .3], y: .19 }],
      [2.2, { giro: -.1, pecho: [-.02, -.1, -.12], cab: [-.16, -.2, .1], mR: [-.44, .34, .3], y: .18 }], [3, { giro: -.1, pecho: [-.02, -.1, -.12], cab: [-.16, -.2, .1], mR: [-.46, .4, .3], y: .19 }],
      [3.6, { pecho: [.08, 0, 0], cab: [-.16, 0, 0], mL: [.24, -.02, .38], mR: [-.24, -.02, .38], y: .1 }], [4.1, { pecho: [-.12, 0, 0], cab: [-.24, 0, 0], mL: [.46, .42, .24], mR: [-.46, .42, .24], y: .24 }], [5.2, { pecho: [-.12, 0, 0], cab: [-.24, 0, 0], mL: [.48, .38, .24], mR: [-.48, .38, .24], y: .24 }]]);
      return t => { const o = f(t); return { ...o, y: o.y + .03 * sin(t * 1.9) }; }; },
    camina: (f, prisa) => ({ y: .3 + .04 * sin(f * .5), cad: [.16 + .2 * prisa, 0, .06 * sin(f * .5)], pecho: [0, 0, 0], cab: [-.24, .1 * sin(f * .4), 0], mL: [.42, -.1, .16], mR: [-.42, -.1, .16], obj: [0, 0, 0] }),
    vida: (o, t, k, anda) => { if (o.cad[0] < -1) o.cad = [-.35, 0, 0]; o.coge = 1; if (!anda) o.y = max(o.y, o.parp > .8 ? -.19 : .16); },
    mueve({ h, m, t, si, va, c }) {
      ojos(h, c, t, .985); const z = suave(.4, .95, c.parp) * suave(.1, -.1, c.y), n = t % 6; cola(h, t, 1 - .7 * z); m[0].parent.rotation.set(0, 0, 0);
      // Dormido en la caja, los aros se tienden en el suelo a su alrededor
      [[.34, -.36, t * 1.3 + (si ? 2 * PI * suave(3.9, 5.3, n) : 0), .05], [.3, .42, 0, .1]].forEach(([X, Z, a, y], i) => { const x = m[i]; x.quaternion.copy(rueda(X, Z, z ? 0 : a, (1 - z) * sin(t * 1.1 + i))).slerp(s.setFromEuler(e.set(X, 0, Z)).invert(), z); x.position.set(0, z * (y - m[0].parent.position.y), 0); x.scale.setScalar(1 - .14 * z); });
      const izq = si ? tramo(n, .3, 1.9, .5) : 0, der = si ? tramo(n, 1.8, 3.4, .5) : 0, vuelta = si ? 2 * PI * suave(3.9, 5.4, n) : 0;
      for (let i = 0; i < 9; i++) { const x = m[i + 2], [X, W, Z] = [[.8, .3, .12], [.74, 1.04, -.1], [-.72, .94, -.05], [-.58, .28, .3], [.92, .72, .0], [.5, 1.36, -.2], [-.5, 1.3, -.2], [-.8, .64, .1], [.1, .1, .55]][i], a = Math.atan2(Z, X) + vuelta, l = Math.hypot(X, Z), s = (X > 0 ? izq : der) * .2, g = i < 4 ? .15 : .06;
        fija(x, l * cos(a) * (1 - .18 * z), mez(mez(W, .2, vuelta ? suave(0, .5, sin(a)) : 0) + c.y - .2 + s + .05 * sin(t * 1.5 + i * 1.9), g + (i % 4 === 1 || i % 4 === 2 ? .02 : 0), z), l * sin(a) - (vuelta ? .16 * abs(sin(vuelta / 2)) : 0) - .1 * z * (i % 2)); x.quaternion.multiply(gira(t * .3 * (1 - z) + i, t * .4 * (1 - z) + i * 2, 0)); }
    },
  },
  rombo: {
    nombre: 'Rombo', que: 'bufón geométrico', mano: 'L', deja: [0, [0, .3, 0]], boya: .2, ore: .2, esc: .93, talle: [.27, .24], foto: 1.5,
    pose: { giro: .04, y: .02, pecho: [0, -.02, -.06], cab: [-.1, .05, .1], mL: [.5, .06, .2], mR: [-.5, .06, .2], pL: [.16, .06, .08], pR: [-.2, .2, .06], punta: .2, obj: [0, 0, 0] },
    // Tres piezas en cascada; cada doce golpes las tira altas y gira sobre un pie
    trabaja: p => t => { const n = t / GOLPE, c = n % 12, a = suave(8.9, 9.3, c) * suave(12, 11.4, c), s = sin(n * PI), g = suave(9.3, 10.9, c);
      return { ...p, giro: .04 + 2 * PI * g, x: .03 * s, y: -.02 + .04 * abs(s) + .06 * a, pecho: [-.04 - .06 * a, 0, -.05 * s], cab: [-.2 - .16 * a, .1 * s, .08 * s], ore: [.3 * s, -.3 * s], mL: manoEn(0, n / 2 % 1).map((x, i) => mez(x, [.4, .3, .16][i], a)), mR: manoEn(1, (n + 1) / 2 % 1).map((x, i) => mez(x, [-.4, .3, .16][i], a)), pL: [.15, .06 + .08 * max(0, s) * (1 - a), .06], pR: [-.16, .06 + .08 * max(0, -s) * (1 - a) + .2 * a, .02 - .1 * a], punta: .3 * a }; },
    // Cada pieza, en la mano o por el aire según el compás; si no trabaja, van las tres apiladas
    mueve({ h, m, t, si, c }) {
      ojos(h, c, t, 1.07); h.gafas.rotation.set(0, 0, .1 * c.ore[0]); const L = [[0, .09, 0], [.0, .47, 0], [0, .27, 0]];
      if (!si) return m.forEach((x, i) => { x.position.set(...(c.coge < .5 && i === 1 ? [.13, .1, .17] : L[i])); x.rotation.set(0, i * .5, 0); });
      const D = 1.2, n = t / GOLPE - .19; m.forEach((x, i) => {
        let k = i, u = n % 36 + 36; while (k + tiro(k) <= u) k += tiro(k); const j = k + tiro(k), a = u - k, f = tiro(k) - D, en = (l, y) => { v.set(...manoEn(l, y)); v.y += .13; v.applyMatrix4(h.pecho.matrix).applyMatrix4(h.cadera.matrix); v.y += .13; return v; }; h.pecho.updateMatrix(); h.cadera.updateMatrix();
        if (a < f) { const y = a / f; w.copy(en(k % 2, 0)); en(j % 2, .4); w.lerp(v, suave(.22, .78, y)); w.y += (f > 3 ? 5.6 : 4.3) * y * (1 - y); if (k % 12 > 6) w.applyAxisAngle(Y, .04 - c.giro); } else { const l = j % 2; v.set(...c[l ? 'mR' : 'mL']); v.y += .13; w.copy(v.applyMatrix4(h.pecho.matrix).applyMatrix4(h.cadera.matrix)); w.y += .13; }
        fija(x, w.x, w.y, w.z); x.quaternion.multiply(gira(u * .9 + i, u * .7, 0)); });
    },
  },
});
