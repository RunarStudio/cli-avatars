// Cuerpos del 1 al 5: cada función esculpe uno con la paleta A de su IA y devuelve el cuerpo (t) y lo que lleva (objeto).
import { T, R, Cuerpo, objeto, campoSuelto, caja, gira, curva, en, esp, LADOS, S1, S2, S3, elip, cono, une, lim, rampa, col, suave, mez, hypot, soga, paja, ACERO } from './escultor.js';
const { max, min, abs, sin, cos, PI, atan2 } = Math;

/* 1 · CINDER, caballero de runas: una armadura vacía con un fuego por cabeza */
export function cinder(A) {
  const t = new Cuerpo();
  const f = t.capa(R.negro, [.6, 0], (pon, par) => {
    pon('cadera', .04, elip([0, .37, 0], [.19, .13, .15])); pon('pecho', .06, elip([0, .56, .01], [.2, .17, .16]));
    par('brazo', .04, s => cono(esp(S1, s), esp(S2, s), .075, .07)); par('ante', .03, s => cono(esp(S2, s), esp(S3, s), .062, .06));
    par('muslo', .04, s => cono([.11 * s, .33, 0], [.125 * s, .19, .03], .1, .085)); par('tibia', .03, s => cono([.125 * s, .19, .03], [.13 * s, .08, 0], .08, .07));
  });
  // Placas
  const g = t.capa(R.hierro, [.34, 0], (pon, par, menos) => {
    pon('pecho', .02, elip([0, .6, .03], [.255, .165, .185])); pon('pecho', .015, gira(caja([0, .47, .05], [.17, .045, .15], .04), [0, .47, .05], [.1, 0, 0]));
    par('brazo', .02, s => elip([.275 * s, .69, 0], [.165, .12, .17])); par('brazo', .012, s => gira(elip([.33 * s, .6, 0], [.13, .05, .15]), [.33 * s, .6, 0], [0, 0, -.6 * s]));
    pon('brazoL', .015, curva([[.3, .76, 0], [.38, .9, -.02], [.4, 1.06, -.04]], [.05, .035, .004])); pon('brazoL', .015, curva([[.4, .7, .02], [.52, .78, 0], [.58, .9, -.02]], [.042, .028, .004]));
    pon('brazoR', .015, curva([[-.3, .76, 0], [-.38, .87, -.02], [-.4, .98, -.04]], [.045, .03, .004]));
    par('ante', .02, s => cono([.43 * s, .4, .005], [.55 * s, .28, .015], .075, .098)); par('ante', .02, s => elip(esp([.595, .245, .02], s), [.088, .078, .08])); for (const [a, b] of [[[.63, .22, .07], [.65, .145, .1]], [[.655, .22, .03], [.69, .14, .045]], [[.645, .215, -.02], [.675, .14, -.025]], [[.56, .22, .075], [.55, .155, .12]]]) par('ante', .01, s => cono(esp(a, s), esp(b, s), .038, .03));
    par('tibia', .015, s => cono([.125 * s, .2, .045], [.135 * s, .09, .015], .088, .1)); par('tibia', .02, s => elip([.125 * s, .215, .085], [.07, .07, .06]));
    par('pie', .02, s => cono([.135 * s, .05, -.03], [.155 * s, .045, .15], .075, .07)); par('pie', .01, s => elip([.16 * s, .045, .2], [.07, .045, .07]));
    // Gorjal abierto por arriba: de ahí sale el fuego
    pon('pecho', .01, (x, y, z) => { const r = hypot(x, z + .01), k = mez(.17, .25, lim((y - .72) / .16)); return max(abs(r - k - .03) - .022, abs(y - .775) - .07 - .03 * cos(atan2(x, z) * 2)) * .9; });
    menos(caja([0, .6, .27], [.006, .2, .1], .002));
  }, { c: .9 });
  // Faldar de láminas
  t.capa(R.hierro, [.36, 0], (pon) => { for (const [a, l] of [[0, .13], [.75, .15], [-.75, .15], [1.6, .14], [-1.6, .14], [3.1, .15]]) pon('cadera', .006, gira(gira(caja([0, .33, .2], [.085, l * .62, .016], .015), [0, .42, .2], [-.22, 0, 0]), [0, .33, 0], [0, a, 0])); });
  t.pieza(new T.TorusGeometry(.205, .026, 8, 28).rotateX(PI / 2), 'cadera', (x, y, z, n) => rampa(R.cuero, .5 + .3 * n[1]), [.6, 0], en(0, .43, .01, null, [1.02, 1, .85])); t.pieza(new T.OctahedronGeometry(.05), 'cadera', A[3], [.2, .8], en(0, .43, .19, null, [1, 1.2, .6]));
  // Runas del peto y las hombreras
  for (const s of [1, -1]) t.trazo(g, [[.07 * s, .7], [.13 * s, .62], [.06 * s, .55], [.1 * s, .49]], .011, 'pecho', A[3], [.3, 1]);
  t.trazo(g, [[-.035, .66], [0, .7], [.035, .66], [0, .6], [-.035, .66]], .009, 'pecho', A[4], [.3, 1]); t.trazo(g, [[0, .6], [0, .5]], .009, 'pecho', A[4], [.3, 1]);
  for (const s of [1, -1]) t.trazo(g, [[.24 * s, .74], [.3 * s, .69], [.25 * s, .64]], .01, s > 0 ? 'brazoL' : 'brazoR', A[3], [.3, 1]);
  // Fuego: brota del yelmo abierto y cae por la nuca
  const llama = (d) => (x, y, z, n, luz) => rampa(A, .84 + d + .16 * suave(1.24, 1.08, y) - .5 * suave(1.2, 1.8, y) - .14 * suave(.1, .32, abs(x)) + .95 * (luz - .6) - .2 * suave(-.05, -.25, z));
  t.capa(llama(0), [.5, .9], (pon) => {
    pon('cabeza', .05, elip([0, 1.1, -.01], [.2, .14, .19]));
    pon('orejaL', .03, curva([[.03, 1.12, 0], [.14, 1.34, -.02], [.0, 1.55, -.05], [.12, 1.88, -.12]], [.17, .14, .085, .003], 18)); pon('orejaR', .025, curva([[-.09, 1.1, .02], [-.24, 1.27, 0], [-.16, 1.45, -.03], [-.3, 1.7, -.07]], [.12, .095, .058, .003], 16));
    pon('orejaL', .025, curva([[.12, 1.08, 0], [.28, 1.2, -.02], [.25, 1.36, -.05], [.39, 1.56, -.08]], [.11, .08, .05, .003], 16)); pon('cabeza', .025, curva([[-.03, 1.12, .1], [-.09, 1.27, .13], [-.03, 1.4, .1], [-.09, 1.54, .05]], [.1, .075, .045, .003], 12)); pon('cabeza', .025, curva([[.08, 1.12, .1], [.13, 1.24, .12], [.1, 1.34, .1], [.17, 1.45, .06]], [.09, .06, .036, .003], 12));
    pon('cabeza', .035, curva([[0, 1.1, -.12], [-.1, 1.3, -.24], [.02, 1.46, -.34], [-.05, 1.66, -.46]], [.15, .11, .06, .003], 14)); for (const [x, k] of [[0, 1], [.14, .8], [-.14, .85]]) pon('cabeza', .03, curva([[x, 1.02, -.16], [x * 1.3, .98, -.33], [x * 1.1, 1.08, -.45 * k], [x * 1.6, 1.2, -.58 * k]], [.12, .09, .055, .003], 12));
  }, { c: .8, caja: [-.7, .7, -.75, .7, 2, .5] });
  // Yelmo: visera en T encendida por dentro y corona de púas
  t.capa((x, y, z) => rampa(A, 1 - .45 * suave(.05, .17, abs(y - .97)) - .2 * suave(.06, .16, abs(x))), [.5, 1], (pon) => pon('cabeza', .02, elip([0, .96, .02], [.185, .2, .185])));
  t.capa(R.hierro, [.3, 0], (pon, par, menos) => {
    pon('cabeza', .02, (x, y, z) => { const r = hypot(x, (z - .01) * (z > 0 ? .96 : 1.02)), k = mez(.17, .228, suave(.76, 1.04, y)) - .02 * suave(1.06, 1.16, y); return max(abs(r - k) - .021, y - 1.13 - .035 * cos(atan2(x, z) * 7), .755 + .1 * suave(.1, -.1, z) - y - .05 * suave(.1, .0, abs(x)) * (z > 0)) * .85; });
    pon('cabeza', .012, (x, y, z) => { const r = hypot(x, z - .01); return max(abs(r - .232) - .026, abs(y - 1.065) - .026) * .9; }); pon('cabeza', .012, curva([[0, 1.1, .225], [0, .96, .262], [0, .88, .25]], [.022, .026, .012], 8));
    for (const [x, y] of [[-.05, 0], [.05, 0]]) menos(gira(caja([.095 * Math.sign(x), .98, .22], [.066, .026, .12], .018), [.095 * Math.sign(x), .98, .2], [0, 0, .3 * Math.sign(x)])); menos(caja([0, .84, .24], [.024, .1, .12], .012)); for (const s of [1, -1]) for (const k of [0, 1]) menos(gira(caja([.105 * s, .87 - k * .042, .2], [.03, .009, .1], .006), [.105 * s, .87 - k * .042, .2], [0, 0, -.2 * s]));
    for (const s of [1, -1]) pon('cabeza', .015, curva([[.22 * s, 1.06, .02], [.36 * s, 1.1, .03], [.42 * s, 1.24, .05], [.38 * s, 1.36, .07]], [.055, .048, .03, .003], 12));
  }, { c: .75 });
  for (const s of [1, -1]) t.pieza(new T.SphereGeometry(.04, 14, 8), 'cabeza', '#fffbe8', [.4, 1], en(.085 * s, .98, .185, [0, .3 * s, .3 * s], [1.3, .5, .5]));
  // Mandoble
  const hoja = (x, y) => { const k = lim((y - .16) / .95); return max(abs(x) - mez(.082, .066, k), y - 1.12 + abs(x) * 1.1, .14 - y); };
  const espada = objeto(o => {
    campoSuelto(o, (x, y, z) => max(hoja(x, y), abs(z) - .026 + .02 * suave(.03, .09, abs(x))) * .8, (x, y, z, n, l) => rampa(ACERO, .34 + .5 * suave(.045, .07, abs(x)) + .12 * n[0]), [.22, 0], [-.14, .1, -.05, .14, 1.16, .05], .7);
    campoSuelto(o, (x, y, z) => une(une(gira(caja([0, .13, 0], [.2, .026, .035], .02), [0, .13, 0], [0, 0, 0])(x, y - .5 * x * x * 2, z), elip([0, -.2, 0], [.048, .048, .048])(x, y, z), .01), elip([0, .13, 0], [.06, .05, .05])(x, y, z), .02), R.oro, [.3, 0], [-.26, -.28, -.08, .26, .28, .08]);
    o.pieza(new T.CylinderGeometry(.027, .027, .3, 10), '', R.cuero[2], [.8, 0], en(0, -.03, 0));
    for (const z of [.03, -.03]) for (const y of [.3, .5, .7, .9]) { o.pieza(new T.OctahedronGeometry(.03), '', A[3], [.3, 1], en(0, y, z, null, [.55, 1.9, .3])); o.pieza(new T.OctahedronGeometry(.02), '', A[4], [.3, 1], en(0, y + .1, z, null, [1, 1, .3])); }
  });
  return { t, objeto: espada };
}

/* 2 · KABUTO, samurái */
export function kabuto(A) {
  const t = new Cuerpo(), bandas = (x, y, z, n, luz, k) => rampa(A, luz * .95 - .02 - .34 * suave(.35, .0, abs(((k % 1) + 1) % 1 - .02)));
  t.capa(R.tela, [.85, 0], (pon, par) => {
    pon('pecho', .06, elip([0, .56, 0], [.2, .19, .15])); pon('cadera', .05, elip([0, .37, 0], [.21, .12, .16]));
    par('brazo', .03, s => cono(esp(S1, s), esp(S2, s), .085, .1)); par('ante', .03, s => cono(esp(S2, s), esp([.5, .33, .01], s), .095, .11));
    par('muslo', .03, s => cono([.11 * s, .33, 0], [.14 * s, .2, .02], .12, .135)); par('tibia', .04, s => cono([.14 * s, .2, .02], [.15 * s, .1, .01], .135, .15));
  });
  t.capa(R.hueso, [.6, 0], (pon, par) => { par('ante', .02, s => elip(esp([.595, .235, .02], s), [.07, .068, .068])); par('pie', .02, s => cono([.14 * s, .045, -.02], [.16 * s, .04, .14], .055, .06)); });
  t.capa(R.cuero, [.8, 0], (pon, par) => par('pie', .01, s => caja([.152 * s, .008, .06], [.075, .014, .15], .01)));
  // Coraza y faldón de láminas lacadas
  const lam = (y, p) => abs(((y / p) % 1 + 1) % 1 - .5) * 2;
  t.capa((x, y, z, n, l) => bandas(x, y, z, n, l, y / .066), [.3, .04], (pon) => pon('pecho', .02, (x, y, z) => max(elip([0, .57, .01], [.245, .21, .19])(x, y, z) - .012 * (1 - lam(y, .066) ** 3), y - .7, .43 - y) * .9));
  t.capa((x, y, z, n, l) => bandas(x, y, z, n, l, y / .062), [.3, .04], (pon) => { for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + PI / 7 * 0; pon('cadera', .002, gira(gira((x, y, z) => caja([0, .315, .205], [.093 + .05 * (.4 - y), .11, .014], .012)(x, y, z) - .01 * (1 - lam(y, .062) ** 3), [0, .42, .2], [-.38, 0, 0]), [0, .3, 0], [0, a, 0])); } });
  t.pieza(new T.TorusGeometry(.215, .032, 8, 28).rotateX(PI / 2), 'cadera', (x, y, z, n) => rampa(R.hueso, .55 + .3 * n[1]), [.7, 0], en(0, .43, .01, null, [1.02, 1.1, .86])); for (const s of [1, -1]) t.tubo([[.0, .43, .2], [.07 * s, .47, .23], [.1 * s, .42, .23], [.0, .43, .21], [.05 * s, .32, .25], [.08 * s, .24, .27]], .017, 'cadera', R.hueso[3], [.7, 0]);
  // Sode: las dos planchas de los hombros
  t.capa((x, y, z, n, l) => bandas(x, y, z, n, l, (y * .85 - abs(x) * .5) / .066), [.3, .04], (pon, par) => par('brazo', .01, s => gira((x, y, z) => caja([.36 * s, .6, 0], [.022, .165, .165], .02)(x, y, z) + .14 * z * z - .01 * (1 - lam(y, .066) ** 3), [.36 * s, .6, 0], [0, 0, .52 * s])));
  t.capa(R.oro, [.3, 0], (pon, par) => par('brazo', .01, s => curva([[.24 * s, .755, .17], [.27 * s, .765, 0], [.24 * s, .755, -.17]], [.024, .028, .024])));
  // Cara: máscara de guerra
  t.capa(R.negro, [.5, 0], (pon) => { pon('cabeza', .04, elip([0, .95, .03], [.22, .21, .21])); });
  t.capa(R.hierro, [.3, 0], (pon, par, menos) => { pon('cabeza', .03, elip([0, .87, .11], [.17, .12, .165])); pon('cabeza', .025, elip([0, .925, .27], [.036, .05, .04])); for (const s of [1, -1]) { pon('cabeza', .02, elip([.1 * s, .91, .2], [.06, .035, .05])); } menos(curva([[-.09, .825, .27], [0, .845, .3], [.09, .825, .27]], [.018, .024, .018], 8)); });
  for (const s of [1, -1]) { t.tubo([[.012 * s, .885, .29], [.08 * s, .885, .3], [.14 * s, .84, .3], [.2 * s, .86, .28]], .016, 'cabeza', R.hueso[3], [.7, 0]); t.pieza(new T.SphereGeometry(.036, 14, 8), 'cabeza', '#fff6d8', [.3, 1], en(.09 * s, .985, .222, [0, .35 * s, .32 * s], [1.35, .55, .6])); }
  // Casco: cuenco con nervios, visera y cubrenuca en tres vuelos
  t.capa((x, y, z, n, l) => rampa(R.hierro, l + .06), [.26, 0], (pon) => {
    pon('cabeza', .012, (x, y, z) => max(elip([0, 1.06, -.005], [.295, .27, .295])(x, y, z) - .012 * max(0, cos(atan2(x, z) * 9)) * suave(1.33, 1.2, y), 1.035 - y));
    pon('cabeza', .01, (x, y, z) => { const r = hypot(x, z - .02), a = abs(atan2(x, z)); return max(abs(y - 1.05 + .35 * (r - .3)) - .014, r - .4 + .05 * a, .24 - r, a - 1.15) * .8; }); pon('cabeza', .01, elip([0, 1.33, -.005], [.055, .035, .055]));
  });
  t.capa((x, y, z, n, l) => rampa(A, l - .04 - .3 * suave(.012, 0, min(abs(y - .985), abs(y - .9), abs(y - .815)) - .004)), [.3, .04], (pon) => { for (const [y, r] of [[1.0, .31], [.915, .365], [.83, .425]]) pon('cabeza', .004, (x, Y, z) => { const q = hypot(x, z + .01), a = abs(atan2(x, z + .01)); return max(abs(q - r - (y - Y) * .55) - .016, abs(Y - y) - .055, .74 + (1 - y) * .5 - a) * .8; }); });
  for (const s of [1, -1]) t.capa(R.oro, [.3, 0], (pon) => pon('cabeza', .01, gira(caja([.265 * s, 1.03, .2], [.055, .07, .014], .014), [.265 * s, 1.03, .2], [0, .75 * s, -.25 * s])));
  // Media luna del casco
  t.capa((x, y, z, n, l) => rampa(R.oro, l + .02), [.22, .1], (pon) => { for (const [s, l] of LADOS) pon('cabeza', .02, curva([[0, 1.17, .315], [.16 * s, 1.2, .32], [.31 * s, 1.36, .3], [.36 * s, 1.56, .25], [.3 * s, 1.74, .2]], [.06, .058, .048, .032, .003], 18, 2.4)); pon('cabeza', .02, elip([0, 1.17, .32], [.065, .065, .035])); }, { c: .8 });
  t.pieza(new T.SphereGeometry(.036, 14, 10), 'cabeza', A[3], [.2, .7], en(0, 1.17, .35));
  // Katana en la mano y vaina al cinto
  t.tubo([[.2, .47, .16], [.27, .41, -.06], [.32, .33, -.3], [.35, .22, -.52]], .028, 'cadera', A[1], [.25, 0]); t.tubo([[.35, .23, -.5], [.355, .2, -.55]], .032, 'cadera', R.oro[2], [.3, 0]);
  const kat = objeto(o => {
    const cur = y => .13 * (y - .1) ** 2; campoSuelto(o, (x, y, z) => { const q = x + cur(y), k = lim((y - .08) / .85); return max(abs(q) - .032, abs(z) - .011 * suave(-.034, .01, q) - .002, y - .92 + max(0, .03 - q) * .9, .06 - y) * .8; }, (x, y, z, n) => rampa(ACERO, .55 + .45 * suave(.004, -.012, x + cur(y))), [.12, .12], [-.2, .03, -.04, .07, .97, .04], .55);
    o.pieza(new T.CylinderGeometry(.062, .062, .016, 20), '', R.oro[2], [.3, 0], en(0, .06, 0)); o.pieza(new T.CylinderGeometry(.024, .026, .3, 10), '', (x, y) => col(sin(y * 95) > 0 ? A[2] : R.hueso[3]), [.8, 0], en(0, -.09, 0));
  });
  return { t, objeto: kat };
}

/* 3 · GONG, oni */
export function gong(A) {
  const t = new Cuerpo();
  const f = t.capa((x, y, z, n, luz) => { const pan = suave(.22, .06, abs(x)) * suave(.05, .2, z) * suave(.34, .44, y) * suave(.72, .6, y); const k = rampa(A, luz * 1.02 - .02 + .12 * pan - .22 * suave(.26, .08, y) - .2 * suave(.5, .6, abs(x)) * (y < .5)); const raya = suave(.55, .85, sin(abs(x) * 34 + y * 21 + 1.6 * sin(y * 17))) * max(suave(.2, .27, abs(x)) * suave(.4, .5, y) * suave(.86, .78, y), suave(-.02, -.12, z)); k.lerp(rampa(A, luz - .55), .75 * raya); return k.lerp(col(A[0]), .5 * suave(.02, 0, abs(hypot(x, (y - .47) * 1.1) - .0) - .012) * (z > .2)); }, [.55, 0], (pon, par, menos) => {
    pon('cadera', .05, elip([0, .37, 0], [.24, .16, .2])); pon('pecho', .08, elip([0, .5, .07], [.3, .23, .25])); pon('pecho', .07, elip([0, .69, -.03], [.31, .15, .2])); for (const s of [1, -1]) pon('pecho', .05, elip([.12 * s, .69, .1], [.13, .09, .09]));
    par('brazo', .07, s => elip([.265 * s, .67, -.01], [.13, .125, .13])); par('brazo', .05, s => cono(esp(S1, s), esp(S2, s), .11, .092)); par('ante', .05, s => cono(esp([.4, .43, 0], s), esp([.54, .29, .01], s), .1, .085)); par('ante', .03, s => elip(esp(S3, s), [.105, .1, .1]));
    for (const [a, b] of [[[.63, .22, .08], [.655, .15, .12]], [[.665, .22, .035], [.7, .145, .055]], [[.655, .21, -.02], [.69, .145, -.02]], [[.56, .22, .09], [.55, .16, .13]]]) par('ante', .02, s => cono(esp(a, s), esp(b, s), .042, .034));
    par('muslo', .05, s => cono([.12 * s, .32, 0], [.14 * s, .19, .03], .135, .11)); par('tibia', .04, s => cono([.14 * s, .19, .03], [.145 * s, .07, 0], .105, .085)); par('pie', .03, s => cono([.145 * s, .055, -.02], [.17 * s, .05, .15], .075, .08)); for (const [x, z] of [[.115, .215], [.175, .235], [.235, .2]]) par('pie', .015, s => elip([x * s, .045, z], [.042, .045, .05]));
    // Cabeza baja y ancha, mandíbula de buey
    pon('cabeza', .06, elip([0, .99, .04], [.26, .2, .23])); pon('cabeza', .06, elip([0, .87, .12], [.255, .125, .19])); pon('cabeza', .04, elip([0, .945, .29], [.075, .05, .06])); for (const s of [1, -1]) { pon('cabeza', .03, elip([.05 * s, .93, .3], [.04, .034, .04])); pon('cabeza', .035, gira(elip([.115 * s, 1.055, .22], [.125, .05, .085]), [.115 * s, 1.05, .235], [0, 0, .46 * s])); pon('cabeza', .04, elip([.17 * s, .92, .18], [.08, .06, .07])); par('oreja', .03, q => curva([[.24 * q, .97, .02], [.34 * q, 1.0, -.02], [.42 * q, 1.05, -.05]], [.055, .045, .008])); }
    for (const s of [1, -1]) menos(elip([.105 * s, 1.005, .275], [.06, .034, .05])); menos(curva([[-.17, .835, .28], [-.09, .86, .33], [0, .85, .34], [.09, .86, .33], [.17, .835, .28]], [.012, .018, .02, .018, .012]));
  });
  t.capa(R.hueso, [.35, 0], (pon) => { for (const s of [1, -1]) { pon('cabeza', .01, curva([[.13 * s, 1.12, .14], [.2 * s, 1.22, .2], [.27 * s, 1.37, .18], [.25 * s, 1.55, .08]], [.075, .066, .045, .003], 16)); pon('cabeza', .005, curva([[.125 * s, .82, .3], [.155 * s, .89, .34], [.15 * s, .985, .345]], [.036, .03, .003], 8)); pon('cabeza', .005, curva([[.05 * s, .835, .325], [.055 * s, .88, .345]], [.022, .003], 4)); } }, { c: .8 });
  for (const s of [1, -1]) { for (const y of [0, 1, 2]) t.pieza(new T.TorusGeometry(.07 - y * .008, .009, 6, 16), 'cabeza', R.oro[2], [.3, 0], new T.Matrix4().compose(new T.Vector3((.155 + y * .022) * s, 1.155 + y * .03, .165 + y * .013), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(.5 * s, .75, .4).normalize()), new T.Vector3(1, 1, 1)));
    t.pieza(new T.SphereGeometry(.036, 14, 10), 'cabeza', '#fff3c0', [.25, 1], en(.108 * s, .995, .245, [0, .3 * s, .4 * s], [1.2, .6, .7])); t.bola([.1 * s, .993, .272], .012, 'cabeza', '#1a0a10'); }
  // Melena
  t.capa((x, y, z, n, l) => rampa(R.hueso, l * .95 - .02 + .1 * sin(x * 55 + y * 40) - .25 * suave(1.0, .75, y)), [.7, 0], (pon) => { for (const [x, a, h, z0] of [[0, .03, 1.62, .06], [.08, .2, 1.52, .05], [-.08, -.17, 1.55, .05], [.16, .42, 1.36, 0], [-.16, -.41, 1.38, 0], [.2, .56, 1.12, -.06], [-.2, -.55, 1.14, -.06], [.2, .5, .88, -.08], [-.2, -.5, .88, -.08], [0, .08, 1.3, -.1], [.12, .3, .84, -.12], [-.12, -.3, .82, -.12], [0, 0, .74, -.14]]) pon('cabeza', .035, curva([[x, 1.1, z0], [x * .7 + a * .5, (1.12 + h) / 2 + .04, z0 - .14], [a, h, z0 - .25]], [.11, .085, .004], 9)); });
  // Taparrabos, soga y collar de cuentas
  t.capa(R.hueso, [.85, 0], (pon) => { pon('cadera', .02, gira((x, y, z) => caja([0, .27, .245], [.1 + .03 * sin(y * 30), .12, .012], .012)(x, y, z), [0, .38, .24], [-.1, 0, 0])); }); t.pieza(soga(.275, .052, 16, 1, .9), 'cadera', paja, [.85, 0], en(0, .405, .03)); t.capa(R.cuero, [.85, 0], (pon) => pon('cadera', .02, (x, y, z) => { const r = hypot(x, z * 1.1), a = atan2(x, z); return max(abs(r - .27 - (.4 - y) * .22) - .014, y - .41, .25 + .05 * abs(sin(a * 4)) - y) * .85; }));
  for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI, q = [.235 * sin(a), .77 - .075 * cos(a), .02 + .23 * cos(a)]; t.bola(q, i ? .04 : .056, 'pecho', i ? (x, y, z, n) => rampa(R.negro, .55 + .4 * n[1]) : (x, y, z, n) => rampa(R.oro, .5 + .4 * n[1]), [.25, 0]); }
  for (const [s, l] of LADOS) t.pieza(new T.CylinderGeometry(.103, .118, .1, 18, 1, false), 'ante' + l, (x, y, z, n) => rampa(R.oro, .4 + .35 * n[1] + .2 * n[2]), [.3, 0], new T.Matrix4().compose(new T.Vector3(.5 * s, .33, .01), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(.7 * s, -.7, .05).normalize()), new T.Vector3(1, 1, 1)));
  // Garrote
  const gar = objeto(o => { campoSuelto(o, (x, y, z) => { const r = mez(.045, .125, lim((y - .06) / .7)), a = atan2(x, z); return max(hypot(x, z) * (1 - .05 * cos(a * 8)) - r, y - .92, .02 - y) * .9; }, R.hierro, [.4, 0], [-.17, 0, -.17, .17, .96, .17]); o.pieza(new T.CylinderGeometry(.034, .034, .34, 10), '', (x, y) => col(sin(y * 80) > 0 ? R.cuero[2] : R.cuero[1]), [.8, 0], en(0, -.1, 0)); o.pieza(new T.TorusGeometry(.045, .018, 8, 16), '', R.oro[2], [.3, 0], en(0, -.29, 0)); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const y = .3 + j * .17, a = (i + j * .5) / 6 * 2 * PI, r = mez(.045, .125, lim((y - .06) / .7)); o.pieza(new T.ConeGeometry(.032, .075, 7), '', (x, Y, z, n) => rampa(R.oro, .6 + .3 * n[1]), [.3, 0], new T.Matrix4().compose(new T.Vector3(r * sin(a), y, r * cos(a)), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(sin(a), 0, cos(a))), new T.Vector3(1, 1, 1))); } });
  return { t, objeto: gar };
}

/* 4 · WISP, espíritu pequeño */
export function wisp(A) {
  const t = new Cuerpo();
  t.capa((x, y, z, n, luz) => { const c = suave(.34, .72, y); return rampa(A, .3 + .42 * c + .5 * (luz - .5) + .16 * suave(.3, 0, hypot(x, y - .95)) - .14 * suave(1.25, 1.6, y)); }, [.45, .42], (pon, par) => {
    pon('cabeza', .06, elip([0, .96, .02], [.31, .27, .27])); pon('pecho', .1, elip([0, .66, .01], [.23, .2, .19])); pon('cadera', .1, elip([0, .47, -.01], [.2, .15, .16]));
    pon('orejaL', .1, curva([[0, 1.12, -.02], [-.06, 1.36, -.06], [.06, 1.53, -.1], [.23, 1.5, -.12], [.25, 1.38, -.12]], [.19, .125, .08, .05, .016], 20));
    pon('musloL', .09, curva([[.03, .42, -.02], [.05, .26, -.05], [.02, .18, -.075]], [.17, .12, .1], 8)); pon('tibiaL', .04, curva([[.02, .18, -.075], [-.05, .12, -.1], [-.2, .1, -.12], [-.3, .18, -.12]], [.1, .08, .045, .006], 14)); pon('musloR', .05, curva([[-.1, .42, 0], [-.17, .3, .0], [-.15, .2, .02]], [.1, .06, .008], 8)); pon('musloL', .05, curva([[.12, .42, .02], [.19, .3, .03], [.25, .24, .03]], [.1, .055, .006], 8));
    par('brazo', .06, s => cono(esp([.17, .66, 0], s), esp(S2, s), .085, .065)); par('ante', .04, s => cono(esp(S2, s), esp([.58, .25, .02], s), .065, .075));
  }, { caja: [-.8, .02, -.5, .8, 1.7, .5] });
  for (const s of [1, -1]) { t.pieza(new T.SphereGeometry(.075, 20, 14), 'cabeza', '#1a0d1e', [.12, 0], en(.12 * s, .96, .255, [-.02, .42 * s, .06 * s], [.82, 1.25, .45])); t.bola([.1 * s + .012, 1.005, .287], .019, 'cabeza', '#ffffff', [.2, 1]); t.bola([.14 * s + .01, .925, .272], .009, 'cabeza', '#ffffff', [.2, 1]); t.pieza(new T.SphereGeometry(.045, 12, 8), 'cabeza', A[4], [.6, .5], en(.215 * s, .875, .195, [0, .75 * s, 0], [1, .5, .3])); }
  t.pieza(new T.SphereGeometry(.03, 14, 10), 'cabeza', '#1a0d1e', [.2, 0], en(0, .868, .275, null, [.8, 1, .5]));
  // Soga trenzada con papeles plegados
  t.pieza(soga(.232, .056, 15, 1, .92), 'pecho', paja, [.85, 0], en(0, .715, .015, [.1, 0, 0]));
  for (const x of [-.13, 0, .13]) { const z = .225 + .02 * (x === 0), s = new T.Shape([[-.03, 0], [.03, 0], [.03, -.055], [.065, -.055], [.03, -.12], [.055, -.12], [0, -.2], [.012, -.13], [-.025, -.13], [0, -.065], [-.03, -.065]].map(p => new T.Vector2(...p))); t.pieza(new T.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false }), 'pecho', '#fbf4e6', [.8, .25], en(x, .69, z, [-.16, x * 2, x * .9])); }
  for (const [x, y, z, r] of [[-.5, 1.12, .05, .06], [.46, 1.3, -.02, .045], [-.4, 1.42, -.1, .032]]) t.capa((X, Y, Z) => rampa(A, .98 - .5 * suave(y, y + r * 2.4, Y)), [.4, .95], (pon) => { pon('cabeza', .02, elip([x, y, z], [r, r, r])); pon('cabeza', .03, curva([[x, y, z], [x + r * .7, y + r * 1.5, z], [x - r * .1, y + r * 3, z]], [r * .85, r * .5, .002], 6)); }, { caja: [x - .2, y - .12, z - .15, x + .2, y + .25, z + .15], c: .6 });
  // Farol de hierro
  const far = objeto(o => {
    o.tubo([[0, .03, 0], [.03, -.02, 0], [0, -.07, 0], [-.0, -.1, 0]], .01, '', R.hierro[2]); o.pieza(new T.TorusGeometry(.05, .012, 8, 18), '', (x, y, z, n) => rampa(R.hierro, .6 + .3 * n[1]), [.3, 0], en(0, -.14, 0));
    o.pieza(new T.ConeGeometry(.17, .11, 6), '', (x, y, z, n) => rampa(R.hierro, .5 + .3 * n[1] + .1 * n[0]), [.35, 0], en(0, -.235, 0)); o.pieza(new T.CylinderGeometry(.135, .12, .03, 6), '', R.hierro[2], [.35, 0], en(0, -.53, 0)); o.pieza(new T.CylinderGeometry(.105, .09, .22, 6), '', (x, y) => col('#fff3cf').lerp(col('#ffcf87'), suave(.06, .13, abs(y + .4))), [.3, 1], en(0, -.4, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; o.pieza(new T.CylinderGeometry(.011, .011, .24, 6), '', R.hierro[3], [.3, 0], en(.118 * sin(a), -.4, .118 * cos(a))); }
  });
  return { t, objeto: far };
}

/* 5 · NEEDLE, heroína araña original: capucha, máscara de ocho ojos, cuatro patas y una aguja */
export function needle(A) {
  const t = new Cuerpo();
  t.capa(R.negro, [.55, 0], (pon, par) => {
    pon('cadera', .05, elip([0, .37, 0], [.155, .11, .125])); pon('pecho', .06, elip([0, .5, .0], [.125, .14, .1])); pon('pecho', .06, elip([0, .62, 0], [.18, .11, .125]));
    par('brazo', .04, s => cono(esp([.17, .63, 0], s), esp(S2, s), .06, .048)); par('ante', .02, s => cono(esp(S2, s), esp(S3, s), .05, .052)); par('muslo', .04, s => cono([.1 * s, .33, 0], [.125 * s, .19, .03], .085, .065)); par('tibia', .03, s => cono([.125 * s, .19, .03], [.13 * s, .07, 0], .062, .048));
  });
  t.capa(R.hueso, [.8, 0], (pon, par) => { par('ante', .01, s => cono(esp([.44, .39, .005], s), esp([.55, .28, .015], s), .06, .066)); par('ante', .02, s => elip(esp(S3, s), [.066, .062, .062])); par('tibia', .01, s => cono([.128 * s, .16, .025], [.13 * s, .07, .0], .072, .062)); par('pie', .02, s => cono([.13 * s, .045, -.02], [.15 * s, .04, .14], .052, .05)); });
  for (const [s, l] of LADOS) for (const k of [0, 1, 2]) t.pieza(new T.TorusGeometry(.0655 + k * .001, .009, 6, 18), 'ante' + l, R.cuero[1], [.7, 0], new T.Matrix4().compose(new T.Vector3((.46 + k * .035) * s, .37 - k * .035, .006), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(.7 * s, -.7, .05).normalize()), new T.Vector3(1, 1, 1)));
  // Faldón corto, cinto y carrete
  t.capa((x, y, z, n, l) => rampa(R.tela, l + .12), [.85, 0], (pon) => pon('cadera', .02, (x, y, z) => { const r = hypot(x, z * 1.15), a = atan2(x, z); return max(abs(r - .165 - (.42 - y) * .5) - .013, y - .42, .22 + .09 * abs(sin(a * 1.5 + .8)) - y) * .85; }));
  t.pieza(new T.TorusGeometry(.158, .022, 8, 24).rotateX(PI / 2), 'cadera', (x, y, z, n) => rampa(R.cuero, .55 + .3 * n[1]), [.6, 0], en(0, .43, 0, null, [1, 1.1, .84])); t.pieza(new T.CylinderGeometry(.05, .05, .1, 16), 'cadera', (x, y) => rampa(A, .6 + .12 * sin(y * 260)), [.6, .15], en(-.17, .36, .09, [0, 0, .2])); for (const y of [.055, -.055]) t.pieza(new T.CylinderGeometry(.064, .064, .014, 16), 'cadera', R.cuero[3], [.6, 0], en(-.17 - y * .2, .36 + y, .09, [0, 0, .2]));
  t.capa(R.cuero, [.6, 0], (pon) => pon('pecho', .01, (x, y, z) => max(abs(une(elip([0, .5, 0], [.125, .14, .1])(x, y, z), elip([0, .62, 0], [.18, .11, .125])(x, y, z), .06) - .012) - .014, abs(y - .57 - x * .9) - .024)));
  // Capucha y bufanda: el color
  t.capa((x, y, z, n, l) => rampa(A, l + .03 - .5 * suave(.08, -.02, z) * suave(.24, .12, hypot(x, y - .96)) * (n[2] > 0 ? .4 : 0)), [.8, .06], (pon, par, menos) => {
    pon('cabeza', .05, elip([0, .98, -.01], [.285, .28, .27])); pon('cabeza', .07, curva([[0, 1.16, -.06], [0, 1.26, -.2], [.03, 1.22, -.36], [.05, 1.1, -.42]], [.17, .12, .06, .006], 12)); pon('cabeza', .04, elip([0, .8, -.02], [.21, .1, .19]));
    menos(elip([0, .955, .22], [.205, .215, .26]));
  });
  t.capa((x, y, z, n, l) => rampa(A, l + .1 - .14 * suave(.3, 1, sin(x * 38 + y * 60 + z * 20))), [.85, .08], (pon) => {
    for (const [y, r, q, k] of [[.735, .205, .062, 0], [.69, .225, .055, .6]]) pon('pecho', .02, (x, Y, z) => { const a = atan2(x, z), R = hypot(hypot(x, z) - r, Y - y - .022 * sin(a * 2 + k)); return R - q - .01 * sin(a * 5 + k * 3); });
    pon('pecho', .03, curva([[-.1, .72, -.18], [-.36, .72, -.32], [-.6, .84, -.34], [-.86, .76, -.36]], [.06, .085, .095, .07], 16, .55)); pon('pecho', .03, curva([[-.06, .7, -.2], [-.3, .56, -.36], [-.5, .58, -.42], [-.72, .46, -.42]], [.055, .07, .075, .05], 16, .55));
  });
  // Máscara de hueso con ocho ojos
  t.capa((x, y, z, n, l) => rampa(R.hueso, l + .1), [.35, .08], (pon) => { pon('cabeza', .03, elip([0, .96, .06], [.185, .2, .2])); pon('cabeza', .05, elip([0, .83, .16], [.075, .07, .08])); });
  const ojo = (x, y, z, a, sx, sy) => { t.pieza(new T.SphereGeometry(.05, 18, 12), 'cabeza', '#1c0d1a', [.4, 0], en(x, y, z - .006, a, [sx + .16, sy + .2, .4])); t.pieza(new T.SphereGeometry(.05, 18, 12), 'cabeza', (px, py) => rampa(A, .62 + .38 * suave(y - .03, y + .03, py)), [.15, .8], en(x, y, z, a, [sx, sy, .45])); };
  for (const s of [1, -1]) { ojo(.088 * s, .93, .238, [0, .36 * s, .62 * s], 1.3, .5); for (const [x, y, z, r] of [[.036, 1.03, .247, .3], [.088, 1.05, .222, .27], [.135, 1.02, .19, .23]]) ojo(x * s, y, z, [0, x * 4 * s, .5 * s], r, r * 1.25); }
  for (const s of [1, -1]) t.tubo([[.05 * s, .885, .25], [.045 * s, .84, .238], [.03 * s, .795, .222]], .0065, 'cabeza', A[1], [.8, .1]); t.tubo([[0, .87, .262], [0, .785, .235]], .0065, 'cabeza', A[1], [.8, .1]);
  // Patas
  t.capa((x, y, z, n, l) => { const k = suave(.62, .9, abs(x)) * suave(.75, .5, y); return rampa(R.hierro, l - .02).lerp(rampa(R.hueso, l + .1), k); }, [.32, 0], (pon) => {
    for (const [s, l] of LADOS) { pon('ala' + l, .02, curva([[.05 * s, .66, -.13], [.3 * s, .98, -.27], [.55 * s, 1.27, -.24]], [.045, .036, .042], 10)); pon('ala' + l, .015, curva([[.55 * s, 1.27, -.24], [.8 * s, 1.08, -.14], [.93 * s, .74, -.02]], [.046, .03, .004], 12)); pon('ala' + l, .02, curva([[.05 * s, .56, -.12], [.28 * s, .64, -.3], [.5 * s, .78, -.3]], [.042, .032, .038], 10)); pon('ala' + l, .015, curva([[.5 * s, .78, -.3], [.7 * s, .56, -.2], [.76 * s, .16, -.06]], [.042, .028, .004], 12)); }
    pon('pecho', .03, elip([0, .61, -.13], [.09, .1, .06]));
  }, { c: .75, caja: [-1.05, .1, -.5, 1.05, 1.4, .15] });
  // La aguja, con su hilo
  const agu = objeto(o => {
    campoSuelto(o, (x, y, z) => { const k = lim((y + .3) / 1.35), r = mez(.034, .003, k ** 1.6); return max(-(hypot(x, max(abs(y + .22) - .055, 0)) - .013), hypot(x * (y < -.1 ? .72 : 1), z) - r - .006 * suave(-.1, -.3, y), y - 1.05, -.36 - y) * .9; }, (x, y, z, n) => rampa(ACERO, .62 + .25 * n[1] + .25 * n[0]), [.12, .08], [-.09, -.4, -.06, .09, 1.08, .06], .6);
    o.tubo([[0, -.2, .05], [.02, -.24, 0], [0, -.22, -.05], [-.09, -.34, -.02], [-.16, -.26, .05], [-.24, -.4, .06], [-.32, -.3, .02]], .011, '', A[3], [.6, .5], 50); o.pieza(new T.CylinderGeometry(.041, .041, .2, 10), '', (x, y) => col(sin(y * 130) > 0 ? A[2] : A[1]), [.8, .1], en(0, .0, 0));
  });
  return { t, objeto: agu };
}
