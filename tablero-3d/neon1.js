// Los neón 1 a 5. Misma forma que cuerpos1.js: cada función devuelve el cuerpo (t) y lo que lleva (objeto; una lista si tiene partes que se mueven).
import { T, campoSuelto, caja, gira, curva, en, esp, LADOS, S1, S2, S3, elip, cono, une, lim, rampa, col, suave, mez, hypot } from './escultor.js';
import { M, Neon, suelto, late, mano, ojos, aro } from './neon.js';
const { max, abs, sin, cos, PI, atan2 } = Math;

/* 1 · VEKTOR, corredor: casco de contrarreloj con la cola al viento y visor en uve */
export function vektor(A) {
  const t = new Neon(A);
  const f = t.capa(M.goma, [.42, 0], (pon, par) => {
    pon('cadera', .05, elip([0, .37, 0], [.155, .12, .13])); pon('pecho', .06, elip([0, .56, 0], [.18, .17, .14])); pon('pecho', .04, cono([0, .7, 0], [0, .82, .02], .085, .08));
    par('brazo', .04, s => cono(esp(S1, s), esp(S2, s), .078, .06)); par('ante', .03, s => cono(esp(S2, s), esp(S3, s), .058, .056)); mano(par, .95);
    par('muslo', .05, s => cono([.105 * s, .33, 0], [.125 * s, .19, .03], .105, .078)); par('tibia', .03, s => cono([.125 * s, .19, .03], [.13 * s, .07, 0], .076, .06));
  });
  // Chaleco corto cortado en uve, hombreras y perneras
  const g = t.capa((x, y, z, n, l) => rampa(y > .3 && abs(x) < .43 ? M.grafito : M.loza, l + .04), [.3, 0], (pon, par, menos) => {
    pon('pecho', .015, (x, y, z) => max(elip([0, .6, .01], [.215, .17, .175])(x, y, z), .475 + .42 * abs(x) - y, y - .735));
    par('brazo', .02, s => elip([.255 * s, .675, 0], [.105, .085, .115])); par('brazo', .012, s => curva([[.27 * s, .7, -.02], [.36 * s, .76, -.09], [.42 * s, .84, -.2]], [.06, .04, .003], 8));
    par('ante', .012, s => cono([.45 * s, .385, .0], [.55 * s, .28, .015], .074, .082)); par('ante', .01, s => curva([[.5 * s, .37, -.05], [.44 * s, .46, -.1], [.38 * s, .56, -.13]], [.045, .03, .003], 8));
    par('tibia', .012, s => cono([.125 * s, .19, .035], [.132 * s, .09, .005], .086, .096)); par('pie', .015, s => cono([.135 * s, .05, -.03], [.15 * s, .045, .15], .07, .064)); par('tibia', .01, s => curva([[.13 * s, .12, -.06], [.135 * s, .17, -.17], [.14 * s, .26, -.27]], [.055, .036, .003], 8));
    menos(caja([0, .66, .2], [.004, .2, .1], .002));
  }, { c: .85 });
  // Casco: gota tumbada, con cresta que sigue hacia atrás
  const cresta = curva([[0, 1.03, -.05], [0, 1.03, -.26], [0, .98, -.42], [0, .9, -.56]], [.2, .14, .075, .004], 12), casco = (x, y, z) => { let d = une(elip([0, .985, .05], [.232, .205, .235])(x, y, z), cresta(x, y, z), .07); return une(d, elip([0, .87, .11], [.15, .1, .15])(x, y, z), .05); };
  t.capa(M.loza, [.2, 0], (pon) => { pon('cabeza', .02, casco); for (const s of [1, -1]) pon('cabeza', .02, curva([[.17 * s, .99, .0], [.26 * s, 1.09, -.12], [.33 * s, 1.24, -.27]], [.095, .06, .004], 10)); }, { c: .85 });
  t.placa([[.16, 1.15], [.02, 1.2], [-.3, 1.25], [-.27, 1.12], [-.3, 1.0], [0, 1.1]].reverse(), .035, 'cabeza', M.grafito, en(0, 0, 0, [0, -PI / 2, 0]), [.3, 0], .012); t.led([[0, 1.17, .15], [0, 1.225, .02], [0, 1.275, -.31]], 'cabeza', .021, { k: .7 });
  // Pantalla negra que rodea la cara y la uve encendida
  const pant = (x, y, z) => max(casco(x, y, z) - .014, abs(y - .945 - .34 * abs(x)) - .1 + .12 * abs(x), .02 - z); t.capa(M.goma, [.08, 0], (pon) => pon('cabeza', .01, pant), { c: .7, caja: [-.4, .75, -.1, .4, 1.25, .45] });
  t.led([[-.235, 1.05, .1], [-.12, .98, .3], [0, .92, .4], [.12, .98, .3], [.235, 1.05, .1]], 'cabeza', .034, { f: pant, k: .75 });
  for (const s of [1, -1]) t.led([[.19 * s, 1.1, .1], [.25 * s, 1.14, -.08], [.32 * s, 1.26, -.24]], 'cabeza', .015, { f: casco, curvo: 1 });
  // Trazos del traje
  t.led([[-.185, .6, .16], [0, .5, .22], [.185, .6, .16]], 'pecho', .02, { f: g }); t.led([[-.11, .68, .2], [0, .62, .22], [.11, .68, .2]], 'pecho', .013, { f: g });
  LADOS.forEach(([s, l]) => { t.led([[.24 * s, .76, .06], [.32 * s, .74, -.03], [.4 * s, .8, -.15]], 'brazo' + l, .014, { f: g, curvo: 1 }); t.led([[.46 * s, .42, .08], [.56 * s, .31, .1]], 'ante' + l, .015, { f: g }); t.led([[.13 * s, .23, .14], [.13 * s, .12, .12]], 'tibia' + l, .016, { f: g }); t.led([[.075 * s, .02, .12], [.15 * s, .02, .22], [.21 * s, .02, .1], [.2 * s, .02, -.04]], 'pie' + l, .014, { f: g, curvo: 1 }); });
  // Disco de tres palas: hueco en el centro, se coge por una muesca
  const disco = suelto(A, o => {
    const c = [0, .3, 0], tr = 2 * PI / 3, ang = (x, y) => { const a = atan2(x - c[0], -(y - c[1])); return abs(((a + tr / 2) % tr + tr) % tr - tr / 2); }, ro = (x, y) => hypot(x - c[0], y - c[1]);
    campoSuelto(o, (x, y, z) => { const r = ro(x, y), a = ang(x, y); return max(abs(r - .215) - .085, abs(z) - .034 + .1 * abs(r - .2), (a < .1 ? r - .235 : -9)) * .9; }, M.grafito, [.25, 0], [-.34, -.05, -.06, .34, .64, .06], .7);
    for (let i = 0; i < 3; i++) { const a0 = i * tr + .13, a1 = (i + 1) * tr - .13, arco = (r, z) => Array.from({ length: 13 }, (_, k) => { const a = mez(a0, a1, k / 12); return [c[0] + r * sin(a), c[1] - r * cos(a), z]; }); o.led(arco(.3, 0), '', .026, { curvo: 1, k: .75 }); for (const z of [.03, -.03]) o.led(arco(.17, z), '', .013, { curvo: 1 }); }
  });
  return { t: t.derrama(), objeto: disco };
}

/* 2 · PULSE, netrunner: chaqueta acolchada de cuello altísimo y mechón al viento */
export function pulse(A) {
  const t = new Neon(A), plano = (y, p = .085) => .013 * cos(y / p * 2 * PI);
  t.capa(M.goma, [.6, 0], (pon, par) => { pon('cadera', .05, elip([0, .35, 0], [.16, .13, .13])); par('muslo', .04, s => cono([.1 * s, .32, 0], [.12 * s, .19, .03], .09, .068)); par('tibia', .03, s => cono([.12 * s, .19, .03], [.13 * s, .07, 0], .066, .06)); });
  // Botas de plataforma
  t.capa(M.loza, [.4, 0], (pon, par) => { par('pie', .02, s => cono([.135 * s, .075, -.02], [.155 * s, .065, .13], .078, .074)); par('tibia', .02, s => cono([.13 * s, .19, .02], [.133 * s, .1, .0], .085, .09)); });
  t.capa(M.goma, [.7, 0], (pon, par) => par('pie', .01, s => caja([.148 * s, .025, .055], [.085, .026, .155], .02)));
  LADOS.forEach(([s, l]) => t.led(aro(1, 14, a => [(.148 + .09 * sin(a)) * s, .05, .055 + .16 * cos(a)]), 'pie' + l, .012, { cierra: 1, n: 1 }));
  // Chaqueta: abombada, abierta por delante
  const f = t.capa(M.grafito, [.38, 0], (pon, par, menos) => {
    pon('pecho', .04, (x, y, z) => max(elip([0, .56, -.005], [.265, .235, .215])(x, y, z) - plano(y), .4 - y)); par('brazo', .04, s => (x, y, z) => cono(esp(S1, s), esp([.4, .43, 0], s), .115, .115)(x, y, z) - plano(abs(x) - y, .11)); par('ante', .03, s => (x, y, z) => cono(esp([.4, .43, 0], s), esp([.52, .31, .01], s), .115, .1)(x, y, z) - plano(abs(x) - y, .11));
    menos((x, y, z) => max(abs(x) - .03 - .12 * suave(.5, .74, y), -z + .05));
  }, { c: .9 });
  t.capa(M.loza, [.7, 0], (pon) => pon('pecho', .02, elip([0, .55, 0], [.2, .2, .16])));
  t.capa(M.piel2, [.6, 0], (pon, par) => { mano(par, .92); pon('cabeza', .05, cono([0, .72, 0], [0, .84, .02], .07, .07)); });
  // Cuello: embudo que envuelve la cara, más alto por detrás
  const R0 = (y, a) => mez(.17, .335, suave(.68, 1.06, y)), alto = a => .99 + .1 * suave(.8, 2.6, abs(a)) - .1 * suave(.95, .55, abs(a)), cuello = (x, y, z) => { const r = hypot(x, z + .02), a = atan2(x, z + .02); return max(abs(r - R0(y, a)) - .024, y - alto(a), .68 - y, (.52 - abs(a)) * r) * .75; };
  const k = t.capa(M.grafito, [.35, 0], (pon) => pon('pecho', .02, cuello), { c: .85 });
  const borde = []; for (let i = 0; i <= 26; i++) { const a = mez(.6, 2 * PI - .6, i / 26), b = a > PI ? a - 2 * PI : a, y = alto(b); borde.push([R0(y, b) * sin(a), y + .008, R0(y, b) * cos(a) - .02]); } t.led([[.12, .7, .16], ...borde, [-.12, .7, .16]], 'pecho', .026, { k: .7, n: 2 });
  // Forro encendido por dentro: la cara recibe la luz
  t.capa((x, y, z, n, l) => rampa(A, .3 + .5 * suave(.74, 1.02, y)), [.5, .55], (pon) => pon('pecho', .01, (x, y, z) => { const r = hypot(x, z + .02), a = atan2(x, z + .02); return max(abs(r - R0(y, a) + .03) - .012, y - alto(a) + .03, .7 - y, (.6 - abs(a)) * r) * .75; }), { c: .85 });
  for (const s of [1, -1]) { t.led([[.05 * s, .7, .25], [.035 * s, .5, .25], [.035 * s, .4, .22]], 'pecho', .014, { f }); }
  LADOS.forEach(([s, l]) => { t.led(aro(.1, 14, a => { const u = [.707 * s, -.707, 0], v = [.707 * s, .707, 0]; return [.52 * s + .11 * cos(a) * v[0], .31 + .11 * cos(a) * v[1], .01 + .11 * sin(a)]; }), 'ante' + l, .017, { cierra: 1, n: 1 }); t.led([[.2 * s, .8, .0], [.3 * s, .7, .06], [.4 * s, .57, .06]], 'brazo' + l, .016, { f, curvo: 1 }); });
  // Cara y pelo platino: rapado a un lado, ola al otro
  t.capa(M.piel2, [.55, 0], (pon) => { pon('cabeza', .05, elip([0, .98, .03], [.2, .195, .19])); pon('cabeza', .03, elip([0, .9, .1], [.13, .09, .12])); pon('cabeza', .02, elip([0, .935, .225], [.022, .022, .022])); });
  t.capa(M.pelo, [.8, 0], (pon) => pon('cabeza', .02, (x, y, z) => max(elip([0, 1.0, .01], [.213, .2, .2])(x, y, z), 1.0 - y + .5 * max(0, z - .02) - .35 * max(0, -z))));
  t.capa((x, y, z, n, l) => rampa(M.loza, l + .06 + .1 * sin(x * 50 + y * 34)).lerp(rampa(A, l + .2), suave(.16, .4, x)), [.45, .06], (pon) => { pon('cabeza', .045, curva([[-.13, 1.13, .06], [-.02, 1.27, .1], [.14, 1.27, .12], [.27, 1.16, .13], [.33, 1.02, .12]], [.09, .13, .115, .075, .004], 14)); pon('cabeza', .04, curva([[-.1, 1.13, -.08], [.02, 1.26, -.06], [.18, 1.24, -.04], [.3, 1.13, -.04], [.38, 1.05, .0]], [.09, .12, .1, .06, .004], 14)); pon('cabeza', .03, curva([[-.12, 1.14, .1], [-.04, 1.3, .17], [.06, 1.4, .18], [.17, 1.42, .14]], [.07, .07, .05, .003], 10)); }, { c: .85 });
  ojos(t, .078, .975, .2, .042); for (const s of [1, -1]) { t.tubo([[.04 * s, 1.045, .217], [.085 * s, 1.058, .205], [.125 * s, 1.045, .18]], .009, 'cabeza', M.pelo[1], [.8, 0]); }
  t.tubo([[-.03, .875, .218], [.01, .87, .222], [.04, .88, .216]], .008, 'cabeza', '#3a1410', [.7, 0]); t.led([[-.17, .95, .15], [-.1, .925, .21], [-.055, .925, .225]], 'cabeza', .009);
  // Teclado holográfico: tres filas en arco
  const teclas = suelto(A, o => {
    for (let j = 0; j < 3; j++) { const r = .44 - j * .085, n = 9 - j; for (let i = 0; i < n; i++) { const a = mez(-.78, .78, i / (n - 1)), on = (i * 7 + j * 5) % 6 === 0; o.brilla(new T.BoxGeometry(.064, .02, .058), '', on ? '#ffffff' : (i + j) % 3 ? A[3] : A[2], en(r * sin(a), .03 * j, r * cos(a) - .32, [-.1, a, 0]), [.3, on ? late(i * 3 + j, .5) : .9]); } }
    const arco = (r, y) => Array.from({ length: 15 }, (_, i) => { const a = mez(-.92, .92, i / 14); return [r * sin(a), y, r * cos(a) - .32]; }); o.led([...arco(.5, -.01), ...arco(.21, .06).reverse()], '', .01, { cierra: 1, n: 1 });
  });
  return { t: t.derrama(), objeto: teclas };
}

/* 3 · KURO, ronin: sombrero roto con el filo encendido, máscara blanca y hoja de plasma */
export function kuro(A) {
  const t = new Neon(A), paño = ['#0d0b14', '#221f2f', '#3d394f', '#68637c', '#a8a3b8'];
  // Hakama ancha y tabi
  t.capa((x, y, z, n, l) => rampa(paño, l - .06 + .12 * sin(atan2(x - .13 * Math.sign(x), z) * 9)), [.8, 0], (pon, par) => { pon('cadera', .05, elip([0, .38, 0], [.19, .11, .15])); par('muslo', .03, s => cono([.105 * s, .34, 0], [.135 * s, .2, .02], .115, .145)); par('tibia', .03, s => (x, y, z) => max(cono([.135 * s, .22, .02], [.15 * s, .08, .0], .14, .175)(x, y, z), .07 + .012 * sin(atan2(x - .15 * s, z) * 7) - y)); });
  t.capa(M.goma, [.7, 0], (pon, par) => par('pie', .02, s => cono([.14 * s, .045, -.02], [.16 * s, .04, .15], .055, .058))); t.capa(M.loza, [.6, 0], (pon, par) => par('pie', .01, s => caja([.152 * s, .012, .06], [.072, .014, .145], .01)));
  // Kimono cruzado, mangas con vuelo y vendas
  const f = t.capa(paño, [.75, 0], (pon, par) => { pon('pecho', .06, elip([0, .57, 0], [.2, .19, .155])); par('brazo', .05, s => cono(esp(S1, s), esp(S2, s), .095, .11)); par('ante', .03, s => cono(esp([.385, .445, 0], s), esp([.475, .35, 0], s), .11, .135)); });
  t.capa(M.lona, [.8, 0], (pon, par) => { par('ante', .02, s => (x, y, z) => cono(esp([.44, .4, 0], s), esp(S3, s), .056, .06)(x, y, z) - .005 * cos((abs(x) - y) * 90)); mano(par, .95); });
  for (const [s, w] of [[1, .016], [-1, .02]]) t.led([[.15 * s, .75, .1], [.06 * s, .62, .2], [-.05 * s, .47, .2]], 'pecho', w, { f });
  t.pieza(new T.TorusGeometry(.195, .042, 8, 26).rotateX(PI / 2), 'cadera', (x, y, z, n) => rampa(M.lona, .3 + .3 * n[1] + .1 * n[2]), [.7, 0], en(0, .43, .0, null, [1, 1.1, .84])); t.led(aro(.2, 20, a => [.23 * sin(a), .43, .195 * cos(a)]), 'cadera', .012, { cierra: 1, n: 1 });
  // Capa rota a un hombro
  t.capa((x, y, z, n, l) => rampa(M.lona, l * .9 - .04 + .08 * sin(y * 40 + x * 22)), [.9, 0], (pon) => { pon('pecho', .04, (x, y, z) => { const r = hypot(x + .02, z + .02), a = atan2(x + .02, z + .02), yy = .74 - y, q = .15 + yy * 1.0; return max(abs(r - q) * .7 - .016, y - .76, (.5 + .16 * suave(-.4, -1.9, a) * -1 + .05 * sin(a * 6) + .022 * sin(a * 15)) - y) * .8; }); pon('pecho', .03, curva([[-.1, .7, -.14], [-.3, .58, -.28], [-.46, .5, -.34], [-.68, .52, -.42]], [.075, .1, .085, .01], 12, 2.4)); pon('pecho', .03, curva([[-.06, .68, -.16], [-.22, .46, -.3], [-.38, .32, -.38], [-.5, .28, -.5]], [.07, .1, .08, .01], 12, 2.4)); });
  t.capa(M.lona, [.9, 0], (pon) => pon('pecho', .03, (x, y, z) => hypot(hypot(x, z + .01) - .155, (y - .765) * .8) - .05 + .008 * sin(atan2(x, z) * 7)));
  // Cabeza en sombra, máscara partida
  t.capa(M.goma, [.5, 0], (pon) => pon('cabeza', .04, elip([0, .95, .02], [.195, .2, .195])));
  const mas = (x, y, z) => { const d = une(elip([0, .95, .035], [.192, .185, .205])(x, y, z), elip([0, .86, .13], [.1, .085, .11])(x, y, z), .05); return max(d, .06 - z, y - 1.09, -max(abs(y - .985 - .32 * (abs(x) - .09)) - .03, abs(abs(x) - .098) - .07, -z)); };
  const m = t.capa(M.loza, [.3, 0], (pon) => pon('cabeza', .01, mas), { c: .75 });
  for (const s of [1, -1]) t.led([[.04 * s, .965, .2], [.1 * s, .985, .195], [.16 * s, 1.012, .16]], 'cabeza', .021, { k: .8 });
  t.led([[.1, 1.07, .2], [.1, 1.03, .23]], 'cabeza', .01, { f: m }); t.led([[.1, .945, .23], [.085, .88, .22], [.095, .82, .18]], 'cabeza', .01, { f: m }); for (const x of [-.04, 0, .04]) t.tubo([[x, .865, .243 - abs(x) * .3], [x, .825, .232 - abs(x) * .3]], .008, 'cabeza', M.goma[1], [.5, 0]);
  // Sombrero de paja lacada: cono ancho, echado atrás y con un tajo delante
  const S0 = [0, 1.07, -.07], INC = [-.8, 0, .14], RR = .5, cono0 = (x, y, z) => { const r = hypot(x, z), a = atan2(x, z), h = 1.1 + .3 * max(0, 1 - r / RR) ** 1.05, tajo = max(abs(a - .62) - .17 * suave(.12, .5, r), .2 - r), q = .008 * cos(a * 26) * suave(.08, .3, r); return max(max(abs(y - h - q) * .84 - .016, r - RR - .012 * sin(a * 11)), -tajo * r); }, somb = gira(cono0, S0, INC), mm = new T.Matrix4().makeRotationFromEuler(new T.Euler(...INC)), S = (x, y, z) => { const v = new T.Vector3(x - S0[0], y - S0[1], z - S0[2]).applyMatrix4(mm); return [v.x + S0[0], v.y + S0[1], v.z + S0[2]]; };
  t.capa((x, y, z, n, l) => rampa(M.grafito, l + .04 - .16 * suave(.35, .0, abs(((hypot(x, z) * 14) % 1) - .5))), [.45, 0], (pon) => { pon('cabeza', .01, somb); pon('cabeza', .01, elip(S(0, 1.41, 0), [.05, .04, .05])); }, { c: .8, caja: [-.65, .75, -.7, .65, 1.6, .65] });
  t.led(Array.from({ length: 31 }, (_, i) => { const a = .62 + mez(.19, 2 * PI - .19, i / 30); return S(RR * sin(a), 1.1, RR * cos(a)); }), 'cabeza', .024, { n: 1, k: .7 }); t.led(Array.from({ length: 23 }, (_, i) => { const a = .62 + mez(.12, 2 * PI - .12, i / 22), r = .26; return S(r * sin(a), 1.1 + .3 * (1 - r / RR) + .018, r * cos(a)); }), 'cabeza', .012, { n: 1 });
  // Hoja de plasma y el corte que deja
  const hoja = suelto(A, o => {
    o.pieza(new T.CylinderGeometry(.026, .03, .32, 10), '', (x, y) => col(abs(((y * 14) % 1 + 1) % 1 - .5) < .2 ? M.goma[3] : M.goma[1]), [.7, 0], en(0, -.06, 0)); o.pieza(new T.BoxGeometry(.15, .03, .07), '', M.grafito[3], [.3, 0], en(0, .11, 0)); o.pieza(new T.BoxGeometry(.05, .1, .055), '', M.grafito[2], [.3, 0], en(0, .16, 0));
    const cv = y => .16 * (y - .15) ** 2, pts = Array.from({ length: 12 }, (_, i) => { const y = mez(.18, 1.12, i / 11); return [-cv(y), y, 0]; }), fil = curva(pts, [.056, .056, .053, .046, .003], 14, 1.9), a = o.pos.length / 3;
    campoSuelto(o, fil, (x, y, z) => { const q = abs(x + cv(y)); return col('#ffffff').lerp(col(A[3]), suave(.012, .034, q)).lerp(col(A[2]), suave(.032, .054, q)); }, [.3, 1], [-.3, .1, -.06, .08, 1.2, .06], .5); o.leds.push([a, o.pos.length / 3]);
  });
  const cortes = suelto(A, o => {
    const cv = y => .16 * (y - .15) ** 2; for (const [g, y0, y1, r] of [[.2, .5, 1.1, .026], [.37, .62, 1.06, .017]]) { const c = curva(Array.from({ length: 10 }, (_, i) => { const y = mez(y0, y1, i / 9), x = -cv(y); return [x * cos(g) - y * sin(g), x * sin(g) + y * cos(g), 0]; }), [.002, r * .7, r, r * .7, .002], 10, 1.9), a = o.pos.length / 3; campoSuelto(o, c, () => col(A[g < .3 ? 3 : 2]), [.3, 1], [-.75, .3, -.04, .1, 1.2, .04], .5); o.leds.push([a, o.pos.length / 3]); }
  });
  return { t: t.derrama(), objeto: [hoja, cortes] };
}

/* 4 · VOLT, androide: cabeza de altavoz con ecualizador, cascos enormes y mesa de pads */
export function volt(A) {
  const t = new Neon(A);
  t.capa(M.goma, [.45, 0], (pon, par) => { pon('cadera', .03, elip([0, .37, 0], [.13, .09, .11])); pon('pecho', .03, cono([0, .4, 0], [0, .84, .01], .1, .075)); par('brazo', .02, s => elip([.2 * s, .64, 0], [.075, .075, .075])); par('brazo', .02, s => cono(esp(S1, s), esp(S2, s), .05, .045)); par('ante', .02, s => elip(esp(S2, s), [.066, .066, .066])); mano(par, .95); par('muslo', .02, s => cono([.11 * s, .33, 0], [.125 * s, .19, .03], .068, .062)); par('tibia', .02, s => elip([.125 * s, .19, .035], [.072, .066, .072])); });
  const g = t.capa(M.loza, [.22, 0], (pon, par, menos) => {
    pon('pecho', .02, caja([0, .6, .01], [.205, .135, .15], .075)); pon('cadera', .02, caja([0, .36, .0], [.145, .06, .115], .05));
    par('brazo', .015, s => cono([.25 * s, .605, 0], [.34 * s, .5, 0], .078, .07)); par('ante', .015, s => cono([.44 * s, .395, .005], [.55 * s, .285, .015], .07, .08)); par('muslo', .015, s => cono([.112 * s, .305, .005], [.122 * s, .245, .02], .09, .083)); par('tibia', .015, s => cono([.128 * s, .14, .015], [.132 * s, .085, .0], .08, .094)); par('pie', .015, s => caja([.145 * s, .05, .045], [.082, .05, .15], .045));
    menos((x, y, z) => max(hypot(x, y - .59) - .098, .1 - z)); 
  }, { c: .85 });
  // Altavoz del pecho
  t.pieza(new T.CylinderGeometry(.095, .035, .06, 24, 1, true).rotateX(PI / 2), 'pecho', (x, y, z, n) => rampa(M.goma, .42 - .3 * n[1]), [.5, 0], en(0, .59, .13)); t.pieza(new T.SphereGeometry(.038, 14, 10), 'pecho', M.grafito[2], [.3, 0], en(0, .59, .12)); t.led(aro(.1, 20, a => [.1 * sin(a), .59 + .1 * cos(a), .158]), 'pecho', .017, { cierra: 1, n: 1, k: .7 });
  // Cabeza: caja redondeada con pantalla
  const cab = caja([0, 1.03, .01], [.265, .215, .2], .085); t.capa(M.loza, [.18, 0], (pon) => pon('cabeza', .01, cab)); t.capa(M.goma, [.1, 0], (pon) => pon('cabeza', .01, (x, y, z) => max(cab(x, y, z) - .012, caja([0, 1.03, .2], [.215, .163, .1], .05)(x, y, z))), { c: .7 });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) t.brilla(new T.BoxGeometry(.043, .034, .02), 'cabeza', '#' + col(A[2]).lerp(col(A[4]), j / 4.5).getHexString(), en((i - 3) * .055, .915 + j * .052, .222), [.3, late(i, j / 5.2)]);
  // Cascos y diadema
  for (const s of [1, -1]) { t.capa(M.grafito, [.35, 0], (pon) => pon('cabeza', .01, (x, y, z) => { const r = hypot(y - 1.0, z - .01), q = abs(x - .315 * s); return hypot(max(q - .035, 0), max(r - .12, 0)) - .025; })); t.led(aro(.1, 18, a => [.374 * s, 1.0 + .098 * cos(a), .01 + .098 * sin(a)]), 'cabeza', .021, { cierra: 1, n: 1, k: .7 }); t.pieza(new T.CylinderGeometry(.05, .05, .02, 18).rotateZ(PI / 2), 'cabeza', M.loza[2], [.3, 0], en(.375 * s, 1.0, .01)); }
  t.capa(M.grafito, [.4, 0], (pon) => pon('cabeza', .01, (x, y, z) => { const r = hypot(x * .86, y - 1.0); return max(hypot(max(abs(r - .278) - .012, 0), max(abs(z - .01) - .035, 0)) - .012, 1.06 - y); }));
  LADOS.forEach(([s, l]) => { t.led([[.46 * s, .42, .08], [.55 * s, .32, .1]], 'ante' + l, .015, { f: g }); t.led([[.07 * s, .02, .1], [.145 * s, .02, .22], [.225 * s, .02, .1]], 'pie' + l, .015, { f: g }); t.led([[.13 * s, .13, .12], [.13 * s, .09, .12]], 'tibia' + l, .015, { f: g }); t.tubo([[.08 * s, .74, -.05], [.12 * s, .72, .1], [.15 * s, .6, .175], [.17 * s, .48, .19]], .018, 'pecho', M.goma[2], [.8, 0]); });
  // Mesa de pads
  const pads = suelto(A, o => {
    campoSuelto(o, caja([0, 0, 0], [.27, .028, .18], .022), M.grafito, [.3, 0], [-.3, -.06, -.22, .3, .06, .22], .9);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const v = (i * 5 + j * 3) % 7; o.brilla(new T.BoxGeometry(.082, .022, .082), '', v === 0 ? '#ffffff' : v % 2 ? A[3] : A[2], en(-.185 + i * .1, .034, -.1 + j * .1), [.35, v % 2 || !v ? late(i * 3 + j + 7, .45) : .55]); } for (const z of [-.1, 0, .1]) o.pieza(new T.CylinderGeometry(.027, .03, .04, 12), '', M.loza[3], [.3, 0], en(.22, .045, z)); o.led([[-.27, 0, .185], [.27, 0, .185]], '', .013);
  });
  return { t: t.derrama(), objeto: pads };
}

/* 5 · NYX, dron orbital: un ojo dentro de dos aros. Sin piernas */
export function nyx(A) {
  const t = new Neon(A), C = [0, .97, .02], bola = elip(C, [.285, .285, .285]);
  // Cáscara partida: la luz sale por la junta
  t.capa((x, y, z) => rampa(A, .75 + .2 * suave(.2, .0, abs(y - .97))), [.4, 1], (pon) => pon('cabeza', .01, elip(C, [.25, .25, .25])));
  const g = t.capa((x, y, z, n, l) => rampa(y > .95 ? M.loza : M.grafito, l + .02), [.22, 0], (pon, par, menos) => { pon('cabeza', .001, bola); menos((x, y, z) => max(abs(y - .93 + .25 * z) - .021, z - .19)); for (const a of [.9, 2.2, -.9, -2.2]) menos((x, y, z) => max(abs(x * cos(a) - (z - .02) * sin(a)) - .006, .98 - y, 1.2 - y, -(x * sin(a) + (z - .02) * cos(a)))); }, { c: .8 });
  // Ojo escáner, mirando un poco arriba
  const e = [0, .3, 1], E = (u, v, w) => { const m = new T.Matrix4().makeRotationX(-.2), p = new T.Vector3(u, v, w).applyMatrix4(m); return [p.x + C[0], p.y + C[1], p.z + C[2]]; }, me = w => en(...E(0, 0, w), [-.2, 0, 0]);
  t.pieza(new T.CylinderGeometry(.165, .185, .07, 28).rotateX(PI / 2), 'cabeza', (x, y, z, n) => rampa(M.grafito, .4 + .3 * n[1]), [.3, 0], me(.245)); t.pieza(new T.SphereGeometry(.148, 24, 12, 0, 2 * PI, 0, PI / 2).rotateX(PI / 2), 'cabeza', '#0a0a12', [.06, 0], en(...E(0, 0, .272), [-.2, 0, 0], [1, 1, .5]));
  t.led(aro(1, 24, a => E(.155 * sin(a), .155 * cos(a), .285)), 'cabeza', .021, { cierra: 1, n: 1, k: .7 }); t.led(aro(1, 18, a => E(.076 * sin(a), .076 * cos(a), .335)), 'cabeza', .015, { cierra: 1, n: 1, k: .8 }); t.brilla(new T.SphereGeometry(.032, 12, 10), 'cabeza', '#ffffff', me(.345)); t.bola(E(.06, .085, .325), .014, 'cabeza', '#ffffff', [.1, 1]);
  // Dos aros en ejes distintos; cada uno en un hueso que él no usa, para que giren sueltos
  const anillo = (r, rot, hueso, w, sats) => { const mt = new T.Matrix4().compose(new T.Vector3(...C), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(1, 1, 1)), P = (a, q = r, y = 0) => new T.Vector3(q * sin(a), y, q * cos(a)).applyMatrix4(mt).toArray(); const cu = new T.TorusGeometry(r, w, 8, 64).rotateX(PI / 2); cu.scale(1, 1.5, 1); t.pieza(cu, hueso, (x, y, z, n) => rampa(M.grafito, .5 + .3 * n[1] + .1 * n[2]), [.25, 0], mt); for (const y of [w * 1.35, -w * 1.35]) t.led(aro(r, 44, a => P(a, r, y)), hueso, w * .62, { cierra: 1, n: 1, k: .65 }); for (const a of sats) { t.pieza(new T.OctahedronGeometry(w * 2.9), hueso, (x, y, z, n) => rampa(M.loza, .55 + .3 * n[1]), [.25, 0], en(...P(a))); t.brilla(new T.SphereGeometry(w * 1.5, 10, 8), hueso, A[4], en(...P(a, r + w * 2.4))); } };
  anillo(.44, [.42, 0, .3], 'gafas', .032, [1.1, 4.3]); anillo(.57, [.22, 0, -.42], 'parpL', .024, [.5, 2.7, 4.9]);
  // Antenas y tobera
  t.capa(M.grafito, [.3, 0], (pon) => { for (const s of [1, -1]) pon('cabeza', .02, curva([[.1 * s, 1.2, -.05], [.15 * s, 1.36, -.12], [.13 * s, 1.5, -.2]], [.04, .024, .016], 8)); });
  for (const s of [1, -1]) t.brilla(new T.SphereGeometry(.036, 12, 10), 'cabeza', A[3], en(.13 * s, 1.52, -.21));
  t.capa(M.grafito, [.3, 0], (pon) => { pon('pecho', .02, (x, y, z) => { const r = hypot(x, z - .02), q = mez(.055, .15, lim((y - .56) / .13)); return max(r - q, abs(y - .625) - .065) * .8; }); }); t.led(aro(.1, 18, a => [.118 * sin(a), .625, .02 + .118 * cos(a)]), 'pecho', .015, { cierra: 1, n: 1 });
  // Dos pinzas sueltas: siguen a los huesos de las manos
  LADOS.forEach(([s, l]) => { t.capa(M.loza, [.25, 0], (pon) => pon('ante' + l, .01, gira(elip(esp([.585, .26, .02], s), [.062, .085, .062]), esp([.585, .26, .02], s), [0, 0, .7 * s]))); t.capa(M.grafito, [.3, 0], (pon) => { for (const [a, b, c] of [[[.62, .2, .06], [.67, .16, .1], [.66, .09, .1]], [[.645, .21, .0], [.71, .17, .0], [.7, .1, .02]], [[.58, .18, .05], [.56, .12, .1], [.58, .07, .11]]]) pon('ante' + l, .01, curva([a, b, c].map(p => esp(p, s)), [.026, .024, .005], 6)); }); t.led(aro(1, 14, a => { const v = [.707 * s, .707]; return [.605 * s + .062 * cos(a) * v[0], .238 + .062 * cos(a) * v[1], .02 + .062 * sin(a)]; }), 'ante' + l, .014, { cierra: 1, n: 1 }); });
  // Haz del escáner: cada onda es la anterior por 1,7, y al crecer la pieza bajan sin fin. Aparte, la línea que barre la caja
  const haz = suelto(A, o => { for (let i = 0; i < 4; i++) { const q = 1.7 ** (i - 3), r = .4 * q; o.led(aro(r, 30, a => [r * sin(a), -.6 * q, r * cos(a) * .8]), '', .022 * q ** .5, { cierra: 1, n: 1, k: .45 + .1 * i }); } });
  const linea = suelto(A, o => {
    o.led([[-.36, -.6, .0], [.36, -.6, .0]], '', .013, { k: .9 }); for (const x of [-.2, 0, .2]) o.led([[x, -.6, -.05], [x, -.6, .05]], '', .011);
  });
  return { t: t.derrama(), objeto: [haz, linea] };
}
