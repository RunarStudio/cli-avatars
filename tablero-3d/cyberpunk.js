// La skin Cyberpunk: una azotea mojada de noche entre rascacielos, cajas como racks de servidor y un koi holográfico. Las herramientas están en ciber.js (y las piezas, en forja.js); el koi, en koi.js.
import * as T from 'three';
import { azar, lienzo, golpes, RUIDO, RELOJ, late, cubo, cil, en, grano } from './forja.js';
import { lin, suma, PALETA, CHARCO, POZA, charcoEn, enciende, moja, chapa, arma, aro, glifo } from './ciber.js';
import { koi } from './koi.js';
const { min, max, abs, sin, cos, PI, floor, round, hypot } = Math;
const { acido, turquesa, rosa, acero, esmeralda, alarma, bruma } = PALETA, SUELO = -.06;

/* ---------- las placas de cada zona ---------- */
const TUBO = { mine: acido, claude: turquesa, wait: rosa, parked: acero, done: esmeralda }, FILA = { high: 1, medium: .72, low: .48 };
const PLACA = { mine: ['#1d2119', '#2a3022'], claude: ['#12211f', '#1b302e'], wait: ['#21181f', '#30222c'], parked: ['#1d2225', '#2a3136'], done: ['#13211c', '#1c3029'] };
const tornillo = (g, x, y, r) => { g.fillStyle = '#05080a'; g.beginPath(); g.arc(x, y + r * .25, r * 1.15, 0, 7); g.fill(); g.fillStyle = '#4a575e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#11171a'; g.lineWidth = r * .35; g.beginPath(); g.moveTo(x - r * .6, y - r * .2); g.lineTo(x + r * .6, y + r * .2); g.stroke(); };
const DIBUJO = {
  mine(g, w, d, e, c) { // chapa lagrimada y galones de pintura ácida, gastados
    const P = .3 * e; for (let y = 0, j = 0; y < d + P; y += P, j++) for (let x = 0, i = 0; x < w + P; x += P, i++) { const s = (i + j) % 2 ? 1 : -1; for (const [o, t] of [[2.5, 'rgba(0,0,0,.6)'], [0, '#3a4231'], [-1.2, 'rgba(226,240,190,.16)']]) { g.save(); g.translate(x, y + o); g.rotate(s * PI / 4); g.fillStyle = t; g.beginPath(); g.ellipse(0, 0, P * .36, P * (o < 0 ? .04 : .1), 0, 0, 7); g.fill(); g.restore(); } }
    g.fillStyle = c; g.globalAlpha = .17; const h = .62 * e, n = 3, X = w / 2 - n * h * .55; for (let i = 0; i < n; i++) { const x = X + i * h * 1.1, y = d - 1.25 * e; g.beginPath(); for (const [a, b] of [[0, 0], [.5, 0], [1, .5], [.5, 1], [0, 1], [.5, .5]]) g.lineTo(x + a * h, y + b * h * 1.2); g.fill(); } g.globalAlpha = 1;
  },
  claude(g, w, d, e, c) { // un circuito: pistas a 45° que salen de un chip
    const X = w / 2, Y = d * .56, R = .62 * e; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 44; i++) { const l = i % 4, k = (floor(i / 4) - 5) * .105 * e, L = (.5 + 1.5 * azar(i, 3)) * e, D = (azar(i, 4) - .5) * 1.7 * e, S = (.6 + 1.6 * azar(i, 5)) * e, q = [[0, -R], [0, -R - L * .5], [D, -R - L * .5 - abs(D)], [D, -R - L * .5 - abs(D) - S]].map(([a, b]) => [a + k, b]); g.save(); g.translate(X, Y); g.rotate(l * PI / 2); if (l % 2) g.scale(1, 1.25); g.strokeStyle = '#050c0c'; g.lineWidth = 8; const t = () => { g.beginPath(); q.forEach(p => g.lineTo(...p)); g.stroke(); }; t(); g.strokeStyle = c; g.globalAlpha = .26; g.lineWidth = 3; t(); g.fillStyle = c; g.globalAlpha = .4; g.beginPath(); g.arc(...q[3], 6, 0, 7); g.fill(); g.restore(); } g.globalAlpha = 1;
    g.fillStyle = '#0a1112'; g.strokeStyle = '#3a5655'; g.lineWidth = 4; g.beginPath(); g.roundRect(X - R, Y - R, 2 * R, 2 * R, 10); g.fill(); g.stroke(); g.strokeStyle = c; g.globalAlpha = .55; g.lineWidth = 3; for (const k of [.74, .36]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; g.lineTo(X + cos(a) * R * k, Y + sin(a) * R * k); } g.closePath(); g.stroke(); } g.globalAlpha = 1;
  },
  wait(g, w, d, e, c) { // rejilla de tramo y un dial que espera
    const P = .2 * e; for (let y = P / 2; y < d; y += P) for (let x = P / 2 + (round(y / P) % 2) * P; x < w; x += P * 2) { g.fillStyle = '#07090b'; g.beginPath(); g.roundRect(x - P * .7, y - P * .2, P * 1.4, P * .42, P * .2); g.fill(); g.fillStyle = 'rgba(255,205,230,.1)'; g.fillRect(x - P * .6, y + P * .24, P * 1.2, 2); }
    const X = w / 2, Y = d * .56, R = min(w, d) * .34; g.lineWidth = .17 * e; for (let i = 0; i < 12; i++) { g.strokeStyle = i < 4 ? c : '#4a3543'; g.globalAlpha = i < 4 ? .42 - i * .07 : .75; g.beginPath(); g.arc(X, Y, R, i * PI / 6 - PI / 2 + .05, (i + 1) * PI / 6 - PI / 2 - .05); g.stroke(); } g.globalAlpha = 1;
  },
  parked(g, w, d, e) { // plazas pintadas, óxido y manchas
    for (let i = 0; i < 900; i++) { g.strokeStyle = azar(i, 8) > .5 ? 'rgba(200,218,226,.05)' : 'rgba(0,0,0,.2)'; g.lineWidth = 1.4; const x = azar(i, 1) * w, y = azar(i, 2) * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (.3 + azar(i, 3)) * e, y + (azar(i, 4) - .5) * 4); g.stroke(); }
    grano(g, w, d, 70, ['#4a3a30', '#15191b', '#0d1112'], [6, 60], [.1, .3], 5); g.strokeStyle = '#8c9aa2'; g.globalAlpha = .3; g.lineWidth = .07 * e; for (let x = .3 * e; x < w; x += 3.28 * e) { g.beginPath(); g.moveTo(x - .14 * e, .3 * e); g.lineTo(x - .14 * e, d - .3 * e); g.stroke(); } g.globalAlpha = 1; grano(g, w, d, 700, ['#1d2225', '#232a2e'], [1, 5], [.4, .9], 19);
  },
  done(g, w, d, e, c) { // baldosas de seis lados y una marca de conforme
    const r = .46 * e; for (let j = 0, y = 0; y < d + r; y += r * 1.5, j++) for (let x = (j % 2) * r * .866; x < w + r; x += r * 1.732) { const k = azar(x, y); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + cos(PI / 6 + i * PI / 3) * r * .94, y + sin(PI / 6 + i * PI / 3) * r * .94); g.closePath(); g.fillStyle = `rgba(120,190,165,${.02 + .07 * k})`; g.fill(); g.strokeStyle = k > .82 ? c : '#07100d'; g.globalAlpha = k > .82 ? .4 : 1; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
    g.strokeStyle = c; g.globalAlpha = .3; g.lineWidth = .2 * e; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(w / 2 - .6 * e, d * .7); g.lineTo(w / 2 - .1 * e, d * .7 + .5 * e); g.lineTo(w / 2 + .85 * e, d * .7 - .55 * e); g.stroke(); g.globalAlpha = 1;
  },
};
const placa = q => (g, w, d) => {
  const e = 130, [a, b] = PLACA[q.n], c = TUBO[q.n], k = FILA[q.p] ?? .6; const f = g.createLinearGradient(0, 0, w * .4, d); f.addColorStop(0, b); f.addColorStop(.55, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, w, d);
  DIBUJO[q.n](g, w, d, e, c); grano(g, w, d, 900, ['#000000', '#5d6b72'], [.8, 2.4], [.05, .25], 7);
  const n = max(1, round(w / e / 3.4)); for (let i = 1; i < n; i++) { g.fillStyle = '#04070a'; g.fillRect(w * i / n - 3, 0, 6, d); g.fillStyle = 'rgba(200,225,235,.12)'; g.fillRect(w * i / n + 3, 0, 2, d); }
  // El neón del borde moja la placa hacia dentro
  for (let i = 12; i--;) { g.strokeStyle = c; g.globalAlpha = .034 * k; g.lineWidth = 6 + i * 11; g.strokeRect(0, 0, w, d); } g.globalAlpha = 1; g.strokeStyle = '#080c0e'; g.lineWidth = .2 * e; g.strokeRect(0, 0, w, d); g.strokeStyle = 'rgba(190,215,225,.16)'; g.lineWidth = 2; g.strokeRect(.11 * e, .11 * e, w - .22 * e, d - .22 * e);
  for (const x of [.23 * e, w - .23 * e]) for (const y of [.23 * e, d - .23 * e]) tornillo(g, x, y, .055 * e);
};

/* ---------- la caja: un rack ---------- */
function rack(BW, LID, BD, s) {
  const W = BW + .06, D = BD + .06, l = [], a = '#1a2328', b = '#2f3c43', y = LID, m = .085;
  l.push([cubo(W - .05, LID - .05, D - .05), '#12181c', en(0, LID / 2, 0)], [cubo(W, .05, D), '#0b1013', en(0, .025, 0)]);
  // El marco, con el canto claro para separarse del suelo oscuro
  for (const u of [1, -1]) l.push([cubo(W, .07, m), b, en(0, y, u * (D / 2 - m / 2))], [cubo(m, .07, D - 2 * m), b, en(u * (W / 2 - m / 2), y, 0)], [cubo(W - .3, .014, .016), '#5e717a', en(0, y + .038, u * (D / 2 - .012)), '#33454c', .5]);
  // Brillo inferior: un hilo frío, no una luz de «trabajando»
  l.push([cubo(W - .12, .03, .02), '#9fc4c8', en(0, .065, D / 2 - .012), '#7fb9bd', .75]); for (const u of [1, -1]) l.push([cubo(.02, .03, D - .12), '#9fc4c8', en(u * (W / 2 - .012), .065, 0), '#7fb9bd', .6]);
  // El frente: asas, bahías, ranuras y pilotos blancos
  for (const u of [1, -1]) l.push([cubo(.06, LID * .56, .07), '#53646c', en(u * (W / 2 - .12), LID * .55, D / 2)], [cubo(.05, LID * .8, .03), '#3b494f', en(u * (W / 2 - .03), LID * .5, D / 2 - .02)]);
  for (let i = 0; i < 6; i++) { const x = -W / 2 + .42 + i * .29; l.push([cubo(.26, LID * .54, .03), a, en(x, LID * .55, D / 2 - .012)], [cubo(.2, .03, .02), '#0a0e10', en(x, LID * .68, D / 2 + .008)], [cubo(.2, .03, .02), '#0a0e10', en(x, LID * .55, D / 2 + .008)], [cubo(.045, .03, .02), '#dfeff0', en(x + .07, LID * .38, D / 2 + .01), '#cfe6ea', azar(i, s) > .45 ? .8 : .08]); }
  for (let i = 0; i < 9; i++) l.push([cubo(.035, LID * .5, .02), '#060a0c', en(W / 2 - .3 - i * .085, LID * .55, D / 2 - .018)]);
  for (const u of [1, -1]) for (let i = 0; i < 7; i++) l.push([cubo(.02, LID * .5, .12), '#080c0e', en(u * (W / 2 - .02), LID * .55, -D / 2 + .3 + i * .22)]);
  // La esquina amarilla y su piloto
  const x = W / 2 - .15, z = -D / 2 + .15; l.push([cubo(.36, .1, .11), acido, en(x - .02, y + .005, -D / 2 + .05), acido, .42], [cubo(.11, .1, .36), acido, en(W / 2 - .05, y + .005, z + .02), acido, .42], [cil(.062, .075, .1, 8), '#10161a', en(x - .06, y + .02, z + .06)], [cil(.045, .045, .06, 8), acido, en(x - .06, y + .075, z + .06), acido, 1.6]);
  return arma(l);
}
// Un piso: un cajón de discos encendido
function cajon(BW, h, BD) {
  const l = [[cubo(BW - .1, h - .02, BD - .1), '#0a0f12', en(0, h / 2, 0)]], n = 9, w = (BW - .26) / n; for (let i = 0; i < n; i++) for (const u of [1, -1]) l.push([cubo(w - .035, h - .075, .05), '#ffffff', en(-BW / 2 + .13 + w * (i + .5), h / 2, u * (BD / 2 - .06)), '#ffffff', 1]);
  for (const u of [1, -1]) for (let i = 0; i < 6; i++) l.push([cubo(.05, h - .075, (BD - .26) / 6 - .035), '#ffffff', en(u * (BW / 2 - .06), h / 2, -BD / 2 + .13 + (BD - .26) / 6 * (i + .5)), '#ffffff', 1]);
  return arma(l);
}

/* ---------- la ciudad ---------- */
const FRIO = 'vec3(.40,.85,.84)', CALIDO = 'vec3(1.,.80,.56)';
const TORRE = {
  vertexShader: `attribute vec4 dato;varying vec3 w,n;varying vec4 d;varying vec3 e;void main(){d=dato;vec4 q=instanceMatrix*vec4(position,1.);w=q.xyz;n=normalize(mat3(instanceMatrix)*normal);e=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))*(.5-abs(position));gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader: `${RUIDO}uniform float reloj;uniform vec3 haze;varying vec3 w,n,e;varying vec4 d;
  void main(){vec3 k=vec3(.0105,.0155,.0185)*(.8+.7*d.z);
    if(n.y>.5){float b=min(e.x,e.z);k*=1.5+.6*nn(w.xz*.7+d.x);k+=vec3(.012,.03,.034)*smoothstep(.55,.6,nn(w.xz*.5+d.x*3.));k=mix(k,vec3(.020,.032,.038),smoothstep(.2,.14,b));k=mix(k,k*.4,smoothstep(.06,.02,abs(b-.42)));}
    else{vec2 tg=normalize(vec2(-n.z,n.x)),c=mix(vec2(.52,.74),vec2(1.35,.5),step(.62,d.x));c*=.85+.4*d.z;vec2 u=vec2(dot(w.xz,tg)+d.x*37.,w.y)/c,g=floor(u),f=fract(u),aa=fwidth(u);
      float p=hh(vec2(g.y,d.x*91.)),h=hh(g+d.x*53.),on=step(mix(.80,.34,step(.78,p)),h),v=smoothstep(.10-aa.x,.16+aa.x,f.x)*smoothstep(.10-aa.x,.16+aa.x,1.-f.x)*smoothstep(.2-aa.y,.26+aa.y,f.y)*smoothstep(.12-aa.y,.18+aa.y,1.-f.y);
      float t=hh(g*1.7+d.x*7.);vec3 l=t<.55?${FRIO}:t<.93?${CALIDO}:t<.975?vec3(1.,.25,.62):vec3(.85,1.,.2);l*=.18+.75*pow(hh(g+9.),1.6);l*=.8+.2*f.y;
      k*=.75+.7*max(0.,dot(n,normalize(vec3(.3,.1,.9))));k+=vec3(.006,.010,.012)*step(.9,fract(u.x*.25));k=mix(k,mix(vec3(.004,.008,.010),l,on),v*d.y);k*=.7+.3*smoothstep(0.,.3,min(e.x+e.z,9.));}
    float hondo=smoothstep(-1.,-34.,w.y);k=mix(k,haze*(.62+.25*nn(w.xz*.05)),hondo*.88);k=mix(k,haze*.42,smoothstep(26.,74.,length(w.xz-vec2(4.,0.)))*.75);gl_FragColor=vec4(k,1.);
    #include <colorspace_fragment>
  }` };
function ciudad(g, L, R, Z, F) {
  const cajas = [], ocho = [], luces = [], tejado = [], pon = (l, x, y0, y1, z, w, d, ry, dato) => l.push([en(x, (y0 + y1) / 2, z, 0, ry, 0, w, y1 - y0, d), dato]), BAJO = -46;
  const torre = (x, z, w, d, alto, i, tono) => {
    const s = azar(i, 71), k = azar(i, 72), ry = (azar(i, 73) - .5) * .06, dato = [s, 1, k, 0], liso = [s, 0, k, 0]; if (k > .8 && alto > 0) { pon(ocho, x, BAJO, alto, z, w * 1.06, d * 1.06, PI / 8, dato); pon(ocho, x, alto, alto + 1.2, z, w * .7, d * .7, PI / 8, liso); }
    else { pon(cajas, x, BAJO, alto, z, w, d, ry, dato); if (s > .5) { pon(cajas, x + w * .12, alto, alto + 3 + 5 * k, z - d * .1, w * .62, d * .62, ry, [s * .7, 1, k, 0]); } if (k < .5) pon(cajas, x - w * .36, BAJO, alto - 2.5, z + d * .5, w * .22, .7, ry, liso); }
    // En los tejados que quedan más bajos: máquinas y un borde encendido
    if (alto < 4) { for (let j = 0; j < 4; j++) pon(cajas, x + (azar(i, j) - .5) * w * .6, alto, alto + .5 + .9 * azar(i, j + 9), z + (azar(i, j + 5) - .5) * d * .6, .8 + azar(i, j + 3), .8 + azar(i, j + 4), ry, [s, 0, 1, 0]); }
    if (tono) for (const u of [1, -1]) { luces.push([cubo(w + .1, .09, .09), '#fff', en(x, alto + .04, z + u * d / 2, 0, 0, 0), tono, .8], [cubo(.09, .09, d + .1), '#fff', en(x + u * w / 2, alto + .04, z), tono, .8]); }
    tejado.push([cil(.03, .05, 1.8, 5), '#39454b', en(x + w * .3, alto + .8, z - d * .3)]);
  };
  let i = 0; const ALT = [15, -3.5, 18, -6, 14, 1.2, 19, -4.5, 16, -2], T1 = [0, turquesa, 0, rosa, 0, 0, 0, acido, 0, turquesa];
  for (let x = L - 5, n = 0; x < R + 9; n++) { const w = 5 + 2.6 * azar(n, 31); torre(x + w / 2, Z - 6.4 - azar(n, 32) * 1.2, w, 5.4, ALT[n % 10], i++, T1[n % 10]); x += w + 1.1 + .8 * azar(n, 33); }
  for (let x = L - 14, n = 0; x < R + 18; n++) { const w = 6 + 4 * azar(n, 34); torre(x + w / 2, Z - 17 - azar(n, 35) * 5, w, 7, 8 + 20 * azar(n, 36), i++); x += w + 1.8; }
  for (const l of [-1, 1]) for (let z = Z - 1, n = 0; z < F + 14; n++) { const d = 4.6 + 2.6 * azar(n, 41 + l), w = 5.5, x0 = l < 0 ? L - 3.6 : R + 3.6; torre(x0 + l * w / 2, z + d / 2, w, d, [-2.8, 9, -5, 5, -9, -3][(n + (l > 0 ? 1 : 0)) % 6], i++, [rosa, 0, turquesa, 0, acido, 0][n % 6]); torre(x0 + l * (w + 4.4), z + d / 2 + 2, 6, d + 1, 6 + 16 * azar(n, 43), i++); z += d + 1.3; }
  for (let x = L - 5, n = 0; x < R + 9; n++) { const w = 5 + 3 * azar(n, 51); torre(x + w / 2, F + 7.5, w, 6, -9 - 9 * azar(n, 52), i++, [turquesa, 0, rosa, 0][n % 4]); x += w + 1.3; }
  const mat = new T.ShaderMaterial({ ...TORRE, uniforms: { reloj: RELOJ, haze: { value: lin(bruma) } } });
  for (const [l, geo] of [[cajas, cubo(1, 1, 1)], [ocho, cil(.5, .5, 1, 8)]]) { const m = new T.InstancedMesh(geo, mat, l.length), D = new Float32Array(l.length * 4); l.forEach(([M, d], i) => { m.setMatrixAt(i, M); D.set(d, i * 4); }); geo.setAttribute('dato', new T.InstancedBufferAttribute(D, 4)); m.frustumCulled = false; m.raycast = () => {}; g.add(m); }
  const una = (geo, m) => { const o = new T.Mesh(geo, m); o.raycast = () => {}; o.frustumCulled = false; g.add(o); return o; };
  una(arma([...luces, ...tejado]), chapa({ luz: 1, grano: 0 }));
  // Las calles, muy abajo: avenidas con faros que corren
  const calle = una(new T.PlaneGeometry(260, 260).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { reloj: RELOJ, haze: { value: lin(bruma) } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${RUIDO}varying vec3 w;uniform float reloj;uniform vec3 haze;
    float faros(float a,float b,float s){float c=floor(b/1.1),f=fract(b/1.1)-.5,q=a*.32+reloj*s*(.5+hh(vec2(c,s))*.6);return smoothstep(.3,.05,abs(f))*smoothstep(.55,1.,sin(q*6.28))*step(.35,hh(vec2(floor(q),c)));}
    void main(){vec2 p=w.xz;vec3 k=haze*(.55+.4*nn(p*.06));k+=vec3(1.,.86,.62)*.9*faros(p.x,p.y,.8)+vec3(1.,.2,.35)*.7*faros(p.y+9.,p.x+4.,-.6)+vec3(.3,.9,.85)*.6*faros(p.x+31.,p.y+.6,-1.1);gl_FragColor=vec4(k,1.);
    #include <colorspace_fragment>
    }` })); calle.position.y = BAJO;
  return una;
}
// Rótulos sin letras: glifos inventados en columnas y formas sueltas
const rotulo = (w, h, n, c, borde) => lienzo(w * 64, h * 64, (g, W, H) => {
  g.fillStyle = '#05090b'; g.fillRect(0, 0, W, H); const vertical = h > w, m = floor((vertical ? h / w : w / h) * 1.05), s = min(W, H) * .62; g.lineCap = g.lineJoin = 'round';
  const pinta = f => { for (const [b, a, l, t] of [[34, .9, .13, c], [12, 1, .11, c], [0, 1, .045, '#ffffff']]) { g.shadowColor = c; g.shadowBlur = b; g.globalAlpha = a; g.strokeStyle = t; g.lineWidth = s * l; f(); } g.shadowBlur = 0; g.globalAlpha = 1; };
  pinta(() => { for (let i = 0; i < m; i++) glifo(g, vertical ? W / 2 : W * (i + .5) / m, vertical ? H * (i + .5) / m : H / 2, s, n * 13 + i); });
  if (borde) { g.shadowColor = borde; g.shadowBlur = 18; g.strokeStyle = borde; g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24); g.shadowBlur = 0; }
});

/* ---------- el suelo mojado ---------- */
const NR = 7, NB = 6;
function asfalto(marcos, bolas, reactor, Z) {
  const m = new T.MeshStandardMaterial({ color: '#14191d', roughness: .75 }), pad = (l, n, f) => Array.from({ length: n }, (_, i) => l[i] ? f(l[i]) : f(null));
  m.customProgramCacheKey = () => 'ciber-asfalto'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { golpes, reloj: RELOJ, poza: POZA, haze: { value: lin(bruma) }, zb: { value: Z - 9 }, rx: { value: new T.Vector2(reactor?.x ?? 0, reactor?.z ?? 999) }, rojo: { value: lin(alarma) },
      marco: { value: pad(marcos, NR, q => q ? new T.Vector4(q.x, q.z, q.w / 2, q.d / 2) : new T.Vector4(0, 999, 0, 0)) }, tono: { value: pad(marcos, NR, q => q ? lin(q.c, q.k) : new T.Vector3()) }, bola: { value: pad(bolas, NB, q => q ? new T.Vector4(...q.p, q.r) : new T.Vector4(0, 0, 999, 0)) }, brilla: { value: pad(bolas, NB, q => q ? lin(q.c, q.k) : new T.Vector3()) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;').replace('#include <project_vertex>', '#include <project_vertex>\nvMu=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMu;${CHARCO}uniform vec4 golpes[8];uniform vec3 haze,rojo,tono[${NR}],brilla[${NB}];uniform vec4 marco[${NR}],bola[${NB}];uniform vec2 rx;uniform float zb;
      float cerco(vec2 p,vec4 r){vec2 q=abs(p-r.xy)-r.zw;return length(max(q,0.))+min(max(q.x,q.y),0.);}
      vec3 noche(vec3 o,vec3 r){vec3 k=haze*(.8+.5*max(0.,1.-r.y));if(r.z>-.03)return k;float t=(zb-o.z)/r.z;vec2 h=vec2(o.x+r.x*t,r.y*t*.42);float id=floor(h.x/3.3),a=2.+17.*hh(vec2(id,4.)),f=fract(h.x/3.3);if(h.y>a||f<.07)return k;
        vec2 g=vec2(h.x/.62,h.y/.8),c=floor(g),q=fract(g);float on=step(.66,hh(c+id*3.))*smoothstep(.12,.2,q.x)*smoothstep(.12,.2,1.-q.x)*smoothstep(.2,.3,q.y)*smoothstep(.1,.2,1.-q.y),w=hh(c+7.);return haze*.16+on*(w<.6?${FRIO}:w<.93?${CALIDO}:vec3(1.,.25,.62))*.55;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pm=vMu.xz;float ag=charco(pm),orla=smoothstep(.0,.5,ag);vec2 on=gotas(pm);
        for(int i=0;i<8;i++){vec4 h=golpes[i];if(h.w>1.2)continue;vec2 d=pm-h.xy;float l=length(d)+.001,e=l-.2-h.w*3.4;on+=d/l*sin(e*15.)*exp(-e*e*9.)*exp(-h.w*2.6)*1.7;}
        {float a=nn(pm*23.),b=nn(pm*57.),c=nn(pm*.55+11.),h=hh(floor(pm*42.));diffuseColor.rgb*=(.5+.62*a)*(.72+.56*c);diffuseColor.rgb+=vec3(.05,.06,.065)*step(.965,h)*b;
        vec2 j=(abs(fract(pm/vec2(4.1,3.3)+vec2(.13,.4))-.5))*vec2(4.1,3.3);float ju=smoothstep(.045,.02,min(j.x,j.y)+.02*(a-.5));diffuseColor.rgb*=1.-.75*ju;
        diffuseColor.rgb*=1.-.8*ag;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.72,.16,ag);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 v=normalize(vMu-cameraPosition);float rug=1.-ag;vec2 ru=(vec2(nn(pm*13.),nn(pm*13.+40.))-.5)*.3*rug+on*.075*(.3+.7*ag)+vec2(sin(pm.y*3.+reloj*.9),cos(pm.x*2.6-reloj*.7))*.012*ag;
        vec3 r=reflect(v,normalize(vec3(ru.x,1.,ru.y))),l=vec3(0.);l+=mix(haze*.05,noche(vMu,reflect(v,normalize(vec3(on.x*.05,1.,on.y*.05))))*.4,smoothstep(.45,1.,ag));vec3 lm=vec3(0.);
        for(int i=0;i<${NR};i++){vec2 q=pm+ru*.8;float z=marco[i].y+marco[i].w;if(q.y>z)q.y=z+(q.y-z)*.42;float d=max(0.,cerco(q,marco[i]));lm+=tono[i]*((.03+.34*ag)*exp(-d*2.8)+(.012+.02*ag)*exp(-d*.8)+.45*ag*exp(-pow((d-.2)*9.,2.)));}
        l+=lm/(1.+1.5*max(lm.r,max(lm.g,lm.b)));
        for(int i=0;i<${NB};i++){vec3 c=bola[i].xyz-vMu;float t=max(0.,dot(c,r)),d=max(0.,length(c-r*t)-bola[i].w);l+=brilla[i]*(ag*.42*exp(-d*d*1.8)+(.03+.05*ag)*exp(-dot(c,c)*.06)+.05*rug*exp(-d*d*.35));}
        vec2 a=pm-rx;float g=length(a),an=atan(a.y,a.x)-reloj*1.5;l+=rojo*exp(-g*.33)*(.10+.9*pow(.5+.5*cos(an),26.)+.55*pow(.5-.5*cos(an),40.))*(.16+.5*ag);
        l+=vec3(.75,1.,1.)*max(0.,on.x*.5-on.y)*.10*(.25+.75*ag);l+=haze*.55*smoothstep(.1,.5,ag)*smoothstep(1.,.6,ag);totalEmissiveRadiance+=l;}`);
  };
  return m;
}

/* ---------- lo que hay en la azotea ---------- */
const HIERRO = '#2b363c', OSCURO = '#161d21', CLARO = '#4b5a62';
function climatizador(x, z, ry, k = 1) { const M = en(x, SUELO, z, 0, ry, 0, k), p = (g, c, m, ...r) => [g, c, M.clone().multiply(m), ...r], l = [p(cubo(1.7, .95, 1.5), HIERRO, en(0, .62, 0)), p(cubo(1.78, .08, 1.58), CLARO, en(0, 1.1, 0)), p(cil(.62, .66, .16, 16), OSCURO, en(0, 1.18, 0)), p(cil(.55, .55, .02, 16), '#05080a', en(0, 1.27, 0)), p(new T.TorusGeometry(.6, .045, 6, 20).rotateX(PI / 2), CLARO, en(0, 1.28, 0))]; for (const a of [-.7, .7]) for (const b of [-.6, .6]) l.push(p(cubo(.12, .2, .12), OSCURO, en(a, .08, b))); for (let i = 0; i < 6; i++) l.push(p(cubo(1.5, .05, .04), '#0b1013', en(0, .3 + i * .12, .76))); l.push(p(cubo(.1, .06, .03), '#fff', en(.65, .98, .77), turquesa, 1.2)); return l; }
function maquina(x, z, ry) { // una expendedora de nada conocido
  const M = en(x, SUELO, z, 0, ry), p = (g, c, m, ...r) => [g, c, M.clone().multiply(m), ...r], l = [p(cubo(1.3, 2.1, .85), '#1c262b', en(0, 1.05, 0)), p(cubo(1.36, .1, .92), acido, en(0, 2.12, 0), acido, .05), p(cubo(.86, 1.2, .04), '#fff', en(-.14, 1.3, .43), turquesa, .28), p(cubo(.24, .5, .05), '#0a0f12', en(.46, 1.4, .43)), p(cubo(1, .26, .05), '#080c0e', en(0, .35, .43))];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) l.push(p(cil(.07, .07, .24, 7), '#fff', en(-.46 + i * .21, .95 + j * .38, .47), [turquesa, rosa, '#dff7f5', turquesa][(i * 2 + j) % 4], .8)); return l;
}
const tubo = (puntos, r, c, luz, f) => [new T.TubeGeometry(new T.CatmullRomCurve3(puntos.map(p => new T.Vector3(...p)), false, 'catmullrom', .2), puntos.length * 10, r, 7), c, undefined, luz, f];

export const cyberpunk = {
  id: 'cyberpunk', nombre: 'Cyberpunk', que: 'Azotea, neón y un koi de luz', barra: '#0d1215', caja: '#33424a', plano: q => [PLACA[q.n][1], TUBO[q.n]], charcos: ['#19a99f', '#7a1c33'], abismo: true,
  fondo: '#0a0d10', gris: '#4d5b63', camino: SUELO, sobre: '#1c3a3c', bits: [acido, turquesa, '#dfeff0', '#3b494f'], hemi: ['#b7ccd6', '#1a2428', 1.25], sol: ['#dcecf2', 1.5], LV: { ok: '#2fc98a', mid: '#ffb81f', full: '#ff4236' }, LID: .4, yRotulo: .07, atras: .42, marca: acido, pin: acido, cinta: [acido, '#0d1215'], hilo: { falta: '#ffb81f', hecha: '#2fc98a', mal: '#ff4236' },
  piedra: ['#0b1013', '#1a2328', '#2f3c43', '#53646c', '#9fb2ba'], basalto: ['#0b1013', '#1a2328', '#2b363c', '#4b5a62', '#8c9aa2'], losaPoule: '#141b1f', losaLava: '#12181b', vapor: .36, espuma: '#8ffcf0', cable: '#e3ea2a',
  lava: { viva: alarma, costra: '#171d20', vino: '#5e0f24', blanca: '#ffd6da', luz: '255,47,85', brasa: '255,160,175', gota: alarma, rescoldo: .4 },
  geo({ slab, placa, BW, BD, LH, LID }) { return { tapa: [1, 2, 3].map(s => rack(BW, LID, BD, s * 17)), piso: [cajon(BW, LH, BD)], losa: placa(BW, BD, .046, .38, .01), collar: placa(BW + .2, BD + .2, .022, .44, .007) }; },
  losaH: .046, losaFilo: '#3d6a4a',
  matLosa: t => chapa({ luz: 1, grano: 0, fuerza: .45 }, { color: t.status === 'parked' ? '#141923' : '#1c2331', roughness: .86, metalness: .18, emissive: '#0c1218', emissiveIntensity: .12 }),
  matCollar: t => new T.MeshStandardMaterial({ color: '#0e131a', roughness: .9, metalness: .2 }),
  caraLosa(g, w, h, t) {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1c2331'); q.addColorStop(1, '#141923'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,120,130,.28)'; g.lineWidth = 2; for (let y = 22; y < h; y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(227,234,42,.38)'; g.lineWidth = 3; g.beginPath(); g.moveTo(70, 58); g.lineTo(w * .42, 58); g.lineTo(w * .48, 86); g.lineTo(w - 70, 86); g.stroke();
    return { tinta: '#eaf6ff', sombra: 'rgba(4,8,12,.75)', marco: '#7d9aa4', luz: 'rgba(234,246,255,.28)' };
  },
  matTapa: t => chapa({ luz: 1, grano: 0, fuerza: .7 }, { color: t.status === 'done' ? '#a9c4b8' : t.status === 'parked' ? '#8f9aa0' : '#ffffff' }),
  matPiso(k) { const c = this.LV[k] || { old: '#5d6b72', none: '#6d7c84' }[k], m = new T.MeshStandardMaterial({ vertexColors: true, color: c, roughness: .35 }), q = lin(c, this.LV[k] ? .62 : .12); return moja(m, { luz: 1, grano: 0, fuerza: .3, extra: `totalEmissiveRadiance+=vLuz*(vec3(${[q.x, q.y, q.z].map(n => n.toFixed(4)).join()})-1.);` }); },
  cara(g, w, h, t) { // carbono: trama fina, luz fría abajo a la derecha, donde se pone el avatar
    const off = t.status === 'done' ? 1 : t.status === 'parked' ? 2 : 0, q = g.createLinearGradient(0, 0, w * .5, h); for (const [i, c] of [['#1d272d', '#12181c'], ['#16241f', '#0f1815'], ['#1c2124', '#14181a']][off].entries()) q.addColorStop(i, c); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = y % 12 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.13)'; g.fillRect(0, y, w, 3); }
    const r = g.createRadialGradient(w * .8, h * .55, 20, w * .8, h * .55, 330); r.addColorStop(0, off ? 'rgba(120,150,160,.12)' : 'rgba(150,190,202,.34)'); r.addColorStop(1, 'rgba(150,190,202,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,175,186,.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .5, h - 172); g.lineTo(w * .56, h - 196); g.lineTo(w - 24, h - 196); g.stroke();
    return { tinta: ['#f2f8f8', '#a9c9bc', '#a5b1b7'][off], sombra: null };
  },
  remate(g, w, h, t, tapa = () => false) {
    const off = t.status === 'done' || t.status === 'parked'; if (off) { g.fillStyle = 'rgba(10,14,17,.42)'; g.fillRect(0, h - 160, w, 160); } g.fillStyle = 'rgba(4,7,9,.75)'; g.fillRect(0, h - 166, w, 7);
    g.fillStyle = off ? '#8c9a3a' : acido; g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 74, 0); g.lineTo(w, 74); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
    if (t.status === 'done') { const x = w - 118; let y = h - 262; while (y < h - 60 && tapa(x, y, 46)) y += 6; g.strokeStyle = '#35c594'; g.lineWidth = 15; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x - 6, y + 28); g.lineTo(x + 42, y - 30); g.stroke(); }
  },
  halo: { blending: T.AdditiveBlending }, pulsa(gl, dim, s) { gl.halo.material.color.setScalar(dim ? .15 : s * 1.1); gl.rim.material.color.setScalar(dim ? .35 : .85 + .25 * s); gl.rim.scale.set(1.012, 1, 1.02); },
  rotulo(g, txt, x, y, s, { letra, align = 'left', menor }) {
    g.textAlign = align; g.textBaseline = 'middle'; g.font = `700 ${s}px ${letra}`; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,9,11,.94)'; g.lineWidth = s * .24; g.shadowColor = 'rgba(6,9,11,1)'; g.shadowBlur = s * .3; g.strokeText(txt, x, y); g.shadowBlur = 0; g.fillStyle = menor ? '#b9cbd1' : '#f1f8f8'; g.fillText(txt, x, y);
  },
  yZona: 0,
  zona(q) { return new T.Mesh(new T.PlaneGeometry(q.w + .1, q.d + .08).rotateX(-PI / 2), moja(new T.MeshStandardMaterial({ roughness: .48, metalness: .1, map: lienzo((q.w + .1) * 130, (q.d + .08) * 130, placa(q)) }), { grano: 0, fuerza: .55 })); },
  charco: charcoEn, toca: 'koi',
  matAgua(w, d) { // refrigerante: luz desde abajo, circuitos bajo el agua y venas que corren
    return new T.ShaderMaterial({ uniforms: { reloj: RELOJ, m: { value: new T.Vector2(w, d) } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${RUIDO}varying vec2 p;uniform float reloj;uniform vec2 m;
      float pista(vec2 q,float s){vec2 g=floor(q),f=fract(q)-.5;float h=hh(g+s),r=9.;r=h<.42?abs(f.x):h<.84?abs(f.y):min(abs(length(f-.5)-.5),abs(length(f+.5)-.5));return r;}
      void main(){vec2 b=m*.5-abs(p);if(min(b.x,b.y)<0.||length(max(.9-b,0.))>.9)discard;vec2 o=vec2(nn(p*1.6+reloj*.16),nn(p*1.6+9.-reloj*.13))-.5,q=p+o*.24;float bo=min(b.x,b.y);
        float c1=nn(q*2.1+vec2(reloj*.12,0.)),c2=nn(q*2.1+vec2(5.,-reloj*.15)),vena=pow(max(0.,1.-abs(c1-c2)*2.2),7.),x=pista(q*2.1,3.),l=smoothstep(.09,.03,x),pulso=.55+.45*sin(q.y*3.+q.x*2.-reloj*2.2),nudo=smoothstep(.17,.12,length(fract(q*2.1)-.5))*step(.86,hh(floor(q*2.1)+3.));
        vec3 k=mix(vec3(.004,.17,.17),vec3(.02,.42,.40),smoothstep(.2,1.5,bo)*(.6+.5*c1));k+=vec3(.10,.75,.70)*.35*vena;k+=vec3(.35,1.,.93)*(l*(.22+.42*pulso)+nudo*.8);k+=vec3(.1,.9,.85)*.5*exp(-bo*4.5);gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
      }` });
  },
  // La cuba: un aro de chapa con juntas, el filo encendido y un codo que vierte
  tanque(pon, w, d) {
    const rr = (s, w, d, r) => { const x = -w / 2, y = -d / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, PI / 2); s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, PI / 2, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, 1.5 * PI); return s; };
    const X = w / 2, Z = d / 2, anillo = (a, b, r, h) => { const s = rr(new T.Shape(), a, b, r), o = rr(new T.Path(), w - 1.34, d - 1.34, .75); s.holes.push(o); return new T.ExtrudeGeometry(s, { depth: h, bevelSize: .04, bevelThickness: .04, bevelSegments: 1, curveSegments: 8 }).rotateX(-PI / 2); }, l = [[anillo(w + .62, d + .62, 1.35, .1), '#1a2226', en(X, .0, Z)], [anillo(w + .16, d + .16, 1.15, .2), '#2e3a40', en(X, .06, Z)], [aro(w - 1.38, d - 1.38, .74, .035, .31), '#eafffd', en(X, 0, Z), '#5ff5e8', 1.15], [aro(w + .42, d + .42, 1.27, .028, .16), '#dffcf9', en(X, 0, Z), turquesa, .7]];
    for (const s of [0, 1]) for (let i = 1; i < 5; i++) { l.push([cubo(.5, .05, .07), '#11171a', en(s ? w - .3 : .3, .32, d * i / 5)], [cubo(.34, .3, .34), '#202a2f', en(s ? w + .2 : -.2, .12, d * i / 5)], [cil(.06, .06, .05, 6), '#65767e', en(s ? w + .2 : -.2, .29, d * i / 5)]); if (i < 3) l.push([cubo(.07, .05, .5), '#11171a', en(w * i / 3, .32, s ? d - .3 : .3)]); }
    for (let i = 0; i < 6; i++) l.push([cubo(.2, .012, .3), i % 2 ? '#11171a' : '#d9ee35', en(X - .5 + i * .2, .315, d - .3, 0, .5)]);
    const codo = [[cil(.42, .48, .5, 12), '#222c31', en(X, .3, -.12)], [cil(.5, .5, .09, 12), '#45535a', en(X, .56, -.12)], [cil(.3, .3, .5, 12), '#2e3a40', en(X, .8, -.12)], [new T.TorusGeometry(.42, .3, 10, 10, PI / 2).rotateY(-PI / 2), '#33414a', en(X, 1.02, .3)], [cil(.38, .38, .12, 12), '#4b5a62', en(X, 1.44, .36, PI / 2)], [cil(.31, .31, .06, 12), '#eafffd', en(X, 1.44, .43, PI / 2), '#5ff5e8', 1], [cil(.4, .4, .1, 12), acido, en(X, .7, -.12), acido, .06],
      tubo([[X, 1.42, .44], [X, 1.34, .66], [X, .9, .84], [X, .16, .9]], .2, '#eafffd', '#3fe9dc', .8)], baja = en(0, .06, .2, 0, 0, 0, 1, .58, 1);
    for (const [geo, color, m, ...luz] of codo) l.push([geo, color, m ? baja.clone().multiply(m) : baja, ...luz]);
    const o = pon(arma(l), chapa({ luz: 1 })); o.castShadow = true;
  },
  // El núcleo: barras de seis lados con el rojo entre ellas
  nucleo: `uniform float t,vida;uniform vec3 b[6],costra,vino,viva,blanca;varying vec2 p;float hh(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec2 w=abs(p)-vec2(1.55,1.85);if(max(w.x,w.y)>0.||w.x+w.y>-.62)discard;vec2 q=p*2.15,s=vec2(1.,1.732),a=mod(q,s)-s*.5,c=mod(q-s*.5,s)-s*.5,g=dot(a,a)<dot(c,c)?a:c,id=q-g;vec2 u=abs(g);float e=.5-max(u.x,dot(u,normalize(s))),h=hh(floor(id*3.+.5)),pul=.5+.5*sin(t*(1.2+2.*h)+h*30.),cen=exp(-dot(p,p)*.42);
      float cuerpo=0.;for(int i=0;i<6;i++){float d=length((p-b[i].xy)*vec2(1.,1.2));cuerpo=max(cuerpo,b[i].z*exp(-d*d*3.));}
      float calor=vida*(.35+.8*cen+.35*pul)+cuerpo*.8*vida;vec3 k=costra*(.7+.9*smoothstep(.0,.3,e))*(.8+.4*h);k=mix(k,viva*calor*1.25,smoothstep(.13,.02,e));k+=viva*calor*.28*smoothstep(.34,.05,e);float r=length(g);k=mix(k,costra*.4,smoothstep(.27,.24,r)*.8);k=mix(k,mix(viva,blanca,pul*cen)*calor,smoothstep(.17,.12,r)*step(.35,h));gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
    }`,
  reactor(pon, W, D) {
    const l = [], a = W / 2, b = D / 2, V = [[-a + .75, -b], [a - .75, -b], [a, -b + .75], [a, b - .75], [a - .75, b], [-a + .75, b], [-a, b - .75], [-a, -b + .75]];
    V.forEach(([x, z], i) => { // ocho muros gruesos, bajos por delante para no tapar a nadie
      const [x1, z1] = V[(i + 1) % 8], L = hypot(x1 - x, z1 - z), ry = -Math.atan2(z1 - z, x1 - x), mx = (x + x1) / 2 * .93, mz = (z + z1) / 2 * .93, h = mz < -1.2 ? .82 : mz > 1.2 ? .3 : .46, M = en(mx, 0, mz, 0, ry), p = (g, c, m, ...r) => l.push([g, c, M.clone().multiply(m), ...r]);
      p(cubo(L + .1, h, .46), '#1f282d', en(0, h / 2, 0)); p(cubo(L + .02, .07, .56), '#38464d', en(0, h, 0)); p(cubo(L * .8, .03, .03), '#fff', en(0, h * .45, .25), alarma, .9); const n = max(2, round(L / .42)); for (let j = 0; j < n; j++) p(cubo(.09, h + .06, .54), '#11181b', en(-L / 2 + L * (j + .5) / n, h / 2, 0)); if (mz > 1.6 && abs(z - z1) < .01) for (let j = 0; j < 12; j++) p(cubo(.15, .012, .4), j % 2 ? '#0d1215' : '#dfe62f', en(-L / 2 + .12 + j * (L - .2) / 11, h + .042, 0, 0, .4));
    });
    for (const [x, z] of [[-a + .3, -b + .3], [a - .3, -b + .3], [a - .3, b - .3], [-a + .3, b - .3]]) l.push([cil(.3, .36, .9, 8), '#28333a', en(x, .45, z)], [cil(.34, .34, .1, 8), '#46545c', en(x, .92, z)], [cil(.17, .2, .3, 10), '#ffffff', en(x, 1.1, z), alarma, 1.5], [cil(.19, .19, .04, 10), '#1a2226', en(x, 1.27, z)]);
    // La toma de la clavija
    l.push([cubo(1.05, 1.05, .3), '#2b363c', en(-.45, .52, -1.62)], [cubo(.74, .62, .06), '#0a0e10', en(-.45, .48, -1.46)], [cubo(1.1, .08, .36), '#dfe62f', en(-.45, 1.06, -1.62)]);
    const o = pon(arma(l), chapa({ luz: 1 })); o.castShadow = o.receiveShadow = true;
  },
  entorno(g, { zs, W, D, x1, z0, cols, LM, estanque, fosa }) {
    const L = -W / 2 - LM - 1.75, amplio = cols > 1 && estanque, R = x1 + (amplio ? 1.6 : 3.9), Z = z0 - 1.35, F = D / 2 + 1.7, l = [], cx = (L + R) / 2, cz = (Z + F) / 2, ancho = R - L, largo = F - Z;
    const pon = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.raycast = () => {}; g.add(o); return o; };
    const una = ciudad(g, L, R, Z, F);
    // El suelo y lo que se refleja en él
    // El koi va bajo la cuba, y encoge si no cabe; en una columna o sin cuba, pequeño en el pasillo de la derecha, a la altura de «Media»
    const bajo = amplio && estanque.z + estanque.d / 2, talla = amplio ? min(1, max(.42, (F + .9 - bajo) / 10.3)) : .42, kx = amplio ? (W / 2 + x1) / 2 - .4 : R - 1.95, kz = amplio ? max(4.4, bajo + 6.1 * talla) : zs[3].z + zs[3].d / 2 - D / 2;
    const marcos = zs.map(q => ({ x: q.x + q.w / 2, z: q.z + q.d / 2 - D / 2, w: q.w, d: q.d, n: q.n })), junto = ['mine', 'claude', 'wait', 'parked', 'done'].map(n => { const l = marcos.filter(q => q.n === n); if (!l.length) return; const a = min(...l.map(q => q.z - q.d / 2)), b = max(...l.map(q => q.z + q.d / 2)); return { ...l[0], z: (a + b) / 2, d: b - a, c: TUBO[n], k: n === 'parked' ? .4 : n === 'done' ? .8 : .85 }; }).filter(Boolean);
    if (estanque) junto.push({ ...estanque, w: estanque.w + .5, d: estanque.d + .5, c: turquesa, k: 1 }, { ...fosa, c: alarma, k: .8 });
    const bolas = [{ p: [kx - 1.6 * talla, 2.5 * talla, kz - talla], r: .5 * talla, c: '#1fe9f5', k: talla }, { p: [kx + 1.4 * talla, 2.5 * talla, kz + .7 * talla], r: .4 * talla, c: '#ff2fb0', k: .9 * talla }, { p: [L + 1.05, 1.3, -.4], r: .5, c: turquesa, k: .7 }, { p: [12, 3.4, Z - 3.6], r: .8, c: rosa, k: .9 }, { p: [-3.4, 3.4, Z - 3.6], r: .8, c: acido, k: .5 }];
    const suelo = pon(new T.PlaneGeometry(ancho, largo).rotateX(-PI / 2), asfalto(junto, bolas, fosa, Z), cx, SUELO, cz); suelo.receiveShadow = true; suelo.renderOrder = -3;
    // Nuestro edificio baja hasta la calle
    { const m = new T.InstancedMesh(cubo(1, 1, 1), new T.ShaderMaterial({ ...TORRE, uniforms: { reloj: RELOJ, haze: { value: lin(bruma) } } }), 1); m.geometry.setAttribute('dato', new T.InstancedBufferAttribute(new Float32Array([.31, 1, .6, 0]), 4)); m.setMatrixAt(0, en(cx, -23.2, cz, 0, 0, 0, ancho + .6, 46, largo + .6)); m.frustumCulled = false; m.raycast = () => {}; g.add(m); }
    // El pretil: hormigón, albardilla de chapa, un hilo de luz por dentro y rayas en las esquinas
    const tramo = (x, z, w, d, dx, dz) => { l.push([cubo(w, .62, d), '#20282d', en(x, .22, z)], [cubo(w + .1, .09, d + .1), '#46545c', en(x, .57, z)], [cubo(dx ? .03 : w - .4, .03, dx ? d - .4 : .03), '#fff', en(x + dx * .24, .42, z + dz * .24), turquesa, .5]); };
    tramo(cx, Z, ancho + .4, .42, 0, 1); tramo(L, cz, .42, largo, 1, 0); tramo(R, cz, .42, largo, -1, 0); l.push([cubo(ancho + .4, .3, .42), '#20282d', en(cx, .05, F)], [cubo(ancho + .5, .08, .52), '#46545c', en(cx, .22, F)]);
    for (const [x, z, a] of [[L, Z, 0], [R, Z, 0], [L, F, 0], [R, F, 0]]) { l.push([cubo(.7, .8, .7), '#2b363c', en(x, .3, z)], [cubo(.78, .1, .78), acido, en(x, .74, z), acido, .05], [cil(.09, .12, .16, 8), '#fff', en(x, .86, z), '#eafcff', .9]); }
    // Neones de las placas: un tubo fino con sus grapas
    const neon = []; for (const q of marcos) { const k = FILA[{ 0: 'high', 1: 'medium', 2: 'low' }[zs.filter(z => z.n === q.n).findIndex(z => abs(z.z + z.d / 2 - D / 2 - q.z) < .01)]] ?? .7, f = q.n === 'parked' ? .34 : q.n === 'done' ? .62 : .4 + .6 * k; neon.push([aro(q.w - .06, q.d - .04, .16, .03, .05), TUBO[q.n], en(q.x, 0, q.z), TUBO[q.n], f * .95]); for (const s of [1, -1]) for (const u of [-.32, .32]) l.push([cubo(.16, .09, .13), '#3b494f', en(q.x + u * q.w, .045, q.z + s * (q.d / 2 - .03))]); }
    // Lo que ocupa los bordes: máquinas de aire, la expendedora, tuberías y una antena
    const aire = [[L + 1.15, Z + 1.35, .1, .92], [L + 1.1, 5.4, 0, .9], [R - 1.35, F - 1.6, 0, 1], [R - 1.3, F - 3.7, 0, 1]].slice(0, cols > 1 ? 4 : 1); for (const a of aire) l.push(...climatizador(...a)); l.push(...maquina(L + .85, -.4, PI / 2 - .25));
    for (const [y, r, c] of [[.12, .11, '#45535a'], [.38, .075, '#2b363c']]) l.push(tubo([[L + 2.4, y, Z + .5], [cx - 6, y, Z + .5], [cx, y, Z + .5], [cx + 7, y, Z + .5], [R - 3, y, Z + .5]], r, c)); for (let x = L + 3; x < R - 3; x += 2.6) l.push([cubo(.14, .58, .2), '#161d21', en(x, .22, Z + .46)]);
    { const x = R - .9, z = kz - 5.2; l.push([cil(.05, .09, 5, 6), '#53646c', en(x, 2.4, z)], [cubo(1.5, .05, .05), '#53646c', en(x, 4, z)], [cubo(1.0, .05, .05), '#53646c', en(x, 4.5, z)], [new T.SphereGeometry(.62, 12, 5, 0, PI * 2, 0, 1.15), '#8c9aa2', en(x - .3, 2.9, z + .2, 2.1, 0, .5)], [cil(.05, .05, .1, 6), '#fff', en(x, 4.95, z), '#eafcff', 1.6]); }
    // Cables amarillos del reactor: gruesos, por fuera, hasta el suelo; más cortos si detrás viene el título de una zona
    if (fosa) { const a = fosa.w / 2, b = fosa.d / 2, am = '#dfe62f', c = amplio ? 1 : max(.12, min(1, (-D / 2 - fosa.z - b) / 2.8)), va = p => p.map(([x, y, z]) => [fosa.x + x, y, fosa.z + (z > b ? b + (z - b) * c : z)]);
      for (const p of [[[a - .3, .75, b - .2], [a + .25, .5, b + .3], [a + .1, .02, b + .9], [a - .9, .02, b + 1.5], [a - 1.2, .02, b + 2.6]], [[a - .45, .6, b - .1], [a - .1, .25, b + .5], [a - .5, .02, b + 1.1], [a - 1.6, .02, b + 1.2], [a - 2.2, .02, b + 2.2]], [[-a + .3, .75, b - .2], [-a - .1, .4, b + .35], [-a + .3, .02, b + 1], [-a + 1.1, .02, b + 1.3], [-a + .9, .02, b + 2.5]], [[a - .1, .7, -b + .4], [a + .5, .5, -b + .6], [a + .62, .02, -.6], [a + .5, .02, .8], [a + .7, .02, b + 1]]]) l.push(tubo(va(p), .085, am, am, .04));
      if (amplio) for (const [x, z] of [[a - 1.2, b + 2.6], [a - 2.2, b + 2.2], [-a + .9, b + 2.5]]) l.push([cubo(.36, .2, .3), '#38464d', en(fosa.x + x, .06, fosa.z + z)]); }
    // El refrigerante va de la cuba al proyector, y del proyector al tablero
    if (amplio) { const a = estanque.x, b = bajo; for (const [x, c, f] of [[-.5, turquesa, .55], [-.12, '#d53a9d', .35]]) l.push(tubo([[a + x, .1, b + .2], [a + x, .0, b + .9], [a + x + .5, 0, b + 1.8], [kx - .9 * talla + x, .0, kz - 3.1 * talla], [kx - .7 * talla + x, .12, kz - 2.2 * talla]], .07, '#e8ffff', c, f)); l.push([cubo(1.1, .24, .5), '#2b363c', en(a - .3, .04, b + .75)]); }
    const obra = pon(arma(l), chapa({ luz: 1 })); obra.castShadow = obra.receiveShadow = true; pon(arma(neon), chapa({ luz: 1, grano: 0 }));
    const aspas = new T.InstancedMesh(arma([0, 1, 2, 3, 4].map(i => [cubo(.16, .015, .48), '#5d6d75', en(sin(i * 1.2566) * .27, 0, cos(i * 1.2566) * .27, .35, i * 1.2566, 0)])), moja(new T.MeshStandardMaterial({ vertexColors: true }), { grano: 0 }), aire.length), an = aspas.material.onBeforeCompile; aspas.material.customProgramCacheKey = () => 'ciber-aspas'; aspas.material.onBeforeCompile = s => { an(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float reloj;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float a=reloj*5.,c=cos(a),e=sin(a);transformed.xz=mat2(c,e,-e,c)*transformed.xz;}'); }; aire.forEach(([x, z, , k], i) => aspas.setMatrixAt(i, en(x, SUELO + 1.24 * k + .06, z, 0, 0, 0, k))); aspas.raycast = () => {}; aspas.frustumCulled = false; g.add(aspas);
    // Rótulos en las torres
    const letrero = (w, h, x, y, z, n, c, b, ry = 0) => { const o = una(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: rotulo(w, h, n, c, b) })); o.position.set(x, y, z); o.rotation.y = ry; };
    letrero(1.5, 6, 6.5, .8, Z - 3.3, 3, rosa, turquesa); letrero(6.4, 1.5, 12.3, 2.6, Z - 3.3, 8, turquesa); letrero(1.4, 5.6, 21.5, .6, Z - 3.2, 5, acido, rosa); letrero(1.3, 5.2, -9.6, 1, Z - 3.2, 12, turquesa, rosa); letrero(5, 1.3, -3.5, 2.4, Z - 3.2, 17, acido);
    letrero(4.6, 1.3, L - 3.5, -1.2, -7.6, 21, turquesa, null, PI / 2); letrero(1.2, 5, L - 3.5, 1.4, 1.2, 24, rosa, null, PI / 2); letrero(1.2, 5, R + 3.5, 1.4, -4, 26, turquesa, null, -PI / 2);
    // Lluvia fina, solo fuera del tablero
    { const n = 420, P = [], S = [], I = []; for (let i = 0, k = 0; i < n; i++) { const x = L - 6 + azar(i, 1) * (ancho + 12), z = Z - 5 + azar(i, 2) * (largo + 8); if (x > -W / 2 - .4 && x < W / 2 + .3 && z > -D / 2) continue; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x, 0, z); S.push(a, b, azar(i, 3), azar(i, 4)); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('gota', new T.Float32BufferAttribute(S, 4)); q.setIndex(I); una(q, new T.ShaderMaterial({ ...suma, side: T.DoubleSide, uniforms: { reloj: RELOJ }, vertexShader: 'attribute vec4 gota;uniform float reloj;varying float v;void main(){v=gota.y;float q=fract(gota.z+reloj*(1.1+.5*gota.w));vec3 p=position;p.y=10.*(1.-q)+gota.y*(.5+.5*gota.w);p.x+=gota.x*.009+.05*gota.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(vec3(.42,.72,.76)*.42*v*(1.-v)*4.*.5,1.);\n#include <colorspace_fragment>\n}' })).renderOrder = 8; }
    this.duro = koi(g, kx, kz, SUELO, talla); obra.onBeforeRender = late;
    enciende([[[kx - 1.4 * talla, 2.2 * talla, kz], '#1fe9f5', 1.1 * talla], [[kx + 1.8 * talla, 2 * talla, kz + talla], '#ff2fb0', .8 * talla], ...(estanque ? [[[estanque.x, 1.1, estanque.z], turquesa, 1.2], [[fosa.x, 1, fosa.z], alarma, 1.1]] : []), [[L + 1.7, 1.3, -.4], turquesa, .7], [[12, 2.4, Z - 2], rosa, .9], [[-3.5, 2.2, Z - 2], acido, .5], [[-W / 2, .7, 0], acido, .35]]);
  },
};
