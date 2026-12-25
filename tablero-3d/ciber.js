// Las herramientas de la Cyberpunk: el ruido, los charcos, los focos de color, el neón y los glifos inventados. Las usan cyberpunk.js y koi.js.
import * as T from 'three';
import { RELOJ, RUIDO, azar, malla } from './forja.js';
const { min, max, sin, cos, PI, floor } = Math;
export const lin = (c, k = 1) => { const q = new T.Color(c); return new T.Vector3(q.r * k, q.g * k, q.b * k); };
export const suma = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
export const PALETA = { acido: '#e9ff3b', turquesa: '#19d3c5', rosa: '#ff3fa0', acero: '#6f7f88', esmeralda: '#0fa877', alarma: '#ff2f55', bruma: '#1e3a40' };

/* ---------- los charcos: dónde hay agua y las ondas de las gotas. Los leen el suelo, el reflejo del koi y, con charcoEn(), el pico ---------- */
export const POZA = { value: new T.Vector4(0, 0, 1, 0) }; // el charco grande, bajo el koi: x, z, radio
// El mismo ruido aquí y en la gráfica, sin seno, para que un charco esté donde se ve en cualquier aparato
const fr = x => x - floor(x), hc = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const nc = (x, y) => { const i = floor(x), j = floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), m = (a, b, k) => a + (b - a) * k; return m(m(hc(i, j), hc(i + 1, j), u), m(hc(i, j + 1), hc(i + 1, j + 1), u), v); };
export const charcoEn = (x, z) => { const { x: a, y: b, z: r } = POZA.value, d = Math.hypot(x - a, (z - b) * 1.12) / r, k = min(1, max(0, (1.25 - d) / .7)); return nc(x * .29 + 219.4, z * .29 + 137.4) * .6 + nc(x * .83 + 2.6, z * .83 + 3.9) * .27 + nc(x * 2.6, z * 2.6) * .13 + .5 * k * k * (3 - 2 * k) > .588; };
export const CHARCO = RUIDO + `uniform vec4 poza;uniform float reloj;
float hc(vec2 q){vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float nc(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hc(i),hc(i+vec2(1,0)),f.x),mix(hc(i+vec2(0,1)),hc(i+vec2(1,1)),f.x),f.y);}
float charco(vec2 p){float n=nc(p*.29+vec2(219.4,137.4))*.6+nc(p*.83+vec2(2.6,3.9))*.27+nc(p*2.6)*.13,d=length((p-poza.xy)*vec2(1.,1.12))/poza.z;return smoothstep(.565,.61,n+.5*smoothstep(1.25,.55,d));}
vec2 gotas(vec2 p){vec2 s=vec2(0.);for(int k=0;k<2;k++){float e=k==0?.8:1.35;vec2 q=p*e+float(k)*17.3,g=floor(q);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=g+vec2(i,j);float h=hh(c+float(k)*5.),t=reloj*.75+h*9.,u=fract(t);vec2 o=c+.5+.3*(vec2(hh(c+floor(t)),hh(c.yx+floor(t)+3.))-.5)-q;float d=length(o),r=u*.95;s+=step(.45,h)*(o/max(d,.01))*sin((d-r)*34.)*exp(-pow((d-r)*9.,2.))*(1.-u)*(1.-u);}}return s;}`;

/* ---------- la luz de color: la suma cada material, sin luces de verdad ---------- */
const N = 10, FOCO = { value: Array.from({ length: N }, () => new T.Vector4(0, -99, 0, 0)) }, TINTE = { value: Array.from({ length: N }, () => new T.Vector3()) };
export function enciende(l) { FOCO.value.forEach((v, i) => { if (l[i]) { v.set(...l[i][0], l[i][2]); TINTE.value[i].copy(lin(l[i][1])); } else v.set(0, -99, 0, 0); }); }
// Metal mojado: focos de color, canto claro y, si la geometría trae "luz", lo que brilla solo
export function moja(m, { luz = 0, grano = 1, fuerza = 1, extra = '' } = {}) {
  m.customProgramCacheKey = () => ['ciber', luz, grano, fuerza, extra].join();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { foco: FOCO, tinte: TINTE, reloj: RELOJ });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;' + (luz ? 'attribute vec3 luz;varying vec3 vLuz;' : '')).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 mu=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmu=instanceMatrix*mu;\n#endif\nvMu=(modelMatrix*mu).xyz;' + (luz ? 'vLuz=luz;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMu;uniform vec4 foco[${N}];uniform vec3 tinte[${N}];uniform float reloj;${luz ? 'varying vec3 vLuz;' : ''}` + RUIDO)
      .replace('#include <color_fragment>', '#include <color_fragment>' + (grano ? '\n{vec2 q=vMu.xz+vMu.yy*vec2(1.3,.7);diffuseColor.rgb*=(.72+.3*nn(q*1.7)+.2*nn(q*vec2(3.,31.)))*(1.-.4*smoothstep(.7,.95,nn(q*7.)));}' : ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 nW=inverseTransformDirection(normal,viewMatrix),vW=normalize(cameraPosition-vMu),l=vec3(0.);
        for(int i=0;i<${N};i++){vec3 d=foco[i].xyz-vMu;float q=dot(d,d);vec3 u=d/sqrt(q);l+=tinte[i]*foco[i].w/(1.+q*.22)*(diffuseColor.rgb*(max(0.,dot(nW,u))*.9+.12)*3.+.35*pow(max(0.,dot(nW,normalize(u+vW))),22.));}
        totalEmissiveRadiance+=l*${fuerza.toFixed(2)}+vec3(.05,.105,.115)*pow(1.-max(0.,dot(nW,vW)),3.)*(.4+.6*max(0.,nW.y));${luz ? 'totalEmissiveRadiance+=vLuz;' : ''}${extra}}`);
  };
  return m;
}
export const chapa = (o, m) => moja(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25, ...m }), o);

/* ---------- piezas con luz propia ---------- */
// Une [geometría, color, dónde, luz]; la luz es un color que brilla solo
export function arma(l) {
  const P = [], N = [], C = [], L = [], c = new T.Color(), k = new T.Color();
  for (const [geo, color, m, luz, fuerza = 1] of l) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; c.set(color); k.set(luz ?? '#000').multiplyScalar(luz ? fuerza : 0);
    for (let i = 0; i < p.count; i++) { const t = .92 + .16 * azar(floor(i / 6), P.length % 911); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r * t, c.g * t, c.b * t); L.push(k.r, k.g, k.b); }
  }
  return malla({ position: P, normal: N, color: C, luz: L });
}
// Un tubo de neón por el borde de un rectángulo redondeado
export function aro(w, d, r, grueso = .035, y = 0) {
  const l = [], n = 5; for (const [cx, cz, a0] of [[w / 2 - r, d / 2 - r, 0], [r - w / 2, d / 2 - r, PI / 2], [r - w / 2, r - d / 2, PI], [w / 2 - r, r - d / 2, 1.5 * PI]]) for (let i = 0; i <= n; i++) { const a = a0 + PI / 2 * i / n; l.push(new T.Vector3(cx + r * cos(a), y, cz + r * sin(a))); }
  const c = new T.CurvePath(); l.forEach((p, i) => c.add(new T.LineCurve3(p, l[(i + 1) % l.length]))); return new T.TubeGeometry(c, 96, grueso, 6, true);
}

/* ---------- glifos inventados: trazos sobre una rejilla de 3 x 3, sin letras de ningún alfabeto ---------- */
export function glifo(g, x, y, s, n) {
  const p = i => [x + (i % 3 - 1) * s * .42, y + (floor(i / 3) - 1) * s * .42]; g.beginPath();
  const a = floor(azar(n, 1) * 4), l = [[0, 6, 8], [2, 0, 6], [1, 7, 6], [0, 2, 8]][a]; l.forEach((i, j) => g[j ? 'lineTo' : 'moveTo'](...p(i)));
  if (azar(n, 2) > .4) { const q = p([4, 1, 3, 5][floor(azar(n, 3) * 4)]); g.moveTo(q[0] + s * .2, q[1]); g.arc(q[0], q[1], s * .2, 0, PI * (azar(n, 4) > .5 ? 2 : 1.2)); }
  if (azar(n, 5) > .35) { const [i, j] = [[3, 5], [1, 4], [4, 8], [3, 4]][floor(azar(n, 6) * 4)]; g.moveTo(...p(i)); g.lineTo(...p(j)); }
  g.stroke();
}
