// El Mimic de la Mazmorra: un cofre vivo sobre su tesoro. Respira, parpadea y mueve la lengua solo cuando el tablero ya está dibujando. Lo coloca mazmorra.js; picar.js llama a muerde().
import * as T from 'three';
import { azar, late, RELOJ, alumbra, pintado, HIERRO, ORO, cubo, cil, en, junta, malla } from './forja.js';
const { min, max, abs, sin, cos, exp, hypot, sign, PI, floor } = Math;

const A = 2.1, F = 1.15, H = 1.35, ABRE = 1.98, OJOS = [[-.8, .26, 1.4, .52], [.82, .24, 1.5, .43]]; // media anchura, medio fondo, alto del cajón y cuánto abre la tapa
const TABLA = ['#74432a', '#5d331c', '#83502f'], HUESO = '#efe0b8', ENCIA = '#7a2430', bola = (r, a = 8, b = 6) => new T.SphereGeometry(r, a, b);
const mezcla = (a, b, k) => new T.Color(a).lerp(new T.Color(b), min(1, max(0, k)));
const panza = x => .13 * (1 - (x / A) ** 2);
// Un tubo por unos puntos, de grueso variable: ancho(t) y alto(t); surco lo hunde por arriba
function tubo(puntos, ancho, alto, color, { n = 28, m = 10, surco = 0, lado = [1, 0, 0] } = {}) {
  const c = new T.CatmullRomCurve3(puntos.map(p => new T.Vector3(...p))), P = [], C = [], D = [], I = [], S = new T.Vector3(...lado), Y = new T.Vector3(), t = new T.Vector3(), p = new T.Vector3(), k = new T.Color();
  for (let i = 0; i <= n; i++) {
    const u = i / n; c.getPointAt(u, p); c.getTangentAt(u, t); S.addScaledVector(t, -S.dot(t)).normalize(); Y.crossVectors(t, S).normalize(); if (i === 0 && Y.y < 0) S.negate(), Y.negate();
    for (let j = 0; j <= m; j++) { const a = j / m * 2 * PI, x = cos(a), y = sin(a), h = y > 0 ? y - surco * exp(-x * x * 14) * y : y * .7; P.push(p.x + S.x * x * ancho(u) + Y.x * h * alto(u), p.y + S.y * x * ancho(u) + Y.y * h * alto(u), p.z + S.z * x * ancho(u) + Y.z * h * alto(u)); k.set(color(u, x, y)); C.push(k.r, k.g, k.b); D.push(u * u); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = malla({ position: P, color: C, punta: D }, { punta: 1 }); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Un diente: cono curvo de base ancha, con la punta en +y
function diente(l, r, curva) { const g = new T.ConeGeometry(r, l, 7, 4).translate(0, l / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / l; p.setZ(i, p.getZ(i) * .8 + curva * u * u * l); } g.computeVertexNormals(); return g; }
const marfil = l => (x, y) => mezcla('#7d5527', HUESO, y / l * 2);
// Dientes por el borde de una boca: hacia dónde miran, y sin los que estorban a la lengua
function dentadura(l, arriba, falta) {
  const pon = (x, z, ry, k, i) => { const largo = k * (.72 + .6 * azar(i, arriba ? 3 : 8)) * (arriba ? 1.3 : 1), r = .115 + .075 * k; l.push([diente(largo, r, arriba ? -.32 : .1), marfil(largo), arriba ? en(x, .06, z, PI - .5 * cos(ry), ry * 0, 0).multiply(en(0, 0, 0, 0, ry, 0)) : en(x, H + .02, z, 0, ry, (azar(i, 5) - .5) * .25).multiply(en(0, 0, 0, .12, 0, 0)), .06]); };
  const n = 11, z = arriba ? 2 * F - .16 : F - .1; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * (A - .2); if (!falta?.(x)) pon(x, z, 0, [.78, .44, .56, .4][i % 4] + (i === 1 || i === n - 2 ? .22 : 0), i); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pon(s * (A - .14), arriba ? 2 * F - .55 - i * .45 : F - .5 - i * .45, s * PI / 2, .42 + .1 * (i % 2), i + 20 + s);
}
// Tabla curvada hacia fuera: el cofre tiene panza
function tabla(w, h, d, x0, y0) { const g = new T.BoxGeometry(w, h, d, max(2, floor(w * 4)), 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + panza(p.getX(i) + x0) * (1 - .5 * abs((p.getY(i) + y0) / H * 2 - 1))); return g; }

function cajon() {
  const l = [], n = 4, h = (H - .1) / n;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) l.push([tabla(2 * A, h - .035, .14, 0, .1 + (i + .5) * h), TABLA[(i + (s < 0)) % 3], s > 0 ? en(0, .1 + (i + .5) * h, F - .07) : en(0, .1 + (i + .5) * h, -F + .07, 0, PI), .3]);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) l.push([cubo(.14, h - .035, 2 * F - .1), TABLA[(i + 1) % 3], en(s * (A - .07), .1 + (i + .5) * h, 0), .3]);
  l.push([cubo(2 * A - .2, .1, 2 * F - .2), '#1a0a0c', en(0, .62, 0)]);
  for (const x of [-1.98, -.98, .98, 1.98]) { l.push([tabla(.26, H + .02, .1, x, H / 2), HIERRO, en(x, H / 2 + .03, F + .015)]); for (let i = 0; i < 4; i++) l.push([bola(.055, 6, 4), '#a79c90', en(x, .2 + i * .36, F + .075 + panza(x) * .9)]); }
  for (const s of [1, -1]) for (const z of [-.9, 0, .9]) l.push([cubo(.1, H, .24), HIERRO, en(s * (A + .02), H / 2 + .03, z)]);
  for (const y of [.12, H - .06]) l.push([tabla(2 * A + .1, .16, .12, 0, y), y > 1 ? '#6d645b' : HIERRO, en(0, y, F + .02)]);
  for (const s of [1, -1]) for (const y of [.16, H - .1]) l.push([cubo(.34, .34, .34), '#b98a35', en(s * (A - .06), y, F - .05)], [bola(.09, 7, 5), ORO, en(s * (A - .02), y, F + .15)]);
  // La cerradura rota, colgada del labio como un arete
  l.push([cubo(.56, .5, .1), '#b98a35', en(.42, .93, F + .19, .06, 0, -.14)], [cil(.075, .075, .12, 8), '#140c08', en(.41, .98, F + .23, PI / 2)], [cubo(.07, .2, .12), '#140c08', en(.4, .87, F + .23, 0, 0, -.14)], [new T.TorusGeometry(.17, .045, 6, 12, 4.6), '#8b8178', en(.5, .56, F + .25, .1, 0, .7)]);
  dentadura(l, false, x => x > -1.25 && x < -.05); return junta(l);
}
function tapa() { // cerrada, con la bisagra en el origen; la boca mira hacia -y
  const l = [], n = 8, R = F, tira = (w, g, x, c, r = R) => { for (let i = 0; i < n; i++) { const a = PI * (i + .5) / n; l.push([cubo(w, g, PI * r / n + .04), Array.isArray(c) ? c[i % 3] : c, en(x, .72 * r * sin(a) + .16, F - r * cos(a), -Math.atan2(.72 * cos(a), sin(a))), .3]); } };
  tira(2 * A, .13, 0, TABLA); for (const x of [-1.98, -.98, .98, 1.98]) tira(.26, .13, x, HIERRO, R + .05);
  for (const s of [1, -1]) { const c = new T.Shape(); c.absellipse(0, 0, F - .04, .72 * F, 0, PI); l.push([new T.ExtrudeGeometry(c, { depth: .12, bevelEnabled: false, curveSegments: 10 }).rotateY(PI / 2), TABLA[1], en(s * (A - .07) - .06, .16, F), .3], [cubo(.18, .24, 2 * F + .06), '#6d645b', en(s * (A - .04), .1, F)]); for (const z of [.12, 2 * F - .1]) l.push([cubo(.34, .32, .34), '#b98a35', en(s * (A - .06), .14, z)]); }
  l.push([cubo(2 * A + .1, .24, .18), '#6d645b', en(0, .1, 2 * F - .02)], [cubo(2 * A, .3, .12), HIERRO, en(0, .16, -.06)]);
  dentadura(l, true); return junta(l);
}
// El paladar: hondo, con arrugas, y las encías de las dos bocas
function carne(arriba) {
  const U = 34, V = 24, P = [], C = [], I = [], k = new T.Color(), a = A - .12, y0 = arriba ? 0 : H - .02;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = i / U * 2 - 1, v = j / V * 2 - 1, b = max(0, 1 - u ** 4) * max(0, 1 - v ** 4), q = b ** .6, r = sin(v * 15 + 2.2 * u * u) * .035 * b; P.push(u * a, arriba ? .04 + q * .5 + r : y0 - q * .62, (arriba ? F : 0) + v * (F - .1));
    k.copy(mezcla(ENCIA, arriba ? '#22070f' : '#0b0304', b * 1.7)).multiplyScalar(arriba ? 1 + r * 9 : 1); C.push(k.r, k.g, k.b);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = j * (U + 1) + i, w = q + U + 1; I.push(...(arriba ? [q, q + 1, w, w, q + 1, w + 1] : [q, w, q + 1, q + 1, w, w + 1])); }
  const g = malla({ position: P, color: C }); g.setIndex(I); g.computeVertexNormals();
  const z = arriba ? [.25, 2 * F - .12] : [-F + .2, F - .08], y = arriba ? .03 : H + .01, e = tubo([[-a, y, z[0]], [-a, y, (z[0] + z[1]) / 2], [-a + .05, y, z[1] - .1], [-a + .3, y, z[1]], [0, y, z[1] + .02], [a - .3, y, z[1]], [a - .05, y, z[1] - .1], [a, y, (z[0] + z[1]) / 2], [a, y, z[0]]], u => .13 + .03 * sin(u * 90), u => .12 + .03 * sin(u * 90), (u, x, y) => mezcla(ENCIA, '#b04650', .5 + .5 * y), { n: 70, m: 7, lado: [0, 0, 1] });
  if (arriba) return une([g, e]); // y la comisura: el rollo de carne que une las dos bocas
  return une([g, e, tubo([[-a, H, .16 - F], [0, H - .06, .1 - F], [a, H, .16 - F]], () => .2, () => .24, (u, x, y) => mezcla('#3d0f1a', ENCIA, y), { n: 20, m: 8, lado: [0, 0, 1] })]);
}
const une = l => { const o = { position: [], normal: [], color: [] }; for (const g of l) { const q = g.toNonIndexed(); for (const k in o) o[k].push(...q.attributes[k].array); } return malla(o); };
// La lengua sale por la izquierda, pasa el labio y se enrosca sobre el oro
const lengua = () => tubo([[-.3, .5, -.55], [-.45, 1.05, .1], [-.62, 1.5, .85], [-.68, 1.36, 1.42], [-.72, .82, 1.75], [-.7, .38, 2.2], [-.42, .3, 2.75], [.1, .34, 3], [.52, .46, 2.86]], u => .5 * (1 - .15 * u) * min(1, (1.002 - u) * 3.2) ** .55, u => .2 * min(1, (1.002 - u) * 3) ** .5, (u, x, y) => mezcla(mezcla('#4a0f20', '#b23a50', u * 2.2), y > 0 ? '#5d1328' : '#7c2338', y > 0 ? .75 * exp(-x * x * 22) : .5), { n: 60, m: 18, surco: .5 });

/* ---------- los ojos: iris, pupila de rendija y párpados, en un solo sombreador ---------- */
const VIDA = { abre: { value: 1 }, mira: { value: new T.Vector2() } };
const ojo = gesto => new T.ShaderMaterial({ uniforms: { ...VIDA, gesto: { value: gesto } }, vertexShader: 'varying vec3 o,n;void main(){o=normalize(position);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
  uniform float abre,gesto;uniform vec2 mira;varying vec3 o,n;
  void main(){vec2 p=o.xy;float cae=.44-gesto*p.x*.7-.3*p.x*p.x,sube=-.66+.4*p.x*p.x,medio=-.12,a=mix(medio,cae,abre),b=mix(medio,sube,abre),luz=.35+.65*max(0.,dot(n,normalize(vec3(-.3,.7,.6))));
    if(p.y>a||p.y<b||o.z<0.){float f=p.y>a?p.y-a:b-p.y;gl_FragColor=vec4(mix(vec3(.3,.05,.07),vec3(.09,.015,.025),smoothstep(0.,.35,f))*luz*(1.+1.6*exp(-f*24.)),1.);}
    else{vec2 q=p-mira;float r=length(q),t=atan(q.y,q.x),raya=.5+.5*sin(t*23.+sin(t*7.)*2.),i=smoothstep(.64,.6,r);
      vec3 c=mix(vec3(.93,.8,.56),vec3(.55,.26,.14),smoothstep(.62,1.,r));
      vec3 iris=mix(vec3(1.,.93,.62),vec3(.95,.55,.12),smoothstep(.1,.58,r))*(.78+.3*raya)*mix(1.,.25,smoothstep(.5,.62,r));c=mix(c,iris,i);
      c*=mix(1.,.015,smoothstep(.03,-.02,abs(q.x)-.15*sqrt(max(0.,1.-q.y*q.y/.3))));
      c+=vec3(1.)*smoothstep(.13,.07,length(p-vec2(-.24,.27)))+.5*smoothstep(.08,.04,length(p-vec2(.2,-.2)));
      c*=mix(.35,1.,smoothstep(0.,.22,a-p.y));gl_FragColor=vec4(c,1.);}
    #include <colorspace_fragment>
  }` });

/* ---------- el tesoro ---------- */
const monte = (x, z) => { const d = hypot(max(0, abs(x) - A * .8) / 1.25, max(0, abs(z - .25) - F * .8) / 1.35), n = azar(floor(x * 1.7), floor(z * 1.7)); return max(0, .62 * max(0, 1 - d) ** 1.3 * (.85 + .15 * sin(x * 3.1) * cos(z * 2.7) + .05 * n)); };
function monton() {
  const R = 14, S = 56, P = [], C = [], I = [], k = new T.Color(); for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const a = i / S * 2 * PI, r = j / R, x = cos(a) * r * (A + 1.35), z = .25 + sin(a) * r * (F + 1.5); P.push(x, monte(x, z) - (j > R - 3 ? .3 : .06), z); k.set('#6e4512').multiplyScalar(.5 + .7 * azar(i, j)); C.push(k.r, k.g, k.b); }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const q = j * (S + 1) + i, w = q + S + 1; I.push(q, q + 1, w, w, q + 1, w + 1); } const g = malla({ position: P, color: C }); g.setIndex(I); g.computeVertexNormals(); return une([g]);
}
function joyas() {
  const l = [], plata = '#cfd3d6', perla = '#f2ead8';
  { const m = en(2.25, .5, 1.65, -.3, .3, -.2), p = (g, c, q) => l.push([g, c, m.clone().multiply(q)]); p(new T.CylinderGeometry(.42, .38, .26, 14, 1), ORO, en(0, 0, 0)); p(bola(.38, 14, 8), '#6e1a28', en(0, .06, 0, 0, 0, 0, 1, .75, 1)); p(new T.TorusGeometry(.4, .045, 6, 16).rotateX(PI / 2), '#ffd97a', en(0, -.12, 0)); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; p(new T.ConeGeometry(.12, .34, 4), ORO, en(cos(a) * .4, .27, sin(a) * .4)); p(bola(.06, 7, 5), perla, en(cos(a) * .42, .46, sin(a) * .42)); } }
  { const m = en(-2.45, .42, 1.2, .3, 0, 1), p = (g, c, q) => l.push([g, c, m.clone().multiply(q)]); p(cil(.27, .15, .36, 12), ORO, en(0, .32, 0)); p(cil(.22, .22, .02, 12), '#3a0d18', en(0, .5, 0)); p(cil(.05, .05, .3, 8), ORO, en(0, .04, 0)); p(bola(.09, 8, 6), '#ffd97a', en(0, .04, 0)); p(cil(.1, .22, .07, 12), ORO, en(0, -.13, 0)); }
  { const m = en(2.75, .1, .35, -.16, 0, -.2), p = (g, c, q) => l.push([g, c, m.clone().multiply(q)]); p(cubo(.2, 1.35, .05), plata, en(0, .6, 0)); p(cubo(.05, 1.35, .08), '#8e969c', en(0, .6, 0)); p(cubo(.72, .1, .14), ORO, en(0, 1.32, 0)); p(cil(.055, .055, .42, 7), '#4a2a1a', en(0, 1.56, 0)); p(bola(.11, 8, 6), ORO, en(0, 1.82, 0)); }
  for (let i = 0; i < 22; i++) { const u = i / 21, x = 1.05 + 1.0 * u, z = 2.05 + .32 * sin(u * 7); l.push([bola(.085, 7, 5), perla, en(x, monte(x, z) + .06, z), .08]); } return junta(l);
}

/* ---------- el bicho ---------- */
// Veta y golpes en la madera y el hierro, a lo largo de cada tabla
function veta(m) {
  const antes = m.onBeforeCompile; m.customProgramCacheKey = () => 'mazmorra-veta'; m.onBeforeCompile = s => {
    antes(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vN;').replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 p=abs(vN.x)>.7?vec2(vL.z,vL.y*1.6):vec2(vL.x,(vL.y+vL.z)*1.2);float a=nn(vec2(p.x*1.3,p.y*24.+3.*nn(p*2.))),b=nn(vec2(p.x*3.,p.y*60.)),c=nn(p*7.);
      diffuseColor.rgb*=(.58+.62*a)*(.8+.35*b)*(1.-.45*smoothstep(.68,.9,c));}`);
  }; return m;
}
const HUECO = {}, guarda = (k, f) => HUECO[k] ??= f(); let mordida = -9e9;
export const muerde = () => { mordida = performance.now(); };
const suave = u => u * u * (3 - 2 * u);
// Cuánto abre la boca tras un bocado: se cierra de golpe, aprieta y vuelve
const boca = t => t < .07 ? 1 - t / .07 : t < .24 ? .02 * sin(t * 90) ** 2 : t < .8 ? suave((t - .24) / .56) * (1 + .12 * sin((t - .24) / .56 * PI)) : 1;
export function mimic(g, x, z, focos, oro, ry = -.16, k = 1) {
  const hecho = (k, f, m, dentro) => { const o = new T.Mesh(guarda(k, f), guarda('m' + k, m)); o.castShadow = o.receiveShadow = true; o.raycast = () => {}; dentro?.add(o); return o; }, madera = () => veta(pintado({ grano: 0 }, { roughness: .72 })), blando = r => () => pintado({ grano: 0, fuerza: .8 }, { roughness: r });
  const raiz = hecho('monton', monton, () => pintado({ grano: 0, fuerza: .8 }, { roughness: .6 })); raiz.position.set(x, 0, z); raiz.rotation.y = ry; raiz.scale.setScalar(k); g.add(raiz);
  hecho('joyas', joyas, () => pintado({ grano: 0 }, { roughness: .3 }), raiz);
  const cuerpo = hecho('cajon', cajon, madera, raiz), eje = new T.Group(); cuerpo.position.y = .12; eje.position.set(0, H, -F); cuerpo.add(eje); hecho('fauces', () => carne(false), blando(.85), cuerpo);
  const arriba = hecho('tapa', tapa, madera, eje); hecho('paladar', () => carne(true), blando(.85), arriba);
  const l = hecho('lengua', lengua, () => { const m = blando(.34)(), antes = m.onBeforeCompile; m.customProgramCacheKey = () => 'mazmorra-lengua'; m.onBeforeCompile = s => { antes(s); s.uniforms.reloj = RELOJ; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float punta;uniform float reloj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat pu=smoothstep(.35,1.,punta);transformed+=vec3(.16*sin(reloj*1.7+punta*2.),.13*pu*(.5+.5*sin(reloj*2.3)),.1*cos(reloj*1.3))*pu;'); }; return m; }, cuerpo);
  const ojos = OJOS.map(([x, y, z, r], i) => { const o = hecho('ojo' + i, () => new T.SphereGeometry(r, 22, 16), () => ojo(i ? -1 : 1), arriba); o.position.set(x, y, z); o.rotation.set(ABRE - .72, 0, 0); return o; });
  // La caja que recibe el clic
  const toque = new T.Mesh(guarda('toque', () => cubo(2 * A + .3, 3.2, 2 * F + .5).translate(0, 1.6, 0)), guarda('mtoque', () => new T.MeshBasicMaterial())); toque.visible = false; raiz.add(toque);
  const pose = (t, b) => { eje.rotation.x = -(.2 + (ABRE - .2 + .045 * sin(t * 1.25)) * b); cuerpo.scale.y = 1 + .012 * sin(t * 1.25 - .6); l.visible = b > .5; const c = t % 6.4, d = (t + 2.1) % 17; VIDA.abre.value = min(1, min(abs(c - .09), d < .5 ? abs(d - .3) : 9) / .09) * (.94 + .06 * sin(t * .7)); VIDA.mira.value.set(.13 * sign(sin(t * .41)) * min(1, abs(sin(t * .41)) * 6), .05 + .06 * sin(t * .23)); };
  pose(20, 1); cuerpo.onBeforeRender = () => pose(late(), document.documentElement.classList.contains('quieto') ? 1 : boca((performance.now() - mordida) / 1e3));
  // El oro: sobre el montón, dentro de la boca y rodando por el suelo
  const M = en(x, 0, z, 0, ry, 0, k), echa = (x, y, z, k, a) => oro.push(M.clone().multiply(en(x, y, z, (azar(k, 5) - .5) * a, azar(k, 6) * 6, (azar(k, 7) - .5) * a, 1.45)));
  for (let i = 0, n = 0; i < 1800 && n < 640; i++) { const x = (azar(i, 41) * 2 - 1) * (A + 1.5), z = .25 + (azar(i, 42) * 2 - 1) * (F + 1.7), y = monte(x, z); if (abs(x) < A && abs(z) < F || y < .01 && azar(i, 43) > .16) continue; echa(x, y + .015, z, i, y > .03 ? 1.1 : 0); n++; }
  for (let i = 0; i < 22; i++) { const x = .3 + azar(i, 51) * 1.25, z = -.3 + azar(i, 52) * 1.1; echa(x, H + .16 - .62 * ((1 - (x / A) ** 4) * (1 - (z / F) ** 4)) ** .6 + .12 * azar(i, 53), z, i + 60, .8); }
  const f = new T.Vector3(.1, 2.5, 2.7).applyMatrix4(M), h = new T.Vector3(.5, 1.75, .35).applyMatrix4(M); focos.push([f.x, f.y, f.z, .42], [h.x, h.y, h.z, .3]);
  return toque;
}
