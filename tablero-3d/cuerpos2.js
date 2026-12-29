// Cuerpos del 6 al 10, igual que cuerpos1.js.
import { T, R, Cuerpo, objeto, campoSuelto, caja, gira, curva, roca, en, esp, LADOS, S1, S2, S3, elip, cono, une, lim, rampa, col, suave, mez, hypot, uni } from './escultor.js';
const { max, min, abs, sin, cos, PI, atan2, sqrt } = Math;

/* 6 · RUBBLE, gólem: bloques sueltos sujetos por una luz de dentro */
export function rubble(A) {
  const t = new Cuerpo(), pie = (x, y, z, n, l) => rampa(R.piedra, l + .04 + .1 * sin(x * 9 + y * 13 + z * 7) * .4), r = [];
  // La luz, un poco más pequeña que la piedra: solo asoma por las juntas
  t.capa((x, y, z, n, l) => rampa(A, .3 + .75 * l + .1 * n[2]), [.4, .85], (pon, par) => { pon('pecho', .05, elip([0, .6, .0], [.28, .19, .185])); pon('cadera', .05, elip([0, .41, .01], [.17, .13, .145])); pon('cabeza', .04, elip([0, .93, .1], [.12, .11, .11])); par('brazo', .03, s => cono(esp(S1, s), esp(S2, s), .1, .09)); par('ante', .03, s => cono(esp(S2, s), esp(S3, s), .1, .125)); par('muslo', .03, s => cono([.13 * s, .34, 0], [.14 * s, .24, .02], .105, .1)); par('tibia', .03, s => cono([.14 * s, .22, .02], [.145 * s, .13, .03], .1, .09)); });
  const g = t.capa(pie, [.88, 0], (pon, par) => {
    const u = .001; pon('pecho', u, roca([.125, .665, .03], [.2, .17, .22], 3)); pon('pecho', u, roca([-.15, .66, .02], [.19, .165, .21], 8)); pon('pecho', u, roca([0, .485, .05], [.225, .115, .2], 5)); pon('cadera', u, roca([0, .335, .02], [.215, .1, .19], 11));
    pon('cabeza', u, roca([0, 1.0, .12], [.19, .1, .17], 2, 15)); pon('cabeza', u, roca([0, .85, .15], [.17, .085, .16], 9, 15)); 
    pon('brazoL', u, roca([.35, .7, -.01], [.19, .17, .2], 7)); pon('brazoR', u, roca([-.36, .69, -.01], [.2, .185, .21], 4)); par('brazo', u, s => roca([.4 * s, .475, 0], [.115, .105, .125], 6 + s));
    pon('anteL', u, roca([.53, .33, .02], [.17, .16, .18], 12, 15)); pon('anteR', u, roca([-.54, .33, .02], [.185, .17, .19], 14, 15)); par('ante', u, s => roca([.61 * s, .175, .06], [.15, .11, .16], 15 + s, 15));
    par('tibia', u, s => roca([.145 * s, .2, .02], [.115, .1, .125], 20 + s)); par('pie', u, s => roca([.155 * s, .065, .05], [.14, .08, .18], 24 + s));
  });
  // Ojos: una ranura encendida
  t.capa(R.negro, [.8, 0], (pon) => pon('cabeza', .01, caja([0, .925, .21], [.135, .035, .05], .02))); for (const s of [1, -1]) t.pieza(new T.SphereGeometry(.034, 14, 10), 'cabeza', A[4], [.2, 1], en(.066 * s, .928, .255, null, [1.15, .8, .7]));
  // Runa del pecho y cristales de la espalda
  for (const L of [[[-.16, .77], [-.16, .6]], [[-.16, .7], [-.08, .76]], [[-.16, .66], [-.08, .72]], [[-.21, .6], [-.11, .6]]]) t.trazo(g, L, .011, 'pecho', A[4], [.3, 1]);
  const cristal = (p, d, r, l, h) => { const g = new T.CylinderGeometry(r * .92, r * .7, l, 6, 1).toNonIndexed(), c = new T.ConeGeometry(r * .92, r * 1.9, 6, 1).toNonIndexed(), m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d).normalize()), new T.Vector3(1, 1, 1)); g.translate(0, l / 2, 0); c.translate(0, l + r * .95, 0); for (const q of [g, c]) { q.computeVertexNormals(); t.pieza(q, h, (x, y, z, n) => rampa(A, .5 + .28 * n[1] - .3 * n[0] + .22 * n[2]), [.12, .42], m); } };
  for (const [p, d, r, l] of [[[.2, .74, -.1], [.32, 1, -.18], .085, .34], [[.08, .76, -.14], [.02, 1, -.25], .1, .5], [[.31, .74, -.06], [.75, 1, -.1], .06, .2], [[-.06, .76, -.14], [-.35, 1, -.25], .07, .3], [[.17, .76, .02], [.35, 1, .25], .05, .14], [[-.18, .76, -.1], [-.75, 1, -.2], .05, .16]]) cristal(p, d, r, l, 'pecho');
  for (const [p, d, r, l] of [[[-.4, .8, -.02], [-.5, 1, 0], .045, .09], [[-.33, .82, .03], [-.05, 1, .15], .035, .07]]) cristal(p, d, r, l, 'brazoR'); cristal([.58, .38, -.08], [.6, .8, -.6], .045, .1, 'anteL');
  return { t };
}

/* 7 · MOREL, ermitaño seta */
export function morel(A) {
  const t = new Cuerpo(), crema = ['#5a4234', '#a5846a', '#dcc3a0', '#f5e6cb', '#fffaf0'];
  t.capa((x, y, z, n, l) => rampa(crema, l + .02 - .1 * suave(.3, .05, y)).lerp(col('#e58b6a'), .3 * suave(.075, .03, hypot(abs(x) - .135, y - .845)) * (z > .1)), [.75, 0], (pon, par) => {
    pon('cadera', .08, elip([0, .35, .01], [.235, .19, .21])); pon('pecho', .09, elip([0, .57, .01], [.195, .18, .17])); pon('cabeza', .08, elip([0, .86, .03], [.21, .19, .19]));
    par('brazo', .05, s => cono(esp([.15, .61, 0], s), esp(S2, s), .066, .056)); par('ante', .03, s => cono(esp(S2, s), esp(S3, s), .056, .066)); par('ante', .02, s => elip(esp(S3, s), [.075, .07, .07])); par('pie', .06, s => elip([.13 * s, .07, .05], [.1, .075, .135]));
  });
  // Sombrero: echado atrás para que se vea la cara desde arriba
  const inc = -.3, C0 = [0, 1.02, -.02], sombrero = gira((x, y, z) => { const r = hypot(x, z), a = atan2(x, z), rr = .5 + .018 * sin(a * 5) + .012 * sin(a * 3 + 1), borde = 1.02 - .02 * cos(a * 4), cup = (hypot(r / rr, (y - borde) / (y > borde ? .4 : .075)) - 1) * (y > borde ? .36 : .075); return une(cup * .85, elip([.02, 1.36, -.02], [.17, .13, .17])(x, y, z), .16); }, C0, [inc, 0, .05]), inv = new T.Matrix4().makeRotationFromEuler(new T.Euler(inc, 0, .05)).invert();
  const loc = (x, y, z) => new T.Vector3(x - C0[0], y - C0[1], z - C0[2]).applyMatrix4(inv), ALTO = (x, z) => .4 * sqrt(max(0, 1 - (hypot(x, z) / .5) ** 2)) + .035 * suave(.2, .0, hypot(x, z)), MOTAS = [[.0, .27, .26, .085], [.24, .22, .16, .07], [-.23, .2, .19, .075], [.36, .08, -.02, .06], [-.37, .09, -.04, .055], [.1, .4, .06, .06], [-.13, .36, -.02, .07], [.12, .1, .41, .05], [-.12, .1, .42, .045], [.2, .3, -.16, .07], [-.2, .24, -.24, .07], [0, .28, -.3, .08], [.32, .08, .26, .045], [-.33, .07, .25, .04], [.02, .47, -.08, .045]];
  t.capa((x, y, z, n, l) => { const p = loc(x, y, z), r = hypot(p.x, p.z), a = atan2(p.x, p.z); if (p.y < .0 && r < .47) return rampa(crema, .42 + .3 * suave(-.2, .7, sin(a * 46)) - .3 * suave(.35, .12, r)); return rampa(A, l * .95 + .02 + .16 * suave(.1, .42, p.y) - .14 * suave(.09, 0, p.y)); }, [.42, .06], (pon) => pon('cabeza', .01, sombrero), { caja: [-.65, .7, -.7, .65, 1.65, .65] });
  t.capa((x, y, z, n, l) => rampa(crema, l + .16), [.7, .06], (pon) => { const m = new T.Matrix4().copy(inv).invert(); for (const [x, y, z, r] of MOTAS) { const v = new T.Vector3(x, ALTO(x, z), z).applyMatrix4(m), c = [v.x + C0[0], v.y + C0[1], v.z + C0[2]], nn = uni([x / .25, y / .16, z / .25].map(q => q)); const w = new T.Vector3(...nn).applyMatrix4(m), g = elip(c, [r, r, r]); pon('cabeza', .001, (X, Y, Z) => max(g(X, Y, Z), abs(sombrero(X, Y, Z)) - .02)); } }, { caja: [-.65, .7, -.75, .65, 1.65, .65], c: .8 });
  // Falda del tallo, morral y brotes
  t.capa((x, y, z, n, l) => rampa(crema, l + .02 + .1 * sin(atan2(x, z) * 30)), [.8, 0], (pon) => pon('pecho', .01, (x, y, z) => { const r = hypot(x, z), a = atan2(x, z), q = .17 + (.735 - y) * 1.05; return max(abs(r - q) * .7 - .013, y - .735, .605 + .022 * sin(a * 9) - y) * .85; }));
  for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(.052, 18, 14), 'cabeza', '#170d14', [.1, 0], en(.1 * s, .868, .188, [0, .45 * s, 0], [.9, 1.1, .7])); t.bola([.105 * s, .872, .226], .012, 'cabeza', '#ffffff', [.2, 1]); t.pieza(new T.SphereGeometry(.06, 18, 9, 0, 2 * PI, 0, PI * .5), 'parp' + (s > 0 ? 'L' : 'R'), (x, y, z, n) => rampa(crema, .5 + .25 * n[1]), [.7, 0], en(.1 * s, .874, .186, [.35, .45 * s, -.16 * s], [.98, 1.1, .8])); }
  t.tubo([[-.028, .8, .216], [0, .792, .22], [.028, .8, .216]], .008, 'cabeza', '#5a3030', [.8, 0]);
  t.tubo([[.18, .7, .06], [.1, .55, .195], [-.08, .42, .225], [-.22, .33, .12]], .018, 'pecho', R.cuero[2], [.7, 0]); t.capa(R.cuero, [.65, 0], (pon) => { pon('cadera', .02, gira(caja([-.255, .27, .1], [.05, .085, .09], .03), [-.255, .27, .1], [0, .5, .1])); pon('cadera', .008, gira(caja([-.268, .315, .108], [.056, .045, .098], .03), [-.268, .3, .1], [0, .5, .1])); }); t.bola([-.3, .28, .155], .018, 'cadera', R.oro[3], [.3, 0]);
  for (const [x, y, z, k] of [[.21, .7, -.02, 1], [.27, .655, .03, .7]]) { t.pieza(new T.CylinderGeometry(.018 * k, .026 * k, .1 * k, 8), 'pecho', crema[2], [.8, 0], en(x, y + .03 * k, z, [0, 0, -.4])); t.pieza(new T.SphereGeometry(.06 * k, 14, 8, 0, 2 * PI, 0, PI / 2), 'pecho', (X, Y, Z, n) => rampa(A, .5 + .35 * n[1]), [.4, .1], en(x + .025 * k, y + .07 * k, z, [0, 0, -.4])); }
  // Cayado de raíz
  const vara = curva([[.0, -.62, 0], [.03, -.3, .02], [-.02, 0, 0], [.02, .3, -.02], [-.03, .52, 0], [.05, .72, .02], [.17, .7, .02], [.17, .57, .02], [.09, .55, .01]], [.022, .03, .034, .032, .034, .036, .032, .024, .012], 26), brote = curva([[-.02, .46, 0], [-.11, .58, .02], [-.12, .68, .02]], [.024, .016, .004], 6), cay = objeto(o => { campoSuelto(o, (x, y, z) => { let d = une(vara(x, y, z), brote(x, y, z), .03); return d; }, (x, y, z, n, l) => rampa(R.cuero, l + .06 + .1 * sin(y * 60 + x * 40)), [.85, 0], [-.18, -.66, -.07, .24, .78, .09], .7); o.tubo([[.125, .66, .02], [.125, .56, .03]], .005, '', R.hueso[2]); o.bola([.125, .5, .03], .052, '', A[3], [.2, .9]); o.pieza(new T.CylinderGeometry(.026, .034, .03, 10), '', R.cuero[1], [.6, 0], en(.125, .55, .03)); });
  return { t, objeto: cay };
}

/* 8 · LATCH, cofre mímico */
export function latch(A) {
  const t = new Cuerpo(), W = .36, D = .25, tabla = (x, y, z, n, l) => rampa(A, l * .92 - .02 - .4 * suave(.012, .002, abs(((x + 1) % .12) - .06) - 0) - .0);
  // Cuerpo oscuro de dentro, brazos y patas
  t.capa(R.negro, [.55, 0], (pon, par) => {
    par('brazo', .03, s => cono(esp([.3, .55, 0], s), esp(S2, s), .05, .048)); par('ante', .03, s => cono(esp(S2, s), esp(S3, s), .046, .06)); par('ante', .02, s => elip(esp(S3, s), [.072, .066, .066]));
    for (const [a, b] of [[[.62, .21, .06], [.66, .12, .11]], [[.65, .21, .02], [.71, .115, .03]], [[.63, .2, -.02], [.67, .115, -.05]], [[.55, .22, .06], [.54, .14, .12]]]) par('ante', .015, s => cono(esp(a, s), esp(b, s), .028, .005));
    par('muslo', .03, s => cono([.17 * s, .32, 0], [.16 * s, .19, .03], .085, .07)); par('tibia', .02, s => cono([.16 * s, .19, .03], [.155 * s, .07, 0], .066, .056)); par('pie', .02, s => elip([.16 * s, .05, .05], [.085, .055, .13])); for (const x of [.1, .165, .23]) par('pie', .01, s => cono([x * s, .045, .15], [(x + .01) * s, .015, .25], .032, .004));
  });
  const DZ = -.24, BY = .7; // bisagra
  t.capa(tabla, [.5, .04], (pon, par, menos) => { pon('pecho', .01, caja([0, .49, 0], [W, .2, D], .025)); menos(caja([0, .66, 0], [W - .045, .14, D - .045], .02)); });
  // Interior encendido
  t.pieza(new T.BoxGeometry(W * 2 - .1, .02, D * 2 - .1), 'pecho', '#1a0a18', [.9, 0], en(0, .6, 0));
  // Tapa: medio cilindro hueco abierto por la bisagra
  const ab = -.92, B = [0, BY, DZ], arco = (x, y, z) => hypot(max(y - BY - .02, 0) * 1.05, z) - D, tapa = (x, y, z) => max(max(arco(x, y, z), abs(x) - W, BY - y), -max(arco(x, y, z) + .045, abs(x) - W + .045)), enT = f => gira(f, B, [ab, 0, 0]);
  t.capa(tabla, [.5, .04], (pon) => pon('cabeza', .001, enT((x, y, z) => tapa(x, y, z) * .95)));
  // Herrajes
  t.capa(R.hierro, [.32, 0], (pon) => {
    for (const x of [-.215, .215]) { pon('pecho', .004, (X, y, z) => max(caja([0, .49, 0], [W, .2, D], .025)(X, y, z) - .014, abs(X - x) - .034, -caja([0, .66, 0], [W, .17, D - .03], .02)(X, y, z))); pon('cabeza', .001, enT((X, y, z) => max(tapa(X, y, z) - .014, abs(X - x) - .034))); }
    pon('pecho', .004, (X, y, z) => max(abs(caja([0, .49, 0], [W, .2, D], .025)(X, y, z)) - .016, abs(y - .665) - .03)); pon('cabeza', .001, enT((X, y, z) => max(abs(max(arco(X, y, z), abs(X) - W)) - .016, abs(y - BY - .03) - .03)));
  });
  t.capa(R.oro, [.3, 0], (pon) => { for (const sx of [1, -1]) for (const sz of [1, -1]) pon('pecho', .004, (x, y, z) => max(abs(caja([0, .49, 0], [W, .2, D], .025)(x, y, z)) - .02, hypot(x - W * sx, y - .29, z - D * sz) - .12)); pon('pecho', .01, gira(caja([0, .52, D + .01], [.065, .07, .022], .02), [0, .52, D], [0, 0, 0])); });
  t.pieza(new T.CylinderGeometry(.02, .02, .02, 12).rotateX(PI / 2), 'pecho', '#140a10', [.6, 0], en(0, .535, D + .03)); t.pieza(new T.BoxGeometry(.018, .05, .02), 'pecho', '#140a10', [.6, 0], en(0, .505, D + .03));
  for (const x of [-.215, .215]) for (const y of [.35, .45, .56]) t.bola([x, y, D + .014], .014, 'pecho', R.hierro[4], [.25, 0]);
  // Dientes
  const m = new T.Matrix4().makeTranslation(...B).multiply(new T.Matrix4().makeRotationX(ab)).multiply(new T.Matrix4().makeTranslation(-B[0], -B[1], -B[2])), diente = (h, x, y, z, l, ab_, M) => { const g = new T.ConeGeometry(.036, l, 7).translate(0, l / 2, 0); if (ab_) g.rotateX(PI); g.applyMatrix4(en(x, y, z)); if (M) g.applyMatrix4(M); t.pieza(g, h, (X, Y, Z, n) => rampa(R.hueso, .68 + .2 * n[1]), [.3, .06]); };
  for (let i = 0; i < 8; i++) { const x = -.3 + i * .0857, l = [.13, .085, .11, .075, .08, .1, .085, .14][i]; if (abs(x) > .1 || 1) diente('pecho', x, .68, D - .03, abs(x) < .14 ? l * .5 : l, false); diente('cabeza', x + (i < 7 ? .043 : 0), BY + .01, D - .03, [.09, .12, .08, .1, .085, .12, .09, .12][i], true, m); }
  for (const s of [1, -1]) for (const z of [.1, -.02]) { diente('pecho', (W - .03) * s, .68, z, .08, false); diente('cabeza', (W - .03) * s, BY + .01, z + .05, .08, true, m); }
  // Ojos en lo oscuro y lengua
  t.capa(R.negro, [.8, 0], (pon) => pon('cabeza', .02, elip([0, .8, -.1], [.3, .14, .1]))); for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(.07, 18, 14), 'cabeza', '#fff1c4', [.15, .9], en(.125 * s, .85, -.01)); t.pieza(new T.SphereGeometry(.034, 14, 10), 'cabeza', '#170a12', [.15, 0], en(.118 * s, .848, .05, null, [.55, 1.15, .6])); }
  t.capa((x, y, z, n, l) => rampa(A, l + .24 - .3 * suave(.016, .0, abs(x - .06 * suave(.2, .45, z)) ) * (n[2] + n[1] > .4)), [.22, .3], (pon) => { const g = curva([[0, .68, -.05], [0, .74, .14], [.01, .745, .27], [.03, .62, .37], [.06, .44, .38], [.09, .31, .44], [.1, .29, .52]].map(([x, y, z]) => [x * .45, y, z]), [.045, .045, .045, .045, .045, .04, .02], 20); pon('pecho', .01, (x, y, z) => g(x * .45, y, z) * .8); }, { caja: [-.3, .15, -.2, .35, .9, .65], c: .8 });
  // Botín
  for (const [x, y, z, e] of [[-.22, .67, .08, [.4, 0, .3]], [-.16, .69, .0, [1.2, 0, .5]], [.24, .675, .06, [.2, 0, -.4]], [.2, .7, -.02, [1, .3, 0]], [-.27, .69, -.03, [.2, 0, -.2]]]) t.pieza(new T.CylinderGeometry(.056, .056, .016, 18), 'pecho', (X, Y, Z, n) => rampa(R.oro, .6 + .3 * n[1] + .1 * n[2]), [.22, .06], en(x, y, z, e));
  const mon = objeto(o => { o.pieza(new T.CylinderGeometry(.085, .085, .022, 26).rotateX(PI / 2), '', (x, y, z, n) => rampa(R.oro, .62 + .3 * n[1] + .1 * n[2]), [.22, .1], en(0, .1, .02)); o.pieza(new T.TorusGeometry(.066, .008, 6, 26), '', R.oro[4], [.2, .1], en(0, .1, .033)); o.pieza(new T.OctahedronGeometry(.032), '', R.oro[1], [.3, 0], en(0, .1, .032, null, [.8, 1.2, .3])); });
  return { t, objeto: mon };
}

/* 9 · QUILL, cuervo hechicero */
export function quill(A) {
  const t = new Cuerpo(), pluma = (k) => (x, y, z, n, l) => rampa(R.negro, l + .06 + .16 * suave(.3, .95, sin(atan2(x, z) * k + (Math.floor(y * 11) % 2) * PI)) * suave(0, .09, (y * 11) % 1 / 11));
  // Manto de plumas en capas
  t.capa(pluma(16), [.42, 0], (pon) => { for (const [y0, y1, r0, r1, n, f] of [[.44, .1, .2, .36, 9, 0], [.58, .27, .185, .335, 10, .3], [.7, .43, .15, .3, 11, .1]]) pon(y0 > .6 ? 'pecho' : 'cadera', .006, (x, y, z) => { const r = hypot(x, z * 1.08), a = atan2(x, z), k = lim((y0 - y) / (y0 - y1)), q = mez(r0, r1, k) + .02 * k * abs(cos(a * n * .5 + f)); return max((r - q) * .85, y - y0, y1 + .07 * (1 - abs(cos(a * n * .5 + f))) - y) * .85; }); }, { caja: [-.5, 0, -.5, .5, .8, .5] });
  t.capa(R.negro, [.5, 0], (pon, par) => { par('brazo', .04, s => cono(esp(S1, s), esp(S2, s), .09, .1)); par('ante', .04, s => cono(esp(S2, s), esp([.55, .285, .02], s), .1, .085)); for (const [dx, dy, dz] of [[.0, -.15, -.05], [-.07, -.14, -.02], [-.14, -.11, .0]]) par('ante', .02, s => { const p = [.55 + dx, .33, -.02], q = [.55 + dx + .02, .33 + dy, dz]; return cono(esp(p, s), esp(q, s), .055, .006); }); });
  t.capa(R.oro, [.45, 0], (pon, par) => { for (const [a, b] of [[[.58, .25, .02], [.655, .2, .07]], [[.58, .25, .02], [.67, .2, .0]], [[.58, .25, .02], [.57, .18, .09]]]) par('ante', .012, s => cono(esp(a, s), esp(b, s), .028, .009)); for (const x of [.09, .15, .21]) par('pie', .012, s => cono([.14 * s, .05, .05], [x * s, .02, .26], .03, .009)); par('pie', .012, s => cono([.14 * s, .05, .05], [.14 * s, .14, .02], .03, .03)); });
  // Gola de plumas claras y broche
  t.capa((x, y, z, n, l) => rampa(R.piedra, l + .06), [.75, 0], (pon) => { for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI, c = cos(a), s = sin(a); pon('pecho', .008, cono([.12 * s, .77, .11 * c], [.255 * s, .665 - .05 * (i % 2), .235 * c], .055, .012)); } }); t.pieza(new T.OctahedronGeometry(.052), 'pecho', A[3], [.15, .6], en(0, .69, .25, null, [.9, 1.2, .6])); t.pieza(new T.TorusGeometry(.052, .012, 8, 20), 'pecho', R.oro[3], [.3, 0], en(0, .69, .245, null, [1, 1.25, 1]));
  // Cabeza y pico
  t.capa((x, y, z, n, l) => rampa(R.negro, l + .05 + .1 * sin(y * 80 + sin(x * 60))), [.45, 0], (pon) => { pon('cabeza', .05, elip([0, .94, .03], [.205, .2, .205])); for (const s of [1, -1]) for (const [y, l] of [[.86, .1], [.93, .12], [.8, .07]]) pon('cabeza', .012, cono([.15 * s, y, -.02], [(.19 + l) * s, y - .06, -.09], .05, .006)); });
  t.capa((x, y, z, n, l) => rampa(R.hueso, l * 1.1 - .1 - .35 * suave(.36, .24, z) - .3 * suave(.008, .0, abs(y - .885 + .55 * (z - .24) ** 2 * 1.2))), [.3, 0], (pon) => { pon('cabeza', .02, curva([[0, .935, .14], [0, .935, .3], [0, .885, .46], [0, .77, .565]], [.095, .078, .05, .004], 16)); pon('cabeza', .02, curva([[0, .87, .16], [0, .855, .3], [0, .81, .42]], [.06, .042, .005], 10)); }, { c: .8 });
  for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(.056, 18, 12), 'cabeza', '#ffe9b0', [.2, .75], en(.13 * s, .985, .165, [0, .7 * s, 0], [1, 1, .55])); t.pieza(new T.SphereGeometry(.034, 14, 10), 'cabeza', '#120a10', [.1, 0], en(.137 * s, .985, .187, [0, .6 * s, 0], [1, 1, .6])); t.bola([.135 * s, 1.0, .208], .009, 'cabeza', '#ffffff', [.2, 1]); }
  // Sombrero de ala ancha, doblado y echado atrás
  const S0 = [0, 1.08, -.02], ala = gira((x, y, z) => { const r = hypot(x, z), a = atan2(x, z), w = .035 * sin(a * 2 + .6) * r / .5 + .02 * sin(a * 5) * suave(.25, .55, r) - .10 * r * r; return max(abs(y - 1.1 - w) - mez(.024, .012, lim(r / .52)), r - .53 - .015 * sin(a * 3)) * .85; }, S0, [-.3, 0, .06]);
  t.capa((x, y, z, n, l) => rampa(A, l + .02 + .06 * sin(y * 30 + x * 12) - .1 * (n[1] < -.2)), [.8, .05], (pon) => { pon('cabeza', .05, ala); pon('cabeza', .03, curva([[0, 1.08, -.05], [0, 1.24, -.1], [.02, 1.42, -.17], [.1, 1.57, -.2], [.24, 1.6, -.17], [.33, 1.52, -.13]], [.235, .185, .13, .085, .05, .006], 22)); });
  t.pieza(new T.TorusGeometry(.222, .034, 8, 30).rotateX(PI / 2), 'cabeza', (x, y, z, n) => rampa(R.cuero, .45 + .35 * n[1] + .1 * n[2]), [.6, 0], en(0, 1.16, -.065, [-.3, 0, .04], [1, 1.35, 1])); t.pieza(new T.TorusGeometry(.045, .012, 6, 4), 'cabeza', R.oro[3], [.25, 0], en(.0, 1.2, .16, [-.3, 0, PI / 4])); 
  t.capa(R.hueso, [.7, .05], (pon) => { pon('cabeza', .01, curva([[-.2, 1.17, -.02], [-.34, 1.34, -.08], [-.4, 1.52, -.18]], [.03, .055, .004], 10, .4)); });
  // Libro al costado y gran pluma de escribir
  t.capa((x, y, z, n, l) => rampa(R.cuero, l + .02), [.6, 0], (pon) => pon('cadera', .004, gira(caja([-.33, .3, .16], [.035, .1, .075], .014), [-.33, .3, .16], [0, .9, .1]))); t.pieza(new T.BoxGeometry(.05, .176, .146), 'cadera', R.hueso[3], [.8, 0], en(-.325, .3, .172, [0, .9, .1]));
  const plu = objeto(o => {
    const eje = y => .1 * (y - .1) ** 2 * 1.2, ancho = y => .15 * sin(PI * lim((y - .06) / 1.02) ** .75) ** .8; campoSuelto(o, (x, y, z) => { const q = x + eje(y), k = ancho(y), m = .012 * sin((y * 1.4 - abs(q) * 1.0) * 60) * suave(.02, .1, abs(q)); return max(abs(q) - k - m, abs(z + .25 * q * q) - .012, .07 - y, y - 1.07) * .75; }, (x, y, z, n, l) => { const q = abs(x + eje(y)); return rampa(A, .82 - .42 * suave(.5, 1.05, y) + .1 * sin((y * 1.4 - q) * 60) - .1 * suave(.02, 0, q)); }, [.7, .12], [-.4, .04, -.05, .2, 1.1, .05], .6);
    o.tubo([-.42, -.2, .1, .4, .7, 1.0].map(y => [-eje(max(y, .1)), y, .008]), .015, '', R.hueso[3], [.4, .1]); o.pieza(new T.ConeGeometry(.024, .13, 8).rotateX(PI), '', R.oro[3], [.25, 0], en(0, -.46, .008)); 
  });
  return { t, objeto: plu };
}

/* 10 · LUMEN, polilla archivera */
export function lumen(A) {
  const t = new Cuerpo(), pelo = (x, y, z, n, l) => rampa(R.hueso, l + .04 + .12 * sin(x * 70 + 2 * sin(y * 50)) * sin(y * 64));
  t.capa((x, y, z, n, l) => rampa(R.tela, l + .1 + .14 * suave(.3, .8, sin(y * 70))), [.7, 0], (pon, par) => { pon('cadera', .06, elip([0, .36, 0], [.17, .15, .15])); pon('pecho', .06, elip([0, .52, 0], [.16, .15, .14])); par('brazo', .03, s => cono(esp([.16, .62, 0], s), esp(S2, s), .056, .046)); par('ante', .02, s => cono(esp(S2, s), esp(S3, s), .046, .05)); par('ante', .02, s => elip(esp(S3, s), [.06, .056, .056])); par('muslo', .03, s => cono([.1 * s, .33, 0], [.125 * s, .19, .03], .08, .06)); par('tibia', .03, s => cono([.125 * s, .19, .03], [.13 * s, .07, 0], .058, .046)); });
  // Pelaje: gola, puños y botas
  t.capa(pelo, [.9, 0], (pon, par) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) { const a = (i + j * .5) / 13 * 2 * PI, c = cos(a), s = sin(a), r = .1 + j * .035; pon('pecho', .02, cono([r * s, .775 - j * .055, r * c], [(r + .115) * s, .755 - j * .09, (r + .105) * c], .055, .01)); } par('pie', .03, s => elip([.14 * s, .06, .04], [.08, .062, .12])); par('tibia', .03, s => elip([.13 * s, .12, .01], [.08, .055, .08])); par('ante', .02, s => elip([.5 * s, .335, .01], [.075, .07, .075])); pon('cadera', .05, elip([0, .29, -.13], [.11, .13, .12])); });
  t.capa(pelo, [.85, 0], (pon) => { pon('cabeza', .05, elip([0, .97, .02], [.245, .225, .225])); pon('cabeza', .06, elip([0, .87, .09], [.16, .1, .14])); for (const [x, y] of [[0, 1.21], [.07, 1.19], [-.07, 1.19]]) pon('cabeza', .03, cono([x, 1.12, .06], [x * 1.6, y + .05, .12], .06, .006)); });
  for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(.1, 24, 16), 'cabeza', (x, y, z) => col('#160b1c').lerp(col(A[1]), .75 * suave(1.0, .88, y)), [.08, .15], en(.135 * s, .975, .155, [0, .55 * s, .12 * s], [.88, 1.12, .7])); t.bola([.115 * s, 1.03, .228], .024, 'cabeza', '#ffffff', [.2, 1]); t.bola([.165 * s, .935, .218], .011, 'cabeza', '#ffffff', [.2, 1]); }
  t.tubo([[-.03, .862, .222], [0, .853, .23], [.03, .862, .222]], .007, 'cabeza', '#4a2a38', [.7, 0]);
  // Antenas de pluma
  for (const [s, l] of LADOS) { const q = u => [(.08 + .3 * u + .03 * sin(u * 3)) * s, 1.13 + .42 * sin(u * 1.75), .06 + .12 * u]; t.tubo([0, .2, .4, .6, .8, 1].map(q), .012, 'oreja' + l, R.hueso[3], [.6, .05]); for (let i = 1; i < 15; i++) { const u = i / 14.5, p = q(u), e = q(min(1.05, u + .03)), d = uni([e[0] - p[0], e[1] - p[1], e[2] - p[2]]), w = .115 * sin(PI * u ** .7) + .015; for (const k of [1, -1]) t.tubo([p, [p[0] - d[1] * w * k * .7 + d[0] * w * .4, p[1] + d[0] * w * k * .7 + d[1] * w * .4, p[2] + .01], [p[0] - d[1] * w * k + d[0] * w * .9, p[1] + d[0] * w * k + d[1] * w * .9, p[2] + .02]], .0075, 'oreja' + l, R.hueso[3], [.7, .08], 5); } }
  // Alas: el color, con sus ojos
  const forma = (u, v, W, H, onda) => { const a = atan2(v, u), r = 1 - .1 * max(0, cos(a * 1.0 + 2.2)) - onda * (.5 + .5 * cos(a * 14)); return (hypot(u / W, v / H) - r) * min(W, H); };
  const ala = (s, c, W, H, gz, ojo, r) => {
    const M = new T.Matrix4().compose(new T.Vector3(c[0] * s, c[1], c[2]), new T.Quaternion().setFromEuler(new T.Euler(-.42, -.32 * s, gz * s, 'YXZ')), new T.Vector3(1, 1, 1)), Mi = M.clone().invert(), loc = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(Mi);
    const e = Mi.elements, f = (x, y, z) => { const u = (e[0] * x + e[4] * y + e[8] * z + e[12]) * s, v = e[1] * x + e[5] * y + e[9] * z + e[13], w = e[2] * x + e[6] * y + e[10] * z + e[14]; return max(forma(u, v, W, H, .035), abs(w - .22 * u * u + .06 * v) - .016) * .8; };
    t.capa((x, y, z, n, l) => { const p = loc(x, y, z), u = p.x * s, v = p.y, d = forma(u, v, W, H, .035), a = atan2(v + H * .5, u + W * 1.05), o = hypot(u - ojo[0], (v - ojo[1]) * .92); let k = .72 - .22 * suave(-W * .6, W, u) + .05 * sin(a * 30); if (d > -.05) k = .16; else if (d > -.075) k = .97; else if (abs(sin(a * 9)) < .12) k -= .16; if (o < r) k = o < r * .38 ? .04 : o < r * .56 ? 1 : o < r * .8 ? .2 : .92; const q = rampa(A, k); if (o < r * .38 && hypot(u - ojo[0] - r * .1, v - ojo[1] - r * .14) < r * .11) return col('#ffffff'); return q; }, [.75, .22], (pon) => pon(s > 0 ? 'alaL' : 'alaR', .001, f), { caja: s > 0 ? [.0, .05, -.6, 1.05, 1.62, .15] : [-1.05, .05, -.6, 0, 1.62, .15], c: .62 });
  };
  for (const s of [1, -1]) { ala(s, [.46, .98, -.27], .44, .3, .52, [.13, .02], .125); ala(s, [.38, .46, -.24], .29, .24, -.5, [.07, -.0], .085); }
  // Banda y tubo de pergaminos; un pergamino abierto en las manos
  t.capa(R.cuero, [.6, 0], (pon) => pon('pecho', .01, (x, y, z) => max(abs(elip([0, .5, 0], [.17, .2, .15])(x, y, z) - .012) - .014, abs(y - .5 - x * .9) - .024)));
  t.pieza(new T.CylinderGeometry(.05, .05, .2, 14), 'cadera', (x, y, z, n) => rampa(R.cuero, .5 + .3 * n[2] + .2 * n[0]), [.6, 0], en(-.19, .35, .08, [.2, 0, .35])); t.pieza(new T.CylinderGeometry(.056, .056, .03, 14), 'cadera', R.oro[3], [.3, 0], en(-.225, .445, .1, [.2, 0, .35]));
  const per = objeto(o => {
    campoSuelto(o, (x, y, z) => max(abs(z - .05 * sin((x + .36) * 8.7)) - .009, abs(y) - .15, abs(x) - .2) * .85, (x, y, z, n) => { const li = abs(((y + 1) % .05) - .025) < .008 && abs(x) < .14 && y < .1 && y > -.11 && sin(x * 57 + Math.floor(y / .05) * 5) > -.6; return n[2] > 0 && li ? col('#6a4a3c') : rampa(R.hueso, .72 + .2 * n[2] - .2 * suave(.13, .15, abs(y))); }, [.85, .08], [-.24, -.18, -.1, .24, .18, .1], .5);
    for (const s of [1, -1]) { o.pieza(new T.CylinderGeometry(.032, .032, .33, 14), '', (x, y, z, n) => rampa(R.hueso, .6 + .25 * n[2] + .1 * n[0]), [.8, .05], en(.205 * s, 0, .05 * sin((.205 * s + .36) * 8.7))); for (const y of [.185, -.185]) o.bola([.205 * s, y, .05 * sin((.205 * s + .36) * 8.7)], .028, '', R.oro[2], [.3, 0]); }
    o.pieza(new T.CylinderGeometry(.034, .034, .014, 14).rotateX(PI / 2), '', A[2], [.3, .3], en(.09, -.11, .06));
  });
  return { t, objeto: per };
}
