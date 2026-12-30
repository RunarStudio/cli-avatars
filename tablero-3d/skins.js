// Las skins del tablero: Synthwave, Pradera y, en mazmorra.js, Mazmorra. Cada una da sus colores, sus formas y su paisaje; los de la página están en skins.css.
// SKIN es la puesta y cambia con ponSkin(). index.html, poule.js y lava.js le piden lo suyo cada vez que construyen algo.
import * as T from 'three';
import { golpes } from './forja.js';
// Las otras skins se piden al usarlas. Aquí solo queda su ficha, para el selector y las miniaturas.
const mazmorra = { id: 'mazmorra', nombre: 'Mazmorra', que: 'Piedra, antorchas y un Mimic', barra: '#14110f' };
const cyberpunk = { id: 'cyberpunk', nombre: 'Cyberpunk', que: 'Azotea, neón y un koi de luz', barra: '#0d1215' };
const playa = { id: 'playa', nombre: 'Playa', que: 'Arena, marea y un castillo', barra: '#0d2536', fondo: '#0f7f93', hemi: ['#d8efff', '#b98f58', 1.55], sol: ['#fff0d2', 3.0] };
const { min, max, abs, sin, cos, hypot, PI, floor, ceil, round } = Math;
const azar = (i, j = 0) => { const x = sin(i * 127.1 + j * 311.7 + 11.7) * 43758.5453; return x - floor(x); };
const lim = (x, a = 0, b = 1) => min(b, max(a, x)), sua = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ruido = (x, y) => { const i = floor(x), j = floor(y), f = sua(0, 1, x - i), g = sua(0, 1, y - j), a = azar(i, j), b = azar(i + 1, j), c = azar(i, j + 1), d = azar(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = round(w); c.height = round(h); f(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const suelo = (w, d) => new T.PlaneGeometry(w, d).rotateX(-PI / 2);
const semilla = s => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; };
const pon = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.raycast = () => {}; g.add(m); return m; };
const suma = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

/* ==================== SYNTHWAVE ==================== */
const OCASO = ['#ffe66b', '#ff9d4d', '#ff3f8e', '#c026ff', '#5a2bff'];
export const NEON = { high: '#ff2fa8', medium: '#a63dff', low: '#4a5bff', parked: '#6a5a9c', done: '#ff9a5c' };
const ocaso = (g, x0, y0, x1, y1, c = OCASO) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
const tubo = (w, d, r, color, fuerza = 1) => { // contorno de neón con su halo
  const e = 80, m = .75; return new T.MeshBasicMaterial({ ...suma, map: lienzo((w + m * 2) * e, (d + m * 2) * e, g => {
    const b = (l, blur, a, c) => { g.globalAlpha = a; g.shadowColor = color; g.shadowBlur = blur; g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.roundRect(m * e, m * e, w * e, d * e, r * e); g.stroke(); };
    b(5, 46, .55 * fuerza, color); b(7, 18, .8 * fuerza, color); b(3, 5, 1 * fuerza, '#fff'); }) });
};
const synthwave = {
  id: 'synthwave', nombre: 'Synthwave', que: 'Neón y atardecer', barra: '#0f0529', caja: '#8a74d8', plano: q => ['#1d0d48', NEON[q.p || q.n]],
  fondo: '#0a0320', gris: '#6a50b8', camino: -.32, sobre: '#5a1470', bits: ['#ff4fb8', '#ffd0f4', '#ffc23d', '#2fe0ae'], hemi: ['#c9b4ff', '#3a1478', 1.5], sol: ['#ffd9f2', 2.1], LV: { ok: '#2fe0ae', mid: '#ffc23d', full: '#ff3d55' }, LID: .26, yRotulo: .05, marca: '#ff3fb4', pin: '#ffffff', cinta: ['#ffc23d', '#240a48'], hilo: { falta: '#ffc23d', hecha: '#2fe0ae', mal: '#ff3d55' },
  piedra: ['#090320', '#1b0e47', '#372079', '#6340b4', '#b592ff'], basalto: ['#07021a', '#140933', '#29155c', '#48298c', '#8f63dc'], losaPoule: '#120833', losaLava: '#0d0626', vapor: .5, espuma: '#ffd0f4', cable: '#ff3fb4',
  geo({ slab, placa, BW, BD, LH, LID }) { return { tapa: [slab(BW, BD, LID, .13)], piso: [slab(BW - .1, BD - .1, LH - .04, .1)], losa: placa(BW, BD, .05, .42, .012), collar: placa(BW + .22, BD + .22, .028, .48, .008) }; },
  losaH: .05, losaFilo: '#ff3fb4',
  matLosa: t => new T.MeshStandardMaterial({ color: t.status === 'parked' ? '#1a132c' : '#231a3a', roughness: .72, emissive: '#2a1848', emissiveIntensity: .22 }),
  matCollar: t => new T.MeshStandardMaterial({ color: '#120c22', roughness: .8, emissive: '#ff3fb4', emissiveIntensity: .18 }),
  caraLosa(g, w, h, t) {
    const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#231a3a'); q.addColorStop(1, '#1a132c'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(166,61,255,.22)'; g.lineWidth = 2; for (let y = 18; y < h; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 18; x < w; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.strokeStyle = '#ff3fb4'; g.globalAlpha = .55; g.lineWidth = 6; g.strokeRect(28, 28, w - 56, h - 56); g.globalAlpha = 1;
    return { tinta: '#f6ebff', sombra: '#12081f', marco: '#ff63c6', luz: 'rgba(255,255,255,.35)' };
  },
  matTapa: t => new T.MeshStandardMaterial({ color: t.status === 'done' ? '#3a2a5c' : t.status === 'parked' ? '#2a2150' : '#3a1a86', roughness: .3, emissive: t.status === 'active' || t.status === 'waiting' ? '#2a0d70' : '#0d0626' }),
  matPiso(k) { const c = this.LV[k] || { old: '#5a4a86', none: '#35208a' }[k]; return new T.MeshStandardMaterial({ color: c, roughness: .35, emissive: c, emissiveIntensity: this.LV[k] ? .55 : .25 }); },
  // Carátula de cinta: vinilo oscuro, franja de atardecer y tornillos
  cara(g, w, h, t) {
    const off = t.status === 'done' || t.status === 'parked', q = g.createLinearGradient(0, 0, w * .4, h); q.addColorStop(0, off ? '#2b1f4a' : '#2a1168'); q.addColorStop(1, off ? '#1d1538' : '#12062f'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.globalAlpha = off ? .12 : .2; g.strokeStyle = '#a63dff'; g.lineWidth = 2; for (let y = 20; y < h - 160; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = off ? .35 : 1;
    ['#ffe66b', '#ff9d4d', '#ff3f8e', '#c026ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 7, 0, 7, h - 160); }); g.globalAlpha = 1;
    return { tinta: off ? '#b7a6dc' : '#ffffff', sombra: off ? null : ['#ff2fa8', 18, 0] };
  },
  remate(g, w, h, t) { const off = t.status === 'done' || t.status === 'parked'; if (off) { g.fillStyle = '#120a2a66'; g.fillRect(0, h - 160, w, 160); } g.strokeStyle = off ? '#5a4a8c' : '#ff63c6'; g.lineWidth = 9; g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 34); g.stroke(); },
  halo: { blending: T.AdditiveBlending }, pulsa(gl, dim, s) { gl.halo.material.color.setScalar(dim ? .15 : s); gl.rim.material.color.setScalar(dim ? .35 : .8 + .2 * s); },
  rotulo(g, txt, x, y, s, { letra, align = 'left', menor }) {
    g.textAlign = align; g.textBaseline = 'middle'; g.font = `italic 800 ${s}px ${letra}`; g.shadowColor = menor ? '#7a3dff' : '#ff2fa8'; g.shadowBlur = s * .35; g.fillStyle = '#ff2fa8'; g.globalAlpha = .75; g.fillText(txt, x, y); g.globalAlpha = 1; g.shadowBlur = 0;
    g.fillStyle = ocaso(g, 0, y - s * .45, 0, y + s * .45, menor ? ['#ffffff', '#d9ccff', '#a88cff'] : ['#ffffff', '#fff0fb', '#ffb3e6', '#ff6cc6']); g.fillText(txt, x, y);
  },
  yZona: -.3,
  zona(q, { slab }) { const c = NEON[q.p || q.n], k = { high: '#2a0f52', medium: '#1d0d48', low: '#130c40' }[q.p] || (q.n === 'done' ? '#2b1138' : '#150e30'); return new T.Mesh(slab(q.w, q.d, .3, .22), new T.MeshStandardMaterial({ color: k, roughness: .5 })); },
  agua(g, w, d) { // el atardecer reflejado, a franjas
    g.fillStyle = ocaso(g, 0, 0, 0, d, ['#3a1aa8', '#7a2be0', '#e03fb8', '#ff8a5c', '#ffd06b']); g.fillRect(0, 0, w, d);
    for (let i = 0; i < 26; i++) { const y = d * i / 26; g.fillStyle = `rgba(20,6,70,${.4 - .012 * i})`; g.fillRect(0, y + .03 * sin(i * 3), w, .09 - .0024 * i); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,235,255,${.12 + .3 * azar(i)})`; g.lineWidth = .025; const x = azar(i, 1) * w, y = azar(i, 2) * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + .2 + azar(i, 3) * .7, y); g.stroke(); }
  },
  entorno(g, { zs, W, D, x1, z0, cols, LM, estanque, fosa }) {
    for (const q of zs) { const m = pon(g, suelo(q.w + 1.5, q.d + 1.5), tubo(q.w, q.d, .24, NEON[q.p || q.n], q.n === 'parked' ? .6 : 1), q.x + q.w / 2, .015, q.z + q.d / 2 - D / 2); m.renderOrder = -1; }
    if (estanque) for (const [e, m, r, c] of [[estanque, 1.15, 1.1, '#37b6ff'], [fosa, .9, 1.3, '#ff2f7d']]) pon(g, suelo(e.w + m + 1.5, e.d + m + 1.5), tubo(e.w + m, e.d + m, r, c), e.x, .015, e.z);
    // El valle: llano bajo el tablero, sierra de alambre alrededor
    const N = [104, 78], c = 1.5, cx = round((x1 - W / 2) / 2 / c) * c, geo = new T.PlaneGeometry(N[0] * c, N[1] * c, ...N).rotateX(-PI / 2), p = geo.attributes.position, L = -W / 2 - LM - .5, F = D / 2 + 1.4, A = z0 - .6, E = x1 + .5;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i), l = max(L - x, x - E, 0), f = max(z - F, 0), a = max(A - z, 0), d = hypot(l, f, a), k = sua(.4, 8, d) * (f > l && f > a ? .4 : 1), n = ruido(x * .23 + 40, z * .23 + 9), m = ruido(x * .55 + 3, z * .55 + 70); p.setY(i, k * (1 - abs(2 * n - 1)) ** 1.5 * 11 + sua(.2, 4, d) * m * 1.7); }
    this.duro = pon(g, geo, new T.ShaderMaterial({ uniforms: { golpes, c: { value: c }, o: { value: new T.Vector2(cx, 0) }, sol: { value: new T.Vector3((W / 2 + x1) / 2 + .6, 3, 3) } },
      vertexShader: 'varying vec3 q;uniform vec2 o;void main(){q=position+vec3(o.x,0.,o.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 q;uniform float c;uniform vec2 o;uniform vec3 sol;uniform vec4 golpes[8];
      void main(){vec2 u=(q.xz-o)/c;float s=u.x+u.y;vec3 v=vec3(u,s),f=abs(fract(v-.5)-.5),w=fwidth(v);vec3 l3=1.-smoothstep(w*.6,w*1.7,f);float alto=smoothstep(.05,.9,q.y),l=max(max(l3.x,l3.y),l3.z*alto),g=max(exp(-min(f.x,f.y)*15.),exp(-f.z*18.)*alto);
      vec3 n=normalize(cross(dFdx(q),dFdy(q)));if(n.y<0.)n=-n;vec3 a=sol-q;float d=length(a);float luz=max(0.,dot(n,a/d))*(.35+.65*exp(-d*.045));
      vec3 k=mix(vec3(.028,.008,.10),vec3(.10,.02,.24),smoothstep(0.,5.,q.y))+vec3(.85,.09,.38)*luz*mix(.10,.20,alto);
      vec3 t=mix(vec3(.42,.10,1.),vec3(1.,.12,.62),smoothstep(.1,2.2,q.y));t=mix(t,vec3(.2,.85,1.),smoothstep(3.2,6.5,q.y));
      k+=t*(l*mix(.30,.62,alto)+g*mix(.10,.13,alto));
      float onda=0.;for(int i=0;i<8;i++){if(golpes[i].w>1.5)continue;float e=length(q.xz-golpes[i].xy)-golpes[i].w*9.;onda+=exp(-e*e*1.6)*exp(-golpes[i].w*2.6);}k+=(t+.35)*onda*(l+g*.35);k*=1.-.8*smoothstep(19.,40.,length(q.xz-vec2(o.x,0.)));gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
      }` }), cx, -.32, 0); delete this.duro.raycast;
    if (cols < 2 || !estanque) return;
    // Medio sol que sale del suelo, en el hueco bajo la poule, y su reflejo
    const sx = (W / 2 + x1) / 2 + .1, sz = 5.6, r = 3.7, sol = lienzo(1024, 1024, (g, w) => { const m = w / 2, k = w * .33; let q = g.createRadialGradient(m, m, k * .8, m, m, m); q.addColorStop(0, 'rgba(255,60,160,.75)'); q.addColorStop(.35, 'rgba(200,40,255,.26)'); q.addColorStop(1, 'rgba(120,30,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w);
      g.save(); g.beginPath(); g.arc(m, m, k, 0, 7); g.clip(); g.clearRect(0, 0, w, w); g.fillStyle = ocaso(g, 0, m - k, 0, m + 10, ['#fff3a0', '#ffc54a', '#ff7a4d', '#ff3a8c', '#e02cff']); g.fillRect(0, 0, w, w); for (let i = 0; i < 7; i++) { const y = m - k * .56 + i * k * .098; g.clearRect(0, y, w, 4 + i * 4.2); g.fillStyle = 'rgba(24,6,56,.9)'; g.fillRect(0, y, w, 4 + i * 4.2); } g.restore(); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: sol, transparent: true, depthWrite: false })); s.scale.setScalar(r / .33); s.position.set(sx, -.3, sz); s.raycast = () => {}; s.geometry = s.geometry.clone(); g.add(s);
    const ref = lienzo(700, 700, (g, w) => { g.fillStyle = ocaso(g, 0, 0, 0, w, ['#ff4fb8', '#ff3a8c', '#ff7a4d', '#c026ff']); for (let i = 0; i < 13; i++) { const u = i / 13, a = w * (.32 - .16 * u) * (.85 + .3 * azar(i)); g.globalAlpha = .75 * (1 - u) ** 1.5; g.beginPath(); g.roundRect(w / 2 - a, w * u, a * 2, 24 - 13 * u, 9); g.fill(); } g.globalAlpha = 1; g.shadowColor = '#ff2fa8'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, 4, w * .46, 3, 0, 0, 7); g.fill(); });
    // El reflejo gira con la cámara: el sol siempre la mira
    const agua = pon(g, suelo(r * 3, 5.4).translate(0, 0, 2.7), new T.MeshBasicMaterial({ map: ref, ...suma }), sx, -.27, sz); agua.onBeforeRender = (R, s, cam) => { const e = cam.matrixWorld.elements; agua.rotation.y = Math.atan2(e[8], e[10]); agua.updateMatrixWorld(); };
  }
};

/* ==================== PRADERA ==================== */
const ALTO = .13; // lo que sube el césped sobre la tierra
export const VERDE = ['#2f5a1c', '#437a26', '#5c9a32', '#7db843', '#a5d25c'];
export const TIERRA = { high: ['#6b3f24', '#4c2a17', '#8a5733'], medium: ['#7a5533', '#583b22', '#9a7146'], low: ['#94714a', '#6f5233', '#b59062'], parked: ['#a08a68', '#7b684c', '#c0aa86'], done: ['#6a5433', '#4d3c23', '#8a7046'] };
// Contorno mordido: rectángulo redondeado que tiembla
function mordida(w, d, r, x, z, k = .05) {
  const l = [], a = w / 2 - r, b = d / 2 - r, arco = (cx, cy, g) => { for (let i = 0; i <= 5; i++) l.push([cx + r * cos(g + i * PI / 10), cy + r * sin(g + i * PI / 10)]); }, recta = (x0, y0, x1, y1) => { const n = ceil(hypot(x1 - x0, y1 - y0) / .16); for (let i = 1; i < n; i++) l.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  arco(a, b, 0); recta(a, d / 2, -a, d / 2); arco(-a, b, PI / 2); recta(-w / 2, b, -w / 2, -b); arco(-a, -b, PI); recta(-a, -d / 2, a, -d / 2); arco(a, -b, PI * 1.5); recta(w / 2, -b, w / 2, b);
  return l.map(([u, v], i) => { const t = (azar(i, w * 7 + x) - .5) * k + (ruido(i * .3, x + z) - .5) * k, h = hypot(u, v); return new T.Vector2(x + u + t * u / h, -(z + v + t * v / h)); });
}
// Sillar tallado: caja con cantos rotos y caras planas
function bloque(w, h, d, s, { nx = 13, nz = 9, canto = .075, x0 = 0 } = {}) {
  const g = new T.BoxGeometry(w, h, d, nx, 2, nz), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + h / 2, z = p.getZ(i); const ex = w / 2 - abs(x), ez = d / 2 - abs(z), bx = ex < 1e-4, bz = ez < 1e-4, n = azar(x * 3.1 + s, z * 5.3 + y * 7), m = ruido(x * 3 + s, z * 3 + y * 4);
    if (!bx && ex < w / nx + 1e-4) x = Math.sign(x) * (w / 2 - canto); if (!bz && ez < d / nz + 1e-4) z = Math.sign(z) * (d / 2 - canto);
    const cerca = bx || bz; if (cerca) { const k = (y > h - 1e-4 ? .035 + .05 * n : y < 1e-4 ? .02 + .03 * n : -.015 + .045 * m); if (bx) x -= Math.sign(x) * k; if (bz) z -= Math.sign(z) * k; if (bx && bz) { x -= Math.sign(x) * .05; z -= Math.sign(z) * .05; } if (y > h - 1e-4) y -= .02 + .06 * n + (n > .82 ? .06 : 0); else if (y > 1e-4) y += (n - .5) * h * .3; }
    p.setXYZ(i, x + x0, y, z);
  }
  const f = g.toNonIndexed(); f.deleteAttribute('uv'); f.computeVertexNormals(); const q = f.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i += 3) { const k = .82 + .3 * azar(i, s); for (let j = 0; j < 3; j++) c.set([k, k * .985, k * .95], (i + j) * 3); } f.setAttribute('color', new T.BufferAttribute(c, 3)); return f;
}
const une = l => { const g = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = l.reduce((a, x) => a + x.attributes[k].array.length, 0), v = new Float32Array(n); let o = 0; for (const x of l) { v.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(v, 3)); } return g; };
const hilada = (w, h, d, s) => { const n = 4, l = []; let x = -w / 2; const an = [...Array(n)].map((_, i) => .7 + .6 * azar(i, s)), t = an.reduce((a, b) => a + b); an.forEach((a, i) => { const u = w * a / t; l.push(bloque(u - .035, h, d, s + i * 9, { nx: 4, nz: 6, canto: .05, x0: x + u / 2 })); x += u; }); return une(l); };
const grano = (g, w, h, n, tonos, r = [1, 3], a = [.1, .4], s = 0) => { for (let i = 0; i < n; i++) { g.globalAlpha = a[0] + (a[1] - a[0]) * azar(i, s + 4); g.fillStyle = tonos[floor(azar(i, s + 5) * tonos.length)]; g.beginPath(); g.ellipse(azar(i, s) * w, azar(i, s + 1) * h, r[0] + (r[1] - r[0]) * azar(i, s + 2) ** 3, (r[0] + (r[1] - r[0]) * azar(i, s + 2) ** 3) * (.45 + .5 * azar(i, s + 3)), azar(i, s + 6) * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
const grieta = (g, x, y, a, l, s, ancho) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < l; i++) { a += (azar(i, s) - .5) * 1.3; x += cos(a) * 15; y += sin(a) * 15; g.lineTo(x, y); } g.lineWidth = ancho; g.stroke(); };
let cesped, mata;
const tepe = () => cesped ??= lienzo(1024, 1024, (g, w) => { g.fillStyle = '#4f8a2b'; g.fillRect(0, 0, w, w); g.lineCap = 'round'; for (let i = 0; i < 15000; i++) { const x = azar(i) * w, y = azar(i, 1) * w, a = -PI / 2 + (azar(i, 2) - .5) * 1.5, l = 9 + 17 * azar(i, 3); g.strokeStyle = VERDE[min(4, floor(5 * azar(i, 4) * (.35 + .65 * i / 15000)))]; g.globalAlpha = .55; g.lineWidth = 1.6 + 1.8 * azar(i, 5); for (const dx of x < 30 ? [0, w] : x > w - 30 ? [0, -w] : [0]) for (const dy of y < 30 ? [0, w] : [0]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + cos(a) * l, y + dy + sin(a) * l); g.stroke(); } } g.globalAlpha = 1; });
// Mata de hierba: siete hojas curvas, oscuras abajo
const hierba = () => mata ??= (() => { const P = [], C = [], N = [], a = new T.Color('#2c5a18'), b = new T.Color('#5f9f30'), c = new T.Color('#c2e070');
  for (let i = 0; i < 7; i++) { const g = i * 2.4 + azar(i), r = .1 * azar(i, 1), h = .6 + .4 * azar(i, 2), e = .16 + .34 * azar(i, 3), w = .045, x = cos(g) * r, z = sin(g) * r, dx = cos(g) * e, dz = sin(g) * e, ox = -sin(g) * w, oz = cos(g) * w, B = [[x - ox, 0, z - oz], [x + ox, 0, z + oz]], M = [[x + dx * .35 - ox * .8, h * .6, z + dz * .35 - oz * .8], [x + dx * .35 + ox * .8, h * .6, z + dz * .35 + oz * .8]], F = [x + dx, h, z + dz];
    for (const [v, k] of [[B[0], a], [B[1], a], [M[1], b], [B[0], a], [M[1], b], [M[0], b], [M[0], b], [M[1], b], [F, c]]) { P.push(...v); C.push(k.r, k.g, k.b); N.push(0, 1, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; })();
export const RUIDO = 'float hh(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}';
// La hierba se aparta al paso de cada golpe, falta en el hoyo y vuelve a crecer al cerrarse
const cede = s => { s.uniforms.golpes = golpes; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 golpes[8];').replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 raiz=instanceMatrix[3].xyz;vec2 aparta=vec2(0.);float crece=1.;for(int i=0;i<8;i++){vec4 h=golpes[i];if(h.w>90.)continue;vec2 d=raiz.xz-h.xy;float l=length(d)+1e-4,e=l-.2-h.w*6.5;aparta+=d/l*exp(-e*e*4.)*exp(-h.w*3.);if(h.z>0.)crece*=smoothstep(h.z*.8,h.z*1.15,l);}
  mat3 a=mat3(instanceMatrix);transformed*=crece;transformed+=position.y*position.y*(transpose(a)*vec3(aparta.x,-.35*length(aparta),aparta.y))/dot(a[0],a[0])*length(a[1])*.85;`); };
const pradera = {
  id: 'pradera', nombre: 'Pradera', que: 'Césped, tierra y piedra', barra: '#1b2d20', caja: '#d8d2c0', plano: q => [TIERRA[q.p || q.n][0]], hierba: 1,
  fondo: '#4f8a2b', gris: '#6f6853', camino: ALTO, sobre: '#7a5c10', bits: ['#fffdf4', '#b8966a', '#f0c23c', '#8fc64a'], hemi: ['#e6f3ff', '#66702c', 1.75], sol: ['#fff0cc', 2.9], LV: { ok: '#3fae7c', mid: '#f0a62c', full: '#d63a2e' }, LID: .46, yRotulo: .15, marca: '#fff6cf', pin: '#e0458f', cinta: ['#f3c12f', '#201c12'], hilo: { falta: '#ffcf33', hecha: '#3fae7c', mal: '#d63a2e' },
  piedra: ['#2b2c22', '#57584a', '#8a8b7c', '#b7b6a5', '#e0ddcb'], basalto: ['#141210', '#2a2623', '#494340', '#6d6560', '#a39a92'], losaPoule: '#6d5738', losaLava: '#241d1a', vapor: .12, espuma: '#e4f7f6', cable: '#5b4632',
  geo({ slab, placa, BW, BD, LH, LID }) { return { tapa: [1, 2, 3, 4].map(s => bloque(BW, LID, BD, s * 17)), piso: [5, 6, 7].map(s => hilada(BW - .12, LH - .015, BD - .12, s * 13)), losa: placa(BW, BD, .05, .44, .012), collar: placa(BW + .24, BD + .24, .028, .5, .008) }; },
  losaH: .05, losaFilo: '#6b5340',
  matLosa: t => new T.MeshStandardMaterial({ color: t.status === 'parked' ? '#585449' : '#676155', roughness: .97 }),
  matCollar: t => new T.MeshStandardMaterial({ color: '#4a3b2c', roughness: .98 }),
  caraLosa(g, w, h, t) {
    const s = semilla(t.title); g.fillStyle = '#676155'; g.fillRect(0, 0, w, h);
    grano(g, w, h, 70, ['#585449', '#736c5c', '#4e4a40'], [18, 90], [.16, .4], s); grano(g, w, h, 700, ['#3f3b34', '#8a8170', '#5a5348'], [1, 4], [.12, .38], s + 7);
    g.strokeStyle = '#3d3428'; g.globalAlpha = .45; g.lineWidth = 3; g.beginPath(); g.moveTo(40, h * .42); g.lineTo(w * .38, h * .5); g.lineTo(w * .7, h * .36); g.stroke(); g.globalAlpha = 1;
    return { tinta: '#f7f3e8', sombra: 'rgba(28,22,16,.72)', marco: '#3f3428', luz: 'rgba(247,243,232,.28)' };
  },
  matTapa: t => new T.MeshStandardMaterial({ vertexColors: true, color: t.status === 'done' ? '#98a07c' : t.status === 'parked' ? '#a39c8d' : '#d6cebb', roughness: .95 }),
  matPiso(k) { return new T.MeshStandardMaterial({ vertexColors: true, color: this.LV[k] || { old: '#8f8879', none: '#a19a89' }[k], roughness: .8 }); },
  cara(g, w, h, t) { // cara de piedra alisada
    const s = semilla(t.title), hecho = t.status === 'done', aparc = t.status === 'parked', b = hecho ? ['#a9b08f', '#8d9672', '#c1c6a8'] : aparc ? ['#aea797', '#969080', '#c3bcab'] : ['#e0d9c7', '#cdc5b1', '#f1ecdd']; g.fillStyle = b[0]; g.fillRect(0, 0, w, h);
    grano(g, w, h, 60, b, [30, 170], [.1, .32], s); grano(g, w, h, 900, ['#6f6857', b[2], '#8c8472'], [1, 5], [.12, .45], s + 9);
    g.strokeStyle = '#5b5444'; g.globalAlpha = .55; grieta(g, w * (.55 + .4 * azar(s)), 0, 1.9, 9, s, 4); grieta(g, w, h * (.2 + .4 * azar(s, 2)), 2.9, 7, s + 3, 3); g.globalAlpha = 1;
    return { tinta: hecho ? '#2a3018' : aparc ? '#37332a' : '#1d1912', sombra: ['rgba(255,252,240,.85)', 0, 4] };
  },
  remate(g, w, h, t, tapa = () => false) { const s = semilla(t.title), hecho = t.status === 'done'; grano(g, w, h, 260, ['#00000055', '#ffffff66'], [1, 4], [.2, .5], s + 20); g.fillStyle = 'rgba(40,32,20,.45)'; g.fillRect(0, h - 166, w, 7);
    if (hecho) { for (let i = 0; i < 150; i++) { const e = i % 2, u = azar(i, s + 1), v = azar(i, s + 2) ** 2.4 * 130, x = e ? w - v : w * (.45 + .55 * u), y = e ? h * (.12 + .56 * u) : h - v * .2; if (tapa(x, y, 12 + 26 * azar(i, 4))) continue; g.fillStyle = VERDE[1 + floor(azar(i, 3) * 3)]; g.globalAlpha = .85; g.beginPath(); g.ellipse(x, y, 12 + 26 * azar(i, 4), 9 + 18 * azar(i, 5), azar(i, 6) * 3, 0, 7); g.fill(); } g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const x = w - 40 - azar(i, s + 8) * 90, y = h * .3 + azar(i, s + 9) * 190; if (tapa(x, y, 20)) continue; g.fillStyle = '#fffdf0'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + cos(k * 1.05) * 11, y + sin(k * 1.05) * 11, 8, 0, 7); g.fill(); } g.fillStyle = '#e8b93a'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < 230; i++) { const e = i % 4, u = azar(i, s + 30), r = 5 + 17 * azar(i, s + 31) ** 2; g.beginPath(); g.arc(e === 0 ? 0 : e === 1 ? w : u * w, e === 2 ? 0 : e === 3 ? h : u * h, r, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; },
  halo: { blending: T.NormalBlending }, pulsa(gl, dim, s) { gl.halo.material.opacity = dim ? .15 : s; gl.halo.material.color.setScalar(1.25); gl.rim.material.color.setScalar(dim ? .35 : .85 + .25 * s); },
  // Cal sobre la hierba segada
  rotulo(g, txt, x, y, s, { letra, align = 'left', menor, tinta }) {
    g.textAlign = align; g.textBaseline = 'middle'; g.font = `700 ${s}px ${letra}`; const a = g.measureText(txt).width, x0 = align === 'left' ? x : x - a; g.save(); g.shadowColor = 'rgba(22,48,10,.85)'; g.shadowBlur = s * .4; g.fillStyle = 'rgba(28,58,14,.42)'; g.beginPath(); g.roundRect(x0 - s * .05, y - s * .46, a + s * .1, s * .92, s * .3); g.fill(); g.restore();
    g.fillStyle = tinta || (menor ? '#f3efd8' : '#fffef4'); g.shadowColor = 'rgba(20,40,8,.7)'; g.shadowBlur = 0; g.shadowOffsetY = s * .05; g.fillText(txt, x, y); g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(80,130,45,.55)'; for (let i = 0; i < a * .5; i++) { const r = .6 + 1.5 * azar(i, 3) ** 3; g.fillRect(x0 + azar(i, s) * a, y + (azar(i, 2) - .5) * s, r, r * 2.4); }
  },
  zona(q) { const k = TIERRA[q.p || q.n], w = q.w + .3, d = q.d + .3, e = 90, s = semilla((q.p || '') + q.n);
    return new T.Mesh(suelo(w, d), new T.MeshStandardMaterial({ roughness: 1, map: lienzo(w * e, d * e, (g, a, b) => { g.fillStyle = k[0]; g.fillRect(0, 0, a, b); grano(g, a, b, 130, k, [20, 95], [.08, .28], s); grano(g, a, b, 5200, [k[1], k[2], '#2d1c10'], [.7, 2.6], [.2, .65], s + 7);
      if (q.p === 'high') for (let y = 26; y < b; y += 30) { g.strokeStyle = '#2b160b'; g.globalAlpha = .28; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= a; x += 16) g.lineTo(x, y + 5 * ruido(x * .02, y + s)); g.stroke(); g.strokeStyle = k[2]; g.globalAlpha = .32; g.lineWidth = 5; g.translate(0, 9); g.stroke(); g.translate(0, -9); }
      if (q.n === 'parked') { g.strokeStyle = '#4e4029'; g.globalAlpha = .5; for (let i = 0; i < 26; i++) grieta(g, azar(i, 71) * a, azar(i, 72) * b, azar(i, 73) * 6, 6 + 7 * azar(i, 74), i + 80, 1.5 + azar(i, 75) * 1.6); }
      g.globalAlpha = 1; for (let i = 0; i < 60; i++) { const x = azar(i, s + 40) * a, y = azar(i, s + 41) * b, r = 2 + 7 * azar(i, s + 42) ** 3; g.fillStyle = 'rgba(20,10,4,.5)'; g.beginPath(); g.ellipse(x + 2, y + 2, r * 1.2, r * .9, 0, 0, 7); g.fill(); g.fillStyle = ['#a99f8c', '#c4baa5', '#857b69'][i % 3]; g.beginPath(); g.ellipse(x, y, r * 1.2, r * .85, azar(i, 9), 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,235,.4)'; g.beginPath(); g.ellipse(x - r * .3, y - r * .3, r * .5, r * .3, 0, 0, 7); g.fill(); }
      if (q.n === 'done') for (let i = 0; i < 90; i++) { const x = azar(i, 61) * a, y = azar(i, 62) * b; g.strokeStyle = VERDE[2 + i % 3]; g.lineWidth = 2.2; for (const u of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + u * 2, y - 6, x + u * 7, y - 8 - 4 * azar(i, 63)); g.stroke(); } }
      for (let i = 9; i--;) { g.strokeStyle = 'rgba(25,12,4,.085)'; g.lineWidth = 24 + i * 9; g.strokeRect(0, 0, a, b); } }) })); },
  agua(g, w, d) { // poza clara, con nenúfares
    g.fillStyle = ocaso(g, 0, 0, w, d, ['#2c6673', '#3f8a90', '#6fb6b0']); g.fillRect(0, 0, w, d); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(235,255,250,${.08 + .25 * azar(i)})`; g.lineWidth = .02 + .03 * azar(i, 1); g.beginPath(); g.ellipse(azar(i, 2) * w, azar(i, 3) * d, .2 + azar(i, 4) * .5, .07 + .12 * azar(i, 5), 0, PI * azar(i, 6), PI * (azar(i, 6) + 1)); g.stroke(); }
    for (let i = 9; i--;) { g.strokeStyle = 'rgba(16,38,30,.13)'; g.lineWidth = .16 + i * .15; g.beginPath(); g.roundRect(0, 0, w, d, 1); g.stroke(); }
    [[.72, .84], [1.12, 1.02], [3.05, 1.15], [.7, 2.5], [2.95, 3.1], [2.6, 3.32], [1.0, 3.2]].forEach(([x, y], i) => { const r = .15 + .11 * azar(i, 4), a = azar(i, 5) * 6; g.fillStyle = 'rgba(10,30,24,.4)'; g.beginPath(); g.arc(x + .04, y + .05, r, 0, 7); g.fill(); g.fillStyle = ['#5fa03a', '#79b84a', '#4c8a34'][i % 3]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + 5.7); g.fill(); if (i % 3 === 1) for (let k = 0; k < 7; k++) { g.fillStyle = k ? '#ffe9f2' : '#ffd76b'; g.beginPath(); g.arc(x + (k && cos(k) * .06), y + (k && sin(k) * .06), k ? .045 : .035, 0, 7); g.fill(); } });
  },
  // En un PC justo deja solo la hierba que cabe en 28 ms por fotograma; si la lenta no es ella, la deja toda. mide() pinta uno y espera a la gráfica
  aligera(mide) { const pon = h => { this.hierba = h; this.siega(); }, con = mide(); if (con < 28) return; pon(0); const sin = mide(); pon(sin > con * .9 ? 1 : lim((28 - sin) / (con - sin))); },
  entorno(g, { zs, W, D, x1, z0, z2, bajos, cols, LM, estanque, fosa, sillar }) {
    const libre = cols > 1 && estanque; // el hueco bajo la poule
    const H = ALTO, hoyos = zs.map(q => [q.w - .02, q.d - .02, .34, q.x + q.w / 2, q.z + q.d / 2 - D / 2]); if (estanque) hoyos.push([estanque.w + 1.1, estanque.d + 1.1, 1.15, estanque.x, estanque.z], [fosa.w + .84, fosa.d + .84, 1.35, fosa.x, fosa.z]);
    const { x: lx, z: lz } = fosa ?? { x: 0, z: 0 };
    // El tepe, de una pieza, con un hoyo por cuadro
    const f = new T.Shape([[-70, -55], [90, -55], [90, 55], [-70, 55]].map(p => new T.Vector2(...p))); for (const h of hoyos) f.holes.push(new T.Path(mordida(...h)));
    const m = new T.MeshStandardMaterial({ map: tepe(), roughness: 1 }), tierra = new T.MeshStandardMaterial({ color: '#4a2f1a', roughness: 1 }); m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.setScalar(1 / 6.5);
    m.onBeforeCompile = s => { s.uniforms.quema = { value: new T.Vector3(lx, -lz, estanque ? 1 : 0) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 quema;' + RUIDO).replace('#include <map_fragment>', `#include <map_fragment>
      vec2 u=vMapUv*6.5;float n=nn(u*.16)*.6+nn(u*.42+7.)*.4,v=nn(vec2(u.x*.09+u.y*.05,u.y*.5-u.x*.12));diffuseColor.rgb*=vec3(.74,.68,.62)+vec3(.50,.50,.42)*n;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.62,.14),.30*smoothstep(.55,.95,v));
      float q=length((u-quema.xy)*vec2(1.,.9))+1.1*nn(u*1.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.045,.035)*(.6+nn(u*9.)),quema.z*(1.-smoothstep(3.0,4.3,q)));`); };
    const t = new T.Mesh(new T.ExtrudeGeometry(f, { depth: H + .2, bevelEnabled: false }).rotateX(-PI / 2), [m, tierra]); t.position.y = -.2; t.receiveShadow = true; t.raycast = () => {}; g.add(t);
    // Dónde no crece alta: cuadros, rótulos y la figura de cal
    const dentro = (x, z, [w, d, r, cx, cz]) => { const a = abs(x - cx) - w / 2 + r, b = abs(z - cz) - d / 2 + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; }, fx = (W / 2 + x1) / 2 + .5, fz = 4.2, letras = [[-W / 2, W / 2, .15 - D / 2, 1.6 - D / 2], ...(bajos || [{ x: -W / 2, w: W, z: z2 }]).map(q => [q.x, q.x + q.w, q.z - .92 - D / 2, q.z - .1 - D / 2]), ...(bajos ? [] : [[-W / 2 - LM - .1, -W / 2 - .1, -9, z2 - 2 - D / 2]])]; if (estanque) { const x = estanque.x - estanque.w / 2, z = estanque.z - estanque.d / 2; letras.push([x - .4, x1 + .3, z - 2.6, z - .75]); } if (libre) letras.push([fx - 4.2, fx + 3.5, fz - 3.2, fz + 3.2]);
    const I = [], M = new T.Matrix4(), Q = new T.Quaternion(), e = new T.Euler(), F = [], X0 = -W / 2 - 13, X1 = x1 + 9, Z0 = z0 - 7, Z1 = D / 2 + 6, TOT = 60000;
    for (let i = 0; i < TOT && I.length < 17000; i++) { const x = X0 + (X1 - X0) * azar(i, 11), z = Z0 + (Z1 - Z0) * azar(i, 12), b = min(...hoyos.map(h => dentro(x, z, h))); if (b < .015) continue; const orilla = b < .26, l = letras.some(([a, c, d, f]) => x > a && x < c && z > d && z < f); if (l && !orilla) continue; const n = ruido(x * .35 + 9, z * .35 + 4); if (!orilla && azar(i, 13) > .1 + .75 * sua(.45, .8, n)) continue;
      const q = hypot(x - lx, z - lz), quema = estanque ? 1 - sua(2.9, 4.4, q) : 0, k = orilla ? .17 + .15 * azar(i, 14) : .24 + .3 * azar(i, 14) * (.5 + n); I.push([x, z, (l ? .7 : 1) * k, quema, i, orilla]); if (!orilla && !quema && n > .66 && azar(i, 15) > .86) F.push([x, z, k, i]); }
    I.sort((a, b) => b[5] - a[5]); const orillas = I.filter(q => q[5]).length;
    const mh = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mh.onBeforeCompile = s => { cede(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    const pasto = new T.InstancedMesh(hierba(), mh, I.length), c = new T.Color(); I.forEach(([x, z, k, quema, i], j) => { pasto.setMatrixAt(j, M.compose(new T.Vector3(x, H - .02, z), Q.setFromEuler(e.set((azar(i, 21) - .5) * .3, azar(i, 22) * 6.3, (azar(i, 23) - .5) * .3)), new T.Vector3(k * 1.15, k, k * 1.15))); const v = .72 + .5 * azar(i, 24); c.setRGB(v * (1 + .22 * azar(i, 25)), v, v * .8); if (quema) c.lerp(new T.Color('#2a1d14'), quema); pasto.setColorAt(j, c); });
    this.siega = () => { pasto.count = round(orillas + (I.length - orillas) * this.hierba); }; this.siega(); pasto.receiveShadow = true; pasto.frustumCulled = false; pasto.raycast = () => {}; g.add(pasto);
    const flor = une([0, 1, 2, 3, 4, 5].map(i => { const a = i ? new T.CircleGeometry(.055, 6).rotateX(-PI / 2).translate(cos(i * 1.257) * .062, 0, sin(i * 1.257) * .062) : new T.CircleGeometry(.042, 6).rotateX(-PI / 2).translate(0, .012, 0), b = a.toNonIndexed(), n = b.attributes.position.count; b.setAttribute('color', new T.Float32BufferAttribute([...Array(n)].flatMap(() => i ? [1, 1, 1] : [.95, .6, .08]), 3)); return b; }));
    const fl = new T.InstancedMesh(flor, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), F.length); fl.material.onBeforeCompile = cede; F.forEach(([x, z, k, i], j) => { fl.setMatrixAt(j, M.compose(new T.Vector3(x, H + k * .9, z), Q.setFromEuler(e.set(.35, azar(i, 31) * 6, 0)), new T.Vector3(1, 1, 1).multiplyScalar(.6 + .4 * azar(i, 32)))); fl.setColorAt(j, c.set(['#fffdf4', '#fffdf4', '#e3c4ff', '#ffe98a'][floor(ruido(x * .3, z * .3 + 50) * 3.99)])); }); fl.frustumCulled = false; fl.raycast = () => {}; g.add(fl);
    // Peñas sueltas
    const lado = x1 + (libre ? 0 : 1.4), R = [[-W / 2 - 3.3, -6.5, 1.5], [-W / 2 - 2.5, -5.6, .8], [-W / 2 - 4.6, 3.5, 1.9], [-W / 2 - 3.4, 4.6, .9], [lado + 1.3, -2.2, 1.5], [lado + .2, -1.6, .75], [lado + 1.6, 9.2, 1.7], [-3, z0 - 1.6, 1.2], [-1.9, z0 - 1.3, .7], [-W / 2 - 2.6, 10.8, 1.2]], pe = new T.InstancedMesh(sillar.geo, sillar.mat, R.length); R.forEach(([x, z, k], i) => { pe.setMatrixAt(i, M.compose(new T.Vector3(x, H + k * .16, z), Q.setFromEuler(e.set(azar(i, 41) * .5, azar(i, 42) * 6, azar(i, 43) * .5)), new T.Vector3(k * 1.25, k * .8, k))); pe.setColorAt(i, c.setRGB(1, .98, .93)); }); pe.castShadow = pe.receiveShadow = true; pe.frustumCulled = false; g.add(pe); this.duro = pe;
    this.quemado = (x, z) => estanque && hypot(x - lx, (z - lz) * .9) < 3.1;
    this.cal = libre && pon(g, suelo(7.9, 6.56), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: lienzo(1200, 996, figura) }), fx - .4, H + .012, fz);
  }
};
// Figura de cal en la ladera, original: un ciervo que salta, de trazos que se afilan
function figura(g, w, h) {
  const tr = (p, a, b, m) => { const c = new T.CatmullRomCurve3(p.map(([x, y]) => new T.Vector3(x, y + 60, 0)), false, 'centripetal'); for (let i = 0; i <= 420; i++) { const u = i / 420, q = c.getPointAt(u), r = (a + (b - a) * u + m * sin(PI * u) ** .8) * (.93 + .14 * ruido(u * 26, p[0][0])); g.beginPath(); g.arc(q.x, q.y, max(1.5, r), 0, 7); g.fill(); } };
  const dibuja = () => {
    tr([[128, 372], [205, 306], [290, 300], [352, 372], [470, 424], [640, 408], [800, 426], [905, 510], [945, 625], [1050, 668], [1160, 640]], 7, 3, 21);
    tr([[150, 396], [235, 392], [292, 448], [372, 560], [520, 600], [676, 556], [780, 588], [820, 700], [925, 778], [1055, 800]], 5, 3, 14);
    tr([[392, 560], [300, 640], [190, 612], [96, 672]], 13, 3, 6); tr([[462, 596], [408, 716], [282, 738], [204, 826]], 13, 3, 6);
    tr([[262, 296], [272, 196], [360, 118], [500, 84], [610, 104]], 10, 2, 6); tr([[276, 200], [214, 128], [218, 52]], 7, 2, 3); tr([[352, 122], [326, 62], [350, 2]], 7, 2, 3); tr([[446, 92], [446, 38], [486, -8]], 6, 2, 3);
    tr([[292, 296], [372, 218], [492, 188], [600, 210]], 8, 2, 4); tr([[428, 200], [446, 156], [500, 134]], 5, 2, 2); tr([[312, 312], [384, 296], [436, 326]], 5, 2, 9); tr([[846, 446], [902, 408], [908, 352]], 9, 2, 5);
    tr([...Array(26)].map((_, i) => { const a = i * .5 + 2.2, r = 6 + i * 2.9; return [800 + cos(a) * r, 508 + sin(a) * r * .92]; }), 4, 7, 2); tr([...Array(20)].map((_, i) => { const a = -i * .5 + .4, r = 5 + i * 2.8; return [462 + cos(a) * r, 506 + sin(a) * r * .92]; }), 4, 6, 2);
  };
  g.save(); g.shadowColor = 'rgba(18,40,8,.9)'; g.shadowBlur = 9; g.shadowOffsetY = -3; g.fillStyle = '#33240f'; dibuja(); g.restore(); g.save(); g.translate(1, 4); g.fillStyle = '#efecd8'; dibuja(); g.restore(); g.lineWidth = 7; g.strokeStyle = '#efecd8'; g.beginPath(); g.arc(222, 402, 11, 0, 7); g.stroke();
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { g.globalAlpha = .25 + .5 * azar(i, 5); const r = .8 + 3 * azar(i, 3) ** 4; g.beginPath(); g.arc(azar(i) * w, azar(i, 1) * h, r, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

export const SKINS = { synthwave, pradera, mazmorra, cyberpunk, playa };
const pagina = document.documentElement.dataset; // la pone index.html antes de pintar nada, para que no se vea la otra
export let SKIN = SKINS[pagina.skin]?.geo ? SKINS[pagina.skin] : (SKINS[pagina.skin] ? pradera : synthwave);
export function ponSkin(id) { SKIN = SKINS[id]; pagina.skin = id; document.querySelector('[name=theme-color]').content = SKIN.barra; try { localStorage.skin = id; } catch {} }
const CARGA = { mazmorra: () => import('./mazmorra.js').then(m => m.mazmorra), cyberpunk: () => import('./cyberpunk.js').then(m => m.cyberpunk), playa: () => import('./playa.js').then(m => m.playaSkin) };
export async function cargaSkin(id) {
  if (!CARGA[id] || SKINS[id]?.geo) return SKINS[id] || SKIN;
  SKINS[id] = await CARGA[id]();
  return SKINS[id];
}
