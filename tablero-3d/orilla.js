// Las herramientas de la Playa: la arena y el mar en un solo suelo, las rocas, las palmeras, las sombrillas y las conchas. Las usan playa.js y castillo.js.
import * as T from 'three';
import { azar, RUIDO, FIJO, nc, RELOJ, golpes, junta, malla, cil, en } from './forja.js';
const { min, max, abs, sin, cos, PI, floor, round, hypot, sign } = Math;
export const SUELO = -.07;
export const LUZ = { value: new T.Color('#fff') }; // el tinte de la hora, para lo que no recibe luz (hora.js)

// Un material normal con trozos de sombreador: vMu es el sitio en el mundo; nW, la normal
export function parche(m, { clave, uni = {}, vert = '', cabV = '', cab = '', color = '', normal = '', luz = '' }) {
  m.customProgramCacheKey = () => 'playa-' + clave;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { reloj: RELOJ }, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;uniform float reloj;' + cabV).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 mu=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmu=instanceMatrix*mu;\n#endif\nvMu=(modelMatrix*mu).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;uniform float reloj;' + RUIDO + cab)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${color}}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 nW=inverseTransformDirection(normal,viewMatrix);${normal}normal=normalize((viewMatrix*vec4(nW,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{${luz}}`);
  };
  return m;
}

// El ruido con su pendiente (g3d: valor y x, y, z): de una vez sale el grano y su relieve, y la gráfica compila mucho antes
const PEND = `vec3 nd(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=hh(i),b=hh(i+vec2(1,0)),c=hh(i+vec2(0,1)),k=a-b-c+hh(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,d*(vec2(b-a,c-a)+k*u.yx));}`;

/* ---------- el suelo: arena seca, arena mojada y mar ---------- */
// costa: z de la orilla de arriba, x de la derecha, cuánto entra abajo; foso: x, z, radio y medio ancho; quema: x, z y si hay; hoyos: rectángulos que oscurecen la arena a su lado
const MAR = `uniform vec4 costa,foso,poza;uniform vec3 quema;
float mar(vec2 p){float n=(nc(p*.15+vec2(101.,1109.))-.5)*2.6+(nc(p*.55+7.)-.5)*.8,a=costa.x-p.y,b=(p.x-costa.y+costa.z*smoothstep(-3.,14.,p.y))*.92,h=max(4.-abs(a-b),0.)/4.;return max(a,b)+h*h+n*.55;}
float zanja(vec2 p){float r=length((p-foso.xy)*vec2(1.,1.06))+(nc(p*1.1)-.5)*.55;return foso.w-abs(r-foso.z);}
float marea(vec2 p){return .46*sin(reloj*.5+nc(p*.12)*6.)+.12*sin(reloj*1.2+p.x*.4);}`;
// Lo mismo aquí, para que el pico salpique donde se ve agua: 'charco' en el mar y en el foso, 'mojada' a su lado y 'ceniza' junto al pozo
const suave = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function terreno(x, z, { costa, foso, quema, poza }) {
  const n = (nc(x * .15 + 101, z * .15 + 1109) - .5) * 2.6 + (nc(x * .55 + 7, z * .55 + 7) - .5) * .8, a = costa.x - z, b = (x - costa.y + costa.z * suave(-3, 14, z)) * .92, h = max(4 - abs(a - b), 0) / 4, d = max(a, b) + h * h + n * .55, m = foso.w - abs(hypot(x - foso.x, (z - foso.y) * 1.06) + (nc(x * 1.1, z * 1.1) - .5) * .55 - foso.z), t = RELOJ.value;
  if (max(d + .46 * sin(t * .5 + nc(x * .12, z * .12) * 6) + .12 * sin(t * 1.2 + x * .4), m * 1.3) > .02) return 'charco';
  if (d > -1.1 || m > -.35 || hypot(max(abs(x - poza.x) - poza.z, 0), max(abs(z - poza.y) - poza.w, 0)) < .55) return 'mojada';
  return quema.z && hypot(x - quema.x, (z - quema.y) * .92) < 3.2 && 'ceniza';
}
export function playa({ costa, foso, quema, poza }) {
  return parche(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), {
    clave: 'suelo', uni: { costa: { value: costa }, foso: { value: foso }, quema: { value: quema }, poza: { value: poza }, golpes, tinte: LUZ },
    cab: FIJO + PEND + 'uniform vec4 golpes[8];uniform vec3 tinte;' + MAR + `
    vec2 hz(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);}
    float red(vec2 p,float v){vec2 g=floor(p),f=fract(p);float a=9.,b=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),r=o+.5+.42*sin(reloj*v+6.2831*hz(g+o))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
    float pompas(vec2 p,float r,float v){vec2 g=floor(p),f=fract(p);float a=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),h=hz(g+o);a=min(a,length(o+.5+.40*sin(reloj*v+6.2831*h)-f)-r*(.5+.7*h.x));}return a;}
    float rizo(vec2 p){float w=nn(p*.33)*7.+nn(p*.95+3.)*2.;return sin(p.y*8.2+p.x*2.6+w)*.5*smoothstep(.36,.72,nn(p*.19+11.))*.030+nn(p*2.1)*.045+nn(p*.6+5.)*.16;}
    float gAgua=0.,gHum=0.,gEsp=0.;`,
    color: `
    vec2 p=vMu.xz;float d=mar(p),t=reloj,s=d+marea(p),m=zanja(p);
    gHum=max(smoothstep(-2.1,-.35,d+.35*(nn(p*.8)-.5)),smoothstep(-.75,-.05,m));{vec2 c=abs(p-poza.xy)-poza.zw;gHum=max(gHum,.85*smoothstep(.95,.25,length(max(c,0.))+.6*(nn(p*1.7)-.5)));}
    float a=nn(p*.42),b=nn(p*2.7+4.),c=nn(p*19.),e=nn(p*47.),lejos=smoothstep(.02,.09,fwidth(p.x));
    vec3 ar=mix(vec3(.70,.455,.185),vec3(.98,.735,.385),a*.55+b*.45);ar*=mix(.82+.22*c+.14*e,1.,lejos);
    ar=mix(ar,ar*vec3(.70,.56,.44),.55*smoothstep(.74,.90,nn(p*9.3+21.))*(1.-lejos));
    ar=mix(ar,ar*vec3(.50,.44,.41),gHum);
    float q=length((p-quema.xy)*vec2(1.,.92))+1.0*nn(p*1.5);ar=mix(ar,vec3(.045,.036,.034)*(.6+.9*c),quema.z*(1.-smoothstep(2.9,4.5,q)));
    float pr=max(s,m*1.3);gAgua=smoothstep(0.,.05,pr);
    if(gAgua>0.){
      float mr=step(m*1.3,s),L=red(p*vec2(1.35,1.75)+vec2(0.,t*.05),.32),L2=red(p*2.1+3.,.5);
      vec3 az=mix(vec3(.27,.70,.60),vec3(.015,.475,.475),smoothstep(0.,2.6,pr));az=mix(az,vec3(.003,.235,.33),smoothstep(2.2,9.,s));az=mix(az,vec3(.002,.13,.21),smoothstep(9.,26.,s));
      az+=vec3(.20,.30,.24)*(pow(1.-min(1.,L*1.5),5.)*smoothstep(.25,.75,nn(p*.7+t*.08))+.5*pow(1.-min(1.,L2*1.5),5.)*smoothstep(.35,.7,nn(p*.9-t*.06)))*smoothstep(6.,.5,s)*.8;az*=.90+.22*nn(p*.5+t*.12);
      ar=mix(ar,az,gAgua*mix(.52,.97,smoothstep(0.,1.1,pr)));
      float x=(d+t*.34+(nn(p*.22+t*.015)-.5)*2.6)/3.3,fr=fract(x),q=max(smoothstep(0.,.05,fr)*(1.-smoothstep(.05,.62,fr))*smoothstep(12.,1.,s)*(.6+.9*nn(p*.75+3.)),(1.-smoothstep(0.,.55,s))*.9)*mr,f=0.;
      q=max(q,(1.-mr)*(1.-smoothstep(.0,.20,m))*.8);
      for(int i=0;i<8;i++){vec4 h=golpes[i];if(h.w>1.4)continue;float e=length(p-h.xy)-.25-h.w*2.2;q=max(q,exp(-e*e*14.)*(1.-smoothstep(.5,1.4,h.w)));q=max(q,.8*(1.-smoothstep(.2,.7,length(p-h.xy)))*(1.-smoothstep(.4,1.2,h.w)));}
      if(q>.02){vec2 w=p+.34*(vec2(nn(p*1.6+t*.05),nn(p*1.6+9.-t*.04))-.5);float a=pompas(w*1.15,mix(1.0,.06,sqrt(q)),.22),b=pompas(w*3.3+4.,mix(.85,.08,q),.30),c=lejos<.9?pompas(w*9.,.46,.0):.2;
        f=smoothstep(0.,.16,a)*smoothstep(-.04,.14,b)*mix(smoothstep(-.10,.16,c),.85,max(lejos,smoothstep(.5,1.,q)*.6));f=max(f,.40*q*smoothstep(-.5,.1,a));}
      f=max(f,(1.-smoothstep(.02,.09+.10*nn(p*3.),max(s,m*1.3)))*.92);
      f*=.80+.30*L2;gEsp=clamp(f,0.,1.);ar=mix(ar,vec3(.93,.96,.93),gEsp);
    }
    diffuseColor.rgb=ar;`,
    normal: `
    vec2 p=vMu.xz;float e=.045,k=1.-.8*gHum;if(gAgua<.5){float h=rizo(p);nW+=vec3(h-rizo(p+vec2(e,0.)),0.,h-rizo(p+vec2(0.,e)))/e*k*1.15;}
    else{vec2 h=nd(p*1.3+reloj*.5).yz*.12+nd(p*3.1-reloj*.7).yz*.12;nW-=vec3(h.x,0.,h.y)*(1.-gEsp)*1.1;}nW=normalize(nW);`,
    luz: `
    vec2 p=vMu.xz;vec3 v=normalize(cameraPosition-vMu),n2=inverseTransformDirection(normal,viewMatrix),r=reflect(-v,n2);float cielo=pow(1.-max(0.,dot(n2,v)),3.);
    totalEmissiveRadiance+=tinte*vec3(.55,.80,.92)*(gAgua*(1.-gEsp)*.55+gHum*(1.-gAgua)*.35)*cielo;
    float br=pow(max(0.,dot(r,normalize(vec3(-.30,.80,-.52)))),90.),ch=mix(1.7*smoothstep(.34,.50,nn(p*8.+vec2(reloj*.7,-reloj*.5))*nn(mat2(.6,.8,-.8,.6)*p*9.+reloj*.4)),1.,smoothstep(.010,.022,fwidth(p.x)));totalEmissiveRadiance+=tinte*vec3(1.,.95,.80)*br*(gAgua*(1.-gEsp)*.9*ch+gHum*(1.-gAgua)*.10);`,
  });
}

/* ---------- materiales ---------- */
const GRANO = PEND + `vec4 g3d(vec3 p){float i=floor(p.y),f=p.y-i,u=f*f*(3.-2.*f);vec3 a=nd(p.xz+i*vec2(17.3,9.1)),b=nd(p.xz+(i+1.)*vec2(17.3,9.1)),m=mix(a,b,u);return vec4(m.x,m.y,(b.x-a.x)*6.*f*(1.-f),m.z);}vec4 gB,gC;float g3(vec3 p){float i=floor(p.y),f=p.y-i;f=f*f*(3.-2.*f);return mix(nn(p.xz+i*vec2(17.3,9.1)),nn(p.xz+(i+1.)*vec2(17.3,9.1)),f);}`;
// Arena apretada: estratos, grano y la humedad que sube desde abajo
export const arena = o => parche(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o }), {
  clave: 'arena', cab: GRANO,
  color: `vec3 q=vMu;gB=g3d(q*8.);gC=g3d(q*27.);float a=g3(q*2.3),b=gB.x,c=gC.x,w=smoothstep(.0,1.5,q.y+.7*(a-.5));diffuseColor.rgb*=mix(vec3(.50,.43,.38),vec3(1.),w)*(.80+.18*a+.16*b+.16*c);diffuseColor.rgb*=1.-.07*smoothstep(.55,.95,sin(q.y*15.+3.*a)*.5+.5);`,
  normal: `nW=normalize(nW-(gB.yzw*.20+gC.yzw*.16));`,
});
export const roca = (o, agua = .2) => parche(new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...o }), {
  clave: 'roca' + agua, cab: GRANO,
  color: `vec3 q=vMu;gB=g3d(q*6.+3.);gC=g3d(q*21.);float a=g3(q*1.7),b=gB.x,c=gC.x;diffuseColor.rgb*=.74+.26*a+.18*b+.14*c;diffuseColor.rgb*=1.-.35*smoothstep(.70,.86,g3(q*4.1+9.));diffuseColor.rgb*=mix(vec3(.50,.55,.52),vec3(1.),smoothstep(-.02,.10,q.y-(${agua.toFixed(2)})+.12*(b-.5)));`,
  normal: `nW=normalize(nW-(gB.yzw*.22+gC.yzw*.15));`,
});
// Madera lavada por el mar; la veta va por x o por z
export const madera = (o, eje = 'x') => parche(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, ...o }), {
  clave: 'madera' + eje, color: `vec2 q=vMu.${eje === 'x' ? 'xz' : 'zx'};q.y+=vMu.y*.7;float w=nn(q*vec2(.5,2.))*1.4,a=nn(vec2(q.x*.9,q.y*15.+w*3.)),b=nn(vec2(q.x*2.6,q.y*44.)),c=smoothstep(.80,.90,nn(vec2(q.x*.7+4.,q.y*24.)));diffuseColor.rgb*=.78+.26*a+.18*b;diffuseColor.rgb*=1.-.45*c;`,
});
export const pintada = (o, extra = {}) => parche(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o }), { clave: 'lisa' + (extra.clave ?? ''), ...extra, ...(extra.clave && { clave: 'lisa' + extra.clave }) });

/* ---------- piezas ---------- */
// Un canto rodado: icosaedro mordido
export function canto(s, det = 2, k = .3) {
  const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, v = new T.Vector3(), f = (x, y, z) => sin(x * 2.1 + s) * sin(y * 2.7 + s * 2) + .6 * sin(z * 3.3 + s * 3 + x * 1.7) + .35 * sin(x * 6.1 + z * 5.2 + s) * sin(y * 5.7);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + k * .42 * f(v.x, v.y, v.z); v.multiplyScalar(q); v.y = sign(v.y) * abs(v.y) ** 1.15 * .86; p.setXYZ(i, v.x, v.y, v.z); }
  // caras planas a medias: normal de la cara mezclada con la del centro
  g.computeVertexNormals(); const n = g.attributes.normal, w = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); w.fromBufferAttribute(n, i).lerp(v, .55).normalize(); n.setXYZ(i, w.x, w.y, w.z); }
  g.deleteAttribute('uv'); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g;
}
// l = [x, y, z, ancho, alto, fondo, giro, claro]
export function rocas(g, l, color, mat, s = 1) {
  const c = new T.Color(), b = new T.Color(color); for (let v = 0; v < 3; v++) {
    const q = l.filter((_, i) => i % 3 === v); if (!q.length) continue; const m = new T.InstancedMesh(canto(s + v * 4.7), mat, q.length);
    q.forEach(([x, y, z, w, h, d, r, k], i) => { m.setMatrixAt(i, en(x, y, z, (azar(i, v + s) - .5) * .4, r, (azar(i, v + s + 3) - .5) * .4, w, h, d)); m.setColorAt(i, c.copy(b).multiplyScalar(k)); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; g.add(m);
  }
}
// Estrella de mar: cinco brazos que se afilan, con su dorso alzado
export function estrella() {
  const n = 40, P = [], I = [], C = [], c = new T.Color(), a = new T.Color('#ffffff'), b = new T.Color('#ffd9b8'), R = 4;
  for (let j = 0; j <= R; j++) for (let i = 0; i < n; i++) {
    const t = i / n * 2 * PI, k = abs(((i / n * 5) % 1) - .5) * 2, borde = .26 + .74 * k ** 2.6, u = j / R, r = borde * u, dorso = (1 - u * u) * .13 * (.55 + .8 * (1 - u)) + .035 * k * (1 - u); P.push(cos(t) * r, dorso + (j === R ? -.03 : 0), sin(t) * r); c.copy(k > .93 && j % 2 ? b : a).multiplyScalar(.82 + .3 * (1 - u) + (k > .9 ? .12 : 0)); C.push(c.r, c.g, c.b);
    if (j < R) { const q = j * n + i, w = j * n + (i + 1) % n; I.push(q, w, q + n, w, w + n, q + n); }
  }
  const g = malla({ position: P, color: C }); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Venera: abanico de costillas
export function venera() {
  const n = 22, P = [], I = [], C = [], R = 5; for (let j = 0; j <= R; j++) for (let i = 0; i <= n; i++) { const u = j / R, a = (i / n - .5) * 2.5, co = cos(i / n * PI * 22), r = u * (1 + .04 * co), y = sin(u * PI * .62) * .36 * (1 - .5 * abs(i / n - .5)) * (1 - .55 * u * u) + .028 * co * u; P.push(sin(a) * r, y, cos(a) * r - .5); const k = (.80 + .16 * co) * (1 - .22 * (floor(u * 5) % 2)); C.push(k, k * .97, k * .94); if (j < R && i < n) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
  const g = malla({ position: P, color: C }); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Caracola: un tubo que se enrosca y se afila
export function caracola() {
  const P = [], I = [], C = [], N = 64, M = 6; for (let i = 0; i <= N; i++) { const u = i / N, a = u * 2 * PI * 4.2, r = .42 * (1 - u) ** 1.25, R = r * .62, y = .95 * u ** .8; for (let j = 0; j <= M; j++) { const b = j / M * 2 * PI, q = R + cos(b) * r * .72; P.push(cos(a) * q, y + sin(b) * r * .8, sin(a) * q); const k = .78 + .22 * sin(b) - .14 * (sin(u * 60 + b) > .5); C.push(k, k * .96, k * .9); if (i < N && j < M) { const w = i * (M + 1) + j; I.push(w, w + 1, w + M + 1, w + 1, w + M + 2, w + M + 1); } } }
  const g = malla({ position: P, color: C }); g.setIndex(I); g.computeVertexNormals(); g.rotateZ(PI / 2 - .25).translate(.35, .22, 0); return g;
}
// Muchas de una vez: l = [matriz, color]
export function siembra(g, geo, l, o) { const m = new T.InstancedMesh(geo, pintada({ side: T.DoubleSide, roughness: .7, ...o }), l.length), c = new T.Color(); l.forEach(([M, k], i) => { m.setMatrixAt(i, M); m.setColorAt(i, c.set(k)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; g.add(m); return m; }

/* ---------- palmera: la copa se mece en la gráfica, con el reloj de los fotogramas que ya se pintan ---------- */
function palma() { // una hoja de 3,4: nervio en arco y foliolos que cuelgan
  const P = [], C = [], c = new T.Color(), hondo = new T.Color('#2f6b2c'), claro = new T.Color('#9ac04a'), seco = new T.Color('#d6b45a'), L = 3.5, y = u => .75 * sin(u * PI * .62) - 1.55 * u ** 2.4, x = u => L * (u - .10 * u * u), tri = (...v) => v.forEach(([a, k]) => { P.push(...a); C.push(k.r, k.g, k.b); });
  for (let i = 0; i < 14; i++) { const a = i / 14, b = (i + 1) / 14, w = .055 * (1 - a) + .012, v = .055 * (1 - b) + .012; c.copy(claro).lerp(seco, .5); const k = c.clone(); tri([[x(a), y(a), -w], k], [[x(a), y(a), w], k], [[x(b), y(b), v], k], [[x(a), y(a), -w], k], [[x(b), y(b), v], k], [[x(b), y(b), -v], k]); }
  for (let i = 0; i < 30; i++) for (const s of [1, -1]) { const u = .10 + .89 * i / 29, l = (.30 + .95 * sin(PI * min(1, u * .92 + .10)) ** .8) * (.88 + .24 * azar(i, s + 3)), dx = l * (.42 + .35 * u), dz = s * l * .92, cae = -.30 * l - .16 * azar(i, s + 7), X = x(u), Y = y(u), w = .062; const k1 = c.copy(hondo).lerp(claro, .25 + .3 * azar(i, s)).clone(), k2 = c.copy(claro).lerp(seco, azar(i, s + 5) ** 3 * .8 + (u > .9 ? .25 : 0)).clone();
    const A = [X - w, Y, 0], B = [X + w, Y + .015, 0], D = [X + dx * .55 + w * .9, Y + cae * .25 + .05, dz * .58], E = [X + dx * .55 - w * .9, Y + cae * .25 + .02, dz * .58], F = [X + dx, Y + cae, dz]; tri([A, k1], [B, k1], [D, k2], [A, k1], [D, k2], [E, k2], [E, k2], [D, k2], [F, k2]); }
  const g = malla({ position: P, color: C }); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const v = new T.Vector3().fromBufferAttribute(n, i); if (v.y < 0) v.negate(); v.y += .6; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g;
}
// l = [x, z, alto, hacia dónde se inclina, cuánto, tamaño]
export function palmeras(g, l) {
  const T0 = [], H = [], N = 15;
  l.forEach(([x, z, h, a, e, k], q) => {
    const pt = u => new T.Vector3(x + cos(a) * e * u ** 1.7, SUELO - .1 + h * u, z + sin(a) * e * u ** 1.7), n = 17; for (let i = 0; i < n; i++) { const p = pt(i / n), o = pt((i + 1) / n), d = o.clone().sub(p), L = d.length(), r = k * (.27 - .13 * i / n + (i ? 0 : .10)), m = new T.Matrix4().compose(p.clone().add(o).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)); T0.push([cil(r * 1.13, r * .90, L * 1.04, 10), ['#b99b76', '#a98a66', '#c4a985'][i % 3], m, .3]); }
    const c = pt(1); for (let i = 0; i < 5; i++) T0.push([new T.IcosahedronGeometry(.19 * k, 1), ['#6b4a26', '#7f7a35', '#8a5a2c'][i % 3], en(c.x + cos(i * 1.3 + q) * .27 * k, c.y - .16 * k, c.z + sin(i * 1.3 + q) * .27 * k)]);
    for (let i = 0; i < N; i++) { const t = i / N * 2 * PI * 1.0 + q * 1.1 + (azar(i, q) - .5) * .25, alto = i % 3; H.push([new T.Matrix4().makeTranslation(c.x, c.y + .05 * k, c.z).multiply(en(0, 0, 0, 0, t, [.34, .02, -.30][alto] + (azar(i, q + 4) - .5) * .16, k * (.86 + .22 * azar(i, q + 2)))), azar(i, q + 9)]); }
  });
  const t = new T.Mesh(junta(T0), madera({}, 'x')); t.castShadow = t.receiveShadow = true; t.raycast = () => {}; g.add(t);
  const m = new T.InstancedMesh(palma(), pintada({ side: T.DoubleSide, roughness: .6 }, { clave: 'palma', vert: '{vec3 o=instanceMatrix[3].xyz;float f=position.x/3.5,h=o.x*1.7+o.z+float(gl_InstanceID)*2.1;transformed.y+=f*f*(.17*sin(reloj*1.1+h)+.07*sin(reloj*2.7+h*2.));transformed.z+=f*f*.16*sin(reloj*.8+h*1.4)+.03*sin(reloj*3.1+position.x*5.+h)*step(.1,abs(position.z));}' }), H.length), c = new T.Color();
  H.forEach(([M, k], i) => { m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(.86 + .26 * k, .88 + .2 * k, .8 + .2 * k)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; g.add(m);
}
// Sombrilla de gajos a rayas, con su faldón
export function sombrilla(g, x, z, { r = 1.9, h = 2.5, a, b = '#f6efe0', ry = 0, cae = [.32, 0, .12] }) {
  const P = [], C = [], n = 8, S = 6, F = 7, ca = new T.Color(a), cb = new T.Color(b), alto = .74, pt = (t, u) => { const k = 1 - .055 * (1 - abs(((t / (2 * PI) * n) % 1 + 1) % 1 * 2 - 1)) * 0 - .06 * sin(PI * (((t / (2 * PI) * n) % 1 + 1) % 1)) * u * u; return [cos(t) * r * u * k, alto * (1 - u ** 1.75) + .02, sin(t) * r * u * k]; }, tri = (k, ...v) => v.forEach(q => { P.push(...q); C.push(k.r, k.g, k.b); });
  for (let i = 0; i < n; i++) for (let j = 0; j < F * 1; j++) { const t0 = (i + j / F) / n * 2 * PI, t1 = (i + (j + 1) / F) / n * 2 * PI, k = i % 2 ? cb : ca; for (let s = 0; s < S; s++) { const u = s / S, w = (s + 1) / S, A = pt(t0, u), B = pt(t1, u), D = pt(t1, w), E = pt(t0, w); tri(k, A, B, D, A, D, E); }
    const A = pt(t0, 1), B = pt(t1, 1), cae = q => .20 + .07 * sin(PI * q); tri(k, A, B, [B[0] * 1.012, B[1] - cae((j + 1) / F), B[2] * 1.012], A, [B[0] * 1.012, B[1] - cae((j + 1) / F), B[2] * 1.012], [A[0] * 1.012, A[1] - cae(j / F), A[2] * 1.012]); }
  const M = en(x, SUELO + h, z, ...cae), tela = malla({ position: P, color: C }); tela.computeVertexNormals(); tela.applyMatrix4(en(0, 0, 0, 0, ry)); tela.applyMatrix4(M);
  const o = new T.Mesh(tela, pintada({ side: T.DoubleSide, roughness: .9 })); o.castShadow = o.receiveShadow = true; o.raycast = () => {}; g.add(o);
  const palo = new T.Mesh(junta([[cil(.045, .055, h + alto, 8), '#d8c29c', M.clone().multiply(en(0, -h / 2 + alto / 2, 0))], [new T.SphereGeometry(.09, 8, 6), '#d8c29c', M.clone().multiply(en(0, alto + .06, 0))]]), madera()); palo.castShadow = true; palo.raycast = () => {}; g.add(palo);
}
// Cuerda de dos cabos: el color gira con la hélice
export function cuerda(puntos, r = .055, claro = '#d9bd8c', hondo = '#8a6a40') {
  const c = new T.CatmullRomCurve3(puntos.map(v => new T.Vector3(...v))), L = c.getLength(), n = max(4, round(L * 20)), g = new T.TubeGeometry(c, n, r, 8), C = [], k = new T.Color(), a = new T.Color(claro), b = new T.Color(hondo);
  for (let i = 0; i < g.attributes.position.count; i++) { const u = .5 + .5 * cos((i % 9 / 4 + floor(i / 9) / n * L * 9) * 2 * PI); k.copy(b).lerp(a, u ** .7); C.push(k.r, k.g, k.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}
