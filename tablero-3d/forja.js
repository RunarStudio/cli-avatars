// Las herramientas de la Mazmorra: la luz de las antorchas, las piezas, los sillares, el fuego y el pincel. Las usan mazmorra.js y mimic.js; el reloj, las piezas y el pincel, también la Cyberpunk.
import * as T from 'three';
const { min, max, abs, sin, cos, PI, floor, round } = Math;
export const azar = (i, j = 0) => { const x = sin(i * 127.1 + j * 311.7 + 11.7) * 43758.5453; return x - floor(x); };
export const semilla = s => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; };
export const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = round(w); c.height = round(h); f(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// Los golpes de picar.js: x, z, radio del hoyo y segundos desde el golpe. El suelo de cada skin responde a ellos
export const golpes = { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 99)) };
export const RUIDO = 'float hh(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}';
// El mismo ruido aquí (nc) y en la gráfica (FIJO), sin seno, para que el agua esté donde se ve en cualquier aparato
const fr = x => x - floor(x), hc = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
export const nc = (x, y) => { const i = floor(x), j = floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), m = (a, b, k) => a + (b - a) * k; return m(m(hc(i, j), hc(i + 1, j), u), m(hc(i, j + 1), hc(i + 1, j + 1), u), v); };
export const FIJO = 'float hc(vec2 q){vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float nc(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hc(i),hc(i+vec2(1,0)),f.x),mix(hc(i+vec2(0,1)),hc(i+vec2(1,1)),f.x),f.y);}';

/* ---------- el reloj: avanza solo con los fotogramas que el tablero ya pinta, y se para sin animaciones ---------- */
export const RELOJ = { value: 20 }; let ultimo = 0;
export function late() { const n = performance.now(); if (!document.documentElement.classList.contains('quieto')) RELOJ.value += min(.1, (n - ultimo) / 1e3); if (n !== ultimo) tiembla(); ultimo = n; return RELOJ.value; }

/* ---------- la luz de las antorchas: la suma cada material, sin luces de verdad ---------- */
const N = 14, FOCOS = { value: Array.from({ length: N }, () => new T.Vector4(0, -99, 0, 0)) };
// l: [x, y, z, fuerza]; con la fuerza en negativo, luz de brasa
let FUERZA = [];
export function enciende(l) { FUERZA = l.map(q => q[3]); FOCOS.value.forEach((v, i) => l[i] ? v.set(...l[i]) : v.set(0, -99, 0, 0)); }
const tiembla = () => FUERZA.slice(0, N).forEach((w, k) => { FOCOS.value[k].w = w * (.92 + .08 * sin(RELOJ.value * (6 + k * .7) + k * 2.4) * sin(RELOJ.value * 2.7 + k)); });
export function alumbra(m, { grano = 1, fuerza = 1 } = {}) {
  m.customProgramCacheKey = () => 'mazmorra' + grano + fuerza;
  m.onBeforeCompile = s => {
    s.uniforms.focos = FOCOS;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 mu=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmu=instanceMatrix*mu;\n#endif\nvMu=(modelMatrix*mu).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMu;uniform vec4 focos[${N}];` + RUIDO)
      .replace('#include <color_fragment>', '#include <color_fragment>' + (grano ? `
        {vec2 p=vMu.xz+vMu.yy*vec2(1.3,.7);float a=nn(p*1.1),b=nn(p*4.3+9.),c=nn(p*17.),d=nn(p*41.);
        diffuseColor.rgb*=(.62+.42*a+.26*b)*(.86+.28*c)*(1.-.42*smoothstep(.72,.95,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.86,.55),.6*smoothstep(.62,.85,nn(p*.55+31.)));}` : ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 nW=inverseTransformDirection(normal,viewMatrix),luz=vec3(0.);
        for(int i=0;i<${N};i++){vec3 d=focos[i].xyz-vMu;float q=dot(d,d);
          luz+=(max(0.,dot(nW,d)/sqrt(q))*.85+.15)*abs(focos[i].w)/(1.+q*.2)*(focos[i].w>0.?vec3(1.,.60,.29):vec3(1.,.30,.07));}
        totalEmissiveRadiance+=diffuseColor.rgb*luz*${(fuerza * 2.6).toFixed(2)};}`);
  };
  return m;
}
export const piedra = color => alumbra(new T.MeshStandardMaterial({ color, roughness: .92 }));
export const pintado = (o, m) => alumbra(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...m }), o);

/* ---------- piezas ---------- */
export const HIERRO = '#57504a', MADERA = ['#6b4526', '#573619', '#7d5430'], ORO = '#e9b84a';
export const cubo = (w, h, d) => new T.BoxGeometry(w, h, d), cil = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n);
export const en = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
// Une [geometría, color o f(x, y, z) → color, dónde, mancha] en una malla con color por vértice; suave: sin aristas
export function junta(l, suave) {
  const P = [], N = [], C = [], c = new T.Color();
  for (const [geo, color, m, mancha = .22] of l) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, tono = []; for (let i = 0; i < p.count; i++) tono.push(...c.set(color.call ? color(p.getX(i), p.getY(i), p.getZ(i)) : color).toArray());
    if (m) g.applyMatrix4(m); if (!suave) g.computeVertexNormals(); const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = 1 - mancha / 2 + mancha * azar(floor(i / 3), P.length % 977); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(tono[i * 3] * k, tono[i * 3 + 1] * k, tono[i * 3 + 2] * k); }
  }
  return malla({ position: P, normal: N, color: C });
}
export const malla = (o, dos = {}) => { const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.Float32BufferAttribute(o[k], dos[k] ?? 3)); return g; };
// Tablas curvadas de media vuelta: la tapa de un cofre
export const duela = (w, r, i, n, grueso, x = 0, z = 1) => { const a = PI * (i + .5) / n; return [cubo(w, grueso, PI * r / n + .03), en(x, r * sin(a), r * z - r * cos(a), PI / 2 - a)]; };

/* ---------- sillares ---------- */
// Uno de un metro, de canto roto: la cara buena mira hacia +y
function losa(s) {
  const n = 5, B = [], H = [], P = [], c = [0, .5, 0], tri = (...v) => v.forEach(q => P.push(...q));
  for (let l = 0; l < 4; l++) for (let i = 0; i < n; i++) {
    const u = i / n - .5, e = [[u, -.5], [.5, u], [-u, .5], [-.5, -u]][l], k = 1 - .035 * azar(l * n + i, s) - (i ? 0 : .045), q = .055 + .045 * azar(l * n + i, s + 5);
    B.push([e[0] * k, .36 + .07 * azar(i, s + l), e[1] * k]); H.push([e[0] * (k - q * 1.6), .5 - .03 * azar(l * n + i, s + 9), e[1] * (k - q * 1.6)]);
  }
  for (let i = 0; i < B.length; i++) { const j = (i + 1) % B.length, a = B[i], b = B[j], A = H[i], C = H[j], a0 = [a[0], -.5, a[2]], b0 = [b[0], -.5, b[2]]; tri(c, C, A, A, C, b, A, b, a, a, b, b0, a, b0, a0); }
  const g = malla({ position: P }); g.computeVertexNormals(); return g;
}
// Hiladas a matajunta: [u, v, ancho, alto]
export function aparejo(u0, u1, v0, v1, fila, ancho, s) {
  const l = []; let v = v0, f = 0;
  while (v < v1 - .05) {
    const h = min(v1 - v, fila * (.8 + .45 * azar(f, s))); let u = u0 - ancho * azar(f, s + 1), i = 0;
    while (u < u1) { const w = ancho * (.6 + .85 * azar(i++, s + f * 3 + 2)), a = max(u, u0), b = min(u + w, u1); if (b - a > .12) l.push([(a + b) / 2, v + h / 2, b - a, h]); u += w; }
    v += h; f++;
  }
  return l;
}
// Muchos de una vez: l = [dónde, cuánto de claro]
export function siembra(g, l, color, sombra = true) {
  const V = 4, c = new T.Color(), base = new T.Color(color);
  for (let v = 0; v < V; v++) {
    const q = l.filter((_, i) => i % V === v); if (!q.length) continue; const m = new T.InstancedMesh(losa(v * 23 + 3), piedra('#ffffff'), q.length);
    q.forEach(([M, k], i) => { m.setMatrixAt(i, M); m.setColorAt(i, c.copy(base).multiplyScalar(k)); });
    m.castShadow = sombra; m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; g.add(m);
  }
}

/* ---------- fuego: un cuadro por llama, siempre de cara ---------- */
export function llamas(g, l) {
  const q = new T.PlaneGeometry(1, 1).translate(0, .5, 0);
  const haz = (fragmentShader, w, h, centro) => {
    const m = new T.InstancedMesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { reloj: RELOJ, tam: { value: new T.Vector2(w, h) } }, fragmentShader,
      vertexShader: `uniform vec2 tam;varying vec2 u;varying float s;void main(){u=uv;vec4 c=instanceMatrix*vec4(0.,0.,0.,1.);s=c.x*3.1+c.z*1.7;
        vec4 v=viewMatrix*modelMatrix*c;vec3 sube=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
        v.xyz+=vec3(1.,0.,0.)*position.x*tam.x+mix(vec3(0.,1.,0.),sube,.5)*(position.y-${centro})*tam.y;gl_Position=projectionMatrix*v;}` }), l.length);
    l.forEach((p, i) => m.setMatrixAt(i, en(...p))); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 5; g.add(m); return m;
  };
  haz('varying vec2 u;varying float s;void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(vec3(1.,.55,.24)*.42*pow(max(0.,1.-d),2.2),1.);}', 4.6, 4.6, '.5');
  haz(`uniform float reloj;varying vec2 u;varying float s;${RUIDO}
    void main(){float t=reloj*1.9+s;vec2 p=vec2(u.x*2.-1.,u.y);p.x+=(nn(vec2(p.y*2.6-t,s))-.5)*.75*p.y;
    float n=nn(vec2(p.x*2.2+s,p.y*3.4-t*1.5))*.6+nn(vec2(p.x*5.,p.y*7.-t*2.4))*.4,a=(.62-.55*p.y)*smoothstep(0.,.12,p.y),f=a-abs(p.x)-n*.42*p.y-.03,k=smoothstep(0.,.36,f+.04);
    vec3 c=mix(vec3(.75,.12,.01),vec3(1.,.36,.05),smoothstep(.02,.35,k));c=mix(c,vec3(1.,.82,.5),smoothstep(.35,.95,k));gl_FragColor=vec4(c*k*1.7,1.);
    #include <colorspace_fragment>
    }`, .95, 1.35, '0.').onBeforeRender = late;
}
// Un halo cálido pegado al suelo o al oro
export function brillo(g, x, y, z, w, d, rgb, a = 1) {
  const map = lienzo(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 63); for (const [p, k] of [[0, 1], [.45, .3], [1, 0]]) q.addColorStop(p, `rgba(${rgb},${a * k})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map })); m.position.set(x, y, z); m.raycast = () => {}; g.add(m); return m;
}
// Una moneda: canto alzado, y el color por vértice que lo dibuja
export const moneda = () => { const p = [[.1, -.015], [.1, .015], [.08, .017], [.07, .008], [0, .008]], g = new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 12), C = []; for (let i = 0; i < g.attributes.position.count; i++) C.push(...Array(3).fill([.45, 1.15, 1.1, .6, .95][i % 5])); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; };
export const monedas = (g, l) => { const m = new T.InstancedMesh(moneda(), alumbra(new T.MeshStandardMaterial({ vertexColors: true, color: '#f0b93e', roughness: .35, emissive: '#7a4a08', emissiveIntensity: .5 }), { grano: 0 }), l.length); const c = new T.Color(); l.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, c.setScalar(.62 + .45 * azar(i, 3))); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; g.add(m); };

/* ---------- pincel ---------- */
export const grano = (g, w, h, n, tonos, r = [1, 3], a = [.1, .4], s = 0) => {
  for (let i = 0; i < n; i++) { g.globalAlpha = a[0] + (a[1] - a[0]) * azar(i, s + 4); g.fillStyle = tonos[floor(azar(i, s + 5) * tonos.length)]; const q = r[0] + (r[1] - r[0]) * azar(i, s + 2) ** 3; g.beginPath(); g.ellipse(azar(i, s) * w, azar(i, s + 1) * h, q, q * (.45 + .5 * azar(i, s + 3)), azar(i, s + 6) * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
};
export const grieta = (g, x, y, a, l, s, ancho) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < l; i++) { a += (azar(i, s) - .5) * 1.3; x += cos(a) * 15; y += sin(a) * 15; g.lineTo(x, y); } g.lineWidth = ancho; g.stroke(); };
// Telaraña desde una esquina: radios y vueltas que cuelgan
export function telarana(g, x, y, a0, a1, r, s, tono = '226,220,208', f = 1) {
  const n = 6, A = [...Array(n)].map((_, i) => a0 + (a1 - a0) * (i + (i && i < n - 1 ? (azar(i, s) - .5) * .5 : 0)) / (n - 1)), R = A.map((_, i) => r * (.78 + .3 * azar(i, s + 1)));
  g.lineCap = 'round'; g.strokeStyle = `rgba(${tono},${.75 * f})`; g.lineWidth = max(1.2, r * .008); A.forEach((a, i) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * R[i], y + sin(a) * R[i]); g.stroke(); });
  for (let v = 1; v < 9; v++) {
    const k = (v / 9) ** 1.15; g.strokeStyle = `rgba(${tono},${(.7 - .035 * v) * f})`; g.lineWidth = max(1, r * .006); g.beginPath();
    A.forEach((a, i) => { const q = R[i] * k, X = x + cos(a) * q, Y = y + sin(a) * q; if (!i) return g.moveTo(X, Y); const m = (A[i - 1] + a) / 2, e = (R[i - 1] + R[i]) / 2 * k * .84; g.quadraticCurveTo(x + cos(m) * e, y + sin(m) * e, X, Y); }); g.stroke();
  }
}
