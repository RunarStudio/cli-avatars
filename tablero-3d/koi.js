// El koi de la Cyberpunk: un holograma sobre un proyector de ocho lados. Nada solo con los fotogramas que el tablero ya dibuja. Lo coloca cyberpunk.js; picar.js llama a colea().
import * as T from 'three';
import { RELOJ, RUIDO, late, azar, cubo, cil, en, malla } from './forja.js';
import { lin, suma, CHARCO, POZA, chapa, arma } from './ciber.js';
const { min, max, abs, sin, cos, hypot, PI } = Math;
const L = 7.4, NODOS = 20, FIN = 1.24, ALTURA = 2.5;

/* ---------- la espina: los puntos por los que pasa el cuerpo, de la cabeza a la cola ---------- */
const NODO = { value: Array.from({ length: NODOS }, () => new T.Vector4()) };
// susto: 0 en calma; tras un golpe, un coletazo entero que acaba donde empezó
const SUSTO = { value: 0 }, DURA = .85; let golpe = -9e9;
export const colea = () => { golpe = performance.now(); };
function espina(t, giro) {
  const ds = L * FIN / (NODOS - 1); let x = 0, z = 0, mx = 0, mz = 0; const v = NODO.value, u = document.documentElement.classList.contains('quieto') ? 1 : min(1, (performance.now() - golpe) / 1e3 / DURA), b = SUSTO.value = sin(PI * u) * (u < 1), vuelta = u * u * (3 - 2 * u);
  for (let i = 0; i < NODOS; i++) { const s = i / (NODOS - 1) * FIN, a = giro + .12 * sin(t * .31) + 1.5 * sin(s * 3.5 - .35) - .2 + (.05 + .42 * s * s) * (1 + 1.1 * b) * sin(2 * PI * (s * .8 - t * .3 - vuelta)); v[i].set(x, .14 * sin(t * .9 - s * 2.4), z, a); mx += x; mz += z; x += cos(a) * ds; z += sin(a) * ds; }
  for (const n of v) { n.x -= mx / NODOS; n.z -= mz / NODOS; }
}
const ancho = s => { const t = [[0, 0], [.006, .13], [.03, .3], [.075, .45], [.13, .54], [.2, .63], [.32, .73], [.45, .71], [.58, .59], [.7, .42], [.8, .27], [.9, .165], [.96, .14]]; let i = 0; while (i < t.length - 2 && s > t[i + 1][0]) i++; const [a, p] = t[i], [b, q] = t[i + 1], k = min(1, (s - a) / (b - a)); return p + (q - p) * (i ? k * k * (3 - 2 * k) * .5 + k * .5 : k ** .5); };
const ESCALA = L / 7;

// Cada punto: lado, alto y s (a lo largo); qué es (0 cuerpo, 1 aleta, 2 ojo, 3 bigote) y sus dos coordenadas propias
function pez() {
  const P = [], D = [], N = [], I = []; let n = 0;
  const reja = (U, V, f, que) => { for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const u = i / U, v = j / V, [x, y, s, nx = 0, ny = 1, nz = 0] = f(u, v); P.push(x, y, s); N.push(nx, ny, nz); D.push(que, u, v); } for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = n + j * (U + 1) + i, b = a + U + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } n += (U + 1) * (V + 1); };
  reja(96, 30, (u, v) => { const s = u ** 1.25 * .955, a = v * 2 * PI, w = ancho(s) * ESCALA, h = w * (s < .12 ? .78 + s * 1.6 : .97) * (sin(a) < 0 ? .8 : 1), m = (ancho(min(.955, s + .01)) - ancho(max(0, s - .01))) / .02 / L * ESCALA, k = hypot(1, m); return [cos(a) * w, sin(a) * h, s, cos(a) / k, sin(a) / k, -m / k]; }, 0);
  // La cola: dos lóbulos largos, abiertos hacia los lados para que se lea desde arriba
  reja(22, 26, (u, v) => { const k = v * 2 - 1, a = abs(k), lobulo = .55 + .75 * a ** .8 - .22 * a ** 6, w = .13 + (1.42 * u ** .8) * (.4 + .6 * a), y = .1 * u + .5 * u * (k > 0 ? a : -a * .25); return [k * w, y, .93 + u * .235 * lobulo]; }, 1);
  for (const l of [-1, 1]) {
    const abanico = (s0, x0, y0, largo, a0, a1, U = 14, V = 14) => reja(U, V, (u, v) => { const a = a0 + (a1 - a0) * v, r = largo * (.62 + .38 * sin(PI * min(1, .25 + v * .9))) * u; return [l * (x0 + sin(a) * r), y0 - .16 * u * u + .1 * sin(v * PI) * u, s0 + cos(a) * r / L]; }, 1);
    abanico(.185, .5, -.12, 1.85, .22, 1.62); abanico(.5, .46, -.3, .95, .15, 1.15, 10, 10);
  }
  reja(30, 9, (u, v) => [.05 * v, ancho(.3 + u * .32) * .92 * ESCALA + v * .55 * sin(PI * min(1, .16 + u * .95)) ** .7, .3 + u * .32 + v * .055], 1); // la aleta del lomo
  for (const l of [-1, 1]) {
    reja(12, 9, (u, v) => { const a = u * 2 * PI, b = v * PI, r = .1; return [l * .35 * ESCALA + sin(b) * cos(a) * r, .24 + cos(b) * r, .068 + sin(b) * sin(a) * r / L, sin(b) * cos(a), cos(b), sin(b) * sin(a)]; }, 2);
    for (const [s0, x, k] of [[.012, .17, .62], [.03, .27, .42]]) reja(14, 1, (u, v) => [l * (x + k * sin(u * 1.9)) + (v - .5) * .045 * (1 - u * .8), -.06 - .12 * u, s0 - .055 * sin(u * 2.4) * k * 1.6], 3);
  }
  const g = malla({ esp: P, normal: N, dato: D }); g.setAttribute('position', g.attributes.esp); g.setIndex(I); return g;
}
const VS = `attribute vec3 esp,dato;uniform vec4 nodo[${NODOS}];uniform vec3 sitio;uniform float reloj,espejo,suelo,talla,susto;varying vec3 vD,vN,vW;varying float vS;varying vec2 vE;
void main(){float s=esp.z,f=clamp(s/${FIN},0.,.9999)*${(NODOS - 1).toFixed(1)};int i=int(f);float k=fract(f);vec4 a=nodo[i],b=nodo[i+1];vec3 c=mix(a.xyz,b.xyz,k);vec2 d=normalize(mix(vec2(cos(a.w),sin(a.w)),vec2(cos(b.w),sin(b.w)),k));
  vec2 q=esp.xy;float al=min(s,0.)*${L.toFixed(1)};
  if(dato.x==1.){float u=s>.9?dato.y:length(q)*.45;q.y+=.16*u*sin(reloj*2.1-u*3.4+dato.z*4.+sign(q.x)*.6);q.x*=1.+.05*sin(reloj*1.4+dato.z*3.);if(s<.9)q.y+=abs(q.x)*.13*sin(reloj*1.25);}
  vec3 p=(c+vec3(-d.y*q.x+d.x*al,q.y,d.x*q.x+d.y*al))*talla+sitio;vN=vec3(-d.y*normal.x+d.x*normal.z,normal.y,d.x*normal.x+d.y*normal.z);
  float corte=step(.987,sin(reloj*.83))*step(.55,fract(p.y*1.7+reloj)),raja=floor(p.z*2.6/talla)+floor(reloj*16.)*7.;p.x+=(corte*.22+susto*(fract(sin(raja*12.9898)*43758.5453)-.5)*1.1)*talla;
  p.y=mix(p.y,2.*suelo-p.y,espejo);vN.y*=1.-2.*espejo;vW=p;vD=dato;vS=s;vE=esp.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FS = espejo => `${espejo ? CHARCO : RUIDO + 'uniform float reloj;'}uniform float suelo,susto;uniform vec3 cian,magenta;varying vec3 vD,vN,vW;varying float vS;varying vec2 vE;
void main(){float peso=1.;${espejo ? 'vec3 r=vW-cameraPosition;vec2 e=(cameraPosition+r*((suelo-cameraPosition.y)/r.y)).xz;vec2 g=gotas(e);peso=charco(e)*smoothstep(.22,.5,vS)*(.62+.7*(g.x+g.y))*(.75+.25*sin(e.y*22.+reloj*2.));if(peso<.02)discard;' : ''}
  vec3 V=normalize(cameraPosition-vW),n=normalize(vN);float nv=abs(dot(n,V)),raya=.8+.2*sin(${espejo ? '0.' : 'vW.y*62.-reloj*5.'}),a=.5;vec3 c;
  if(vD.x<.5){float lado=vE.x,fi=vD.z*6.2832;
    float m=nn(vec2(vS*6.4+2.2,lado*1.15+5.))*.72+nn(vec2(vS*15.+1.,lado*2.8))*.28,lomo=smoothstep(-.25,.3,sin(fi));
    float mancha=smoothstep(.5,.535,m)*lomo*smoothstep(.17,.2,vS),frente=smoothstep(.25,.215,length(vec2((vS-.098)*${L.toFixed(1)},lado*1.05)))*lomo;mancha=max(mancha,frente);
    vec2 q=vec2(vS*34.,fi*4.4);q.y+=.5*mod(floor(q.x),2.);vec2 f=fract(q)-vec2(0.,.5);float es=abs(length(f*vec2(.95,1.))-.62),esc=smoothstep(.17,.03,es)*smoothstep(.17,.24,vS)*smoothstep(.93,.84,vS);
    float agalla=smoothstep(.028,.008,abs(vS-.165-.035*cos(lado*2.6)))*smoothstep(-.35,.1,sin(fi)),eje=smoothstep(.05,.01,abs(lado))*step(0.,sin(fi))*smoothstep(.2,.3,vS),borde=smoothstep(.02,.0,abs(m-.517))*lomo*smoothstep(.17,.2,vS);
    vec3 k=mix(cian,magenta,mancha);float fr=pow(1.-nv,1.7);
    c=k*(.30+.52*esc+1.25*fr+.5*agalla)+mix(vec3(.55,1.,1.),vec3(1.,.7,.92),mancha)*(.5*eje+.38*fr*fr+.32*esc*nv+.3*borde);a=.82;
  }else if(vD.x<1.5){float radio=abs(fract(vD.z*${espejo ? '9.' : '13.'})-.5),u=vD.y,l=smoothstep(.24,.02,radio)*.8;if(vS>.27&&vS<.7&&abs(vE.x)<.12)u=vD.z,l=smoothstep(.2,.02,abs(fract(vD.y*15.)-.5))*.8;
    float filo=smoothstep(.86,1.,u);vec3 k=mix(cian,magenta,smoothstep(.25,.95,u+.25*(nn(vec2(vD.z*5.,u*3.))-.5)));c=k*(.16+.55*l*(1.-.35*u)+1.1*filo)+vec3(.6,.9,1.)*.12*l;a=.3;
  }else if(vD.x<2.5){c=mix(vec3(1.),vec3(.01,.05,.07),smoothstep(.70,.78,nv));c+=vec3(.9,1.,1.)*smoothstep(.985,.995,nv);a=1.;}
  else{c=mix(cian,vec3(.8,1.,1.),.4)*(1.-.5*vD.y);a=.3;}
  float falla=susto*step(.5,hh(floor(vec2(vW.z*3.1,reloj*16.))));c=mix(c,c.brg*1.5,falla);
  c*=raya*(.93+.07*sin(reloj*23.)*sin(reloj*7.));gl_FragColor=vec4(c*peso${espejo ? '*.8' : ''},a*peso${espejo ? '*.35' : ''});
  #include <colorspace_fragment>
}`;

/* ---------- el proyector ---------- */
const OCT = PI / 8, oct = (a, b, h) => cil(a, b, h, 8).rotateY(OCT);
function peana() {
  const l = [[oct(2.62, 2.8, .2), '#1b2226', en(0, .1, 0)], [oct(2.3, 2.46, .2), '#242d32', en(0, .3, 0)], [oct(1.62, 1.86, .26), '#1a2125', en(0, .5, 0)], [oct(1.42, 1.42, .05), '#0b1012', en(0, .64, 0)], [oct(1.2, 1.2, .06), '#7ff4ff', en(0, .65, 0), '#19d3e5', .22], [oct(.86, .86, .08), '#0d1417', en(0, .66, 0)], [oct(.62, .62, .09), '#4fdbe6', en(0, .665, 0), '#7ff4ff', .5]];
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, q = (r, y, da = 0) => [cos(a + da) * r, y, sin(a + da) * r], gira = -a + PI / 2;
    l.push([cubo(1.62, .045, .05), '#8ff9ff', en(...q(2.55, .205), 0, gira), '#21e6f0', 1.2]); // el filo encendido de cada lado
    l.push([cubo(.62, .07, .34), i % 2 ? '#d9ee35' : '#11171a', en(...q(2.36, .41), 0, gira)], [cubo(.2, .075, .345), i % 2 ? '#11171a' : '#2c373d', en(...q(2.36, .41), 0, gira)]);
    l.push([cubo(.3, .42, .3), '#2c363b', en(...q(2.42, .4, OCT), 0, gira - OCT)], [cil(.1, .13, .16, 8), '#3b484e', en(...q(2.42, .68, OCT))], [cil(.065, .065, .05, 8), '#ffffff', en(...q(2.42, .77, OCT)), i % 2 ? '#ff4fd0' : '#4ff4ff', 1.6]);
    l.push([cubo(.16, .05, .5), '#36434a', en(...q(1.7, .6), 0, gira)]);
  }
  return arma(l);
}
const HAZ = `varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// k: el tamaño. Devuelve el pez, que es lo que recibe el clic
export function koi(g, x, z, suelo, k = 1) {
  const cian = { value: lin('#1fe9f5') }, magenta = { value: lin('#ff2fb0') }, sitio = { value: new T.Vector3(x, ALTURA * k, z - .1 * k) };
  const pon = (geo, m, y = 0, orden = 4) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(k); o.renderOrder = orden; o.raycast = () => {}; o.frustumCulled = false; g.add(o); return o; };
  POZA.value.set(x + .1 * k, z + 1.1 * k, 5.6 * k, 0);
  const base = pon(peana(), chapa({ luz: 1 }), suelo, 0); base.castShadow = base.receiveShadow = true;
  // El pez y su reflejo: el mismo cuerpo del revés, pintado solo donde hay charco
  const geo = pez(), piel = espejo => new T.ShaderMaterial({ uniforms: { nodo: NODO, sitio, talla: { value: k }, susto: SUSTO, reloj: RELOJ, espejo: { value: espejo }, suelo: { value: suelo }, cian, magenta, poza: POZA }, vertexShader: VS, fragmentShader: FS(espejo), side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, transparent: !espejo, depthWrite: !espejo, depthTest: !espejo });
  const pose = t => espina(t, .55); pose(20);
  const reflejo = pon(geo, piel(1), 0, -2), cuerpo = pon(geo, piel(0), 0, 6); cuerpo.onBeforeRender = () => pose(late());
  // Un clic vale si pasa cerca de la espina, esté como esté
  const V = new T.Vector3(); cuerpo.raycast = (r, l) => NODO.value.forEach((n, i) => { const c = V.set(n.x, n.y, n.z).multiplyScalar(k).add(sitio.value), d = (ancho(min(.95, i / (NODOS - 1) * FIN)) * ESCALA + .22) * k; if (r.ray.distanceSqToPoint(c) < d * d) l.push({ distance: c.distanceTo(r.ray.origin), point: c.clone(), object: cuerpo }); });
  // El haz: ocho lados, más fuerte abajo, con planos que suben
  pon(new T.CylinderGeometry(3.1, 1.15, 2.3, 8, 1, true).rotateY(OCT), new T.ShaderMaterial({ ...suma, side: T.DoubleSide, uniforms: { reloj: RELOJ, cian }, vertexShader: HAZ, fragmentShader: `varying vec2 u;varying vec3 w;uniform float reloj;uniform vec3 cian;void main(){float k=pow(1.-u.y,1.8),b=smoothstep(.43,.5,abs(fract(u.x*8.)-.5)),f=smoothstep(.9,1.,fract(u.y*3.-reloj*.22));gl_FragColor=vec4(cian*(k*.075+k*b*.42+f*.1*(1.-u.y)),1.);
  #include <colorspace_fragment>
  }` }), suelo + 1.81 * k, 5);
  // Los aros: arcos y marcas alrededor del pez
  const disco = pon(new T.PlaneGeometry(9.4, 9.4).rotateX(-PI / 2), new T.ShaderMaterial({ ...suma, side: T.DoubleSide, uniforms: { reloj: RELOJ, cian, magenta }, vertexShader: HAZ, fragmentShader: `varying vec2 u;uniform float reloj;uniform vec3 cian,magenta;
  float arco(float a,float r,float R,float g,float n,float lleno,float v){float x=fract(a/6.2832*n+reloj*v);return smoothstep(g,g*.35,abs(r-R))*step(x,lleno);}
  void main(){vec2 p=(u-.5)*9.4;float r=length(p),a=atan(p.y,p.x);vec3 c=cian*(.7*arco(a,r,3.72,.028,3.,.8,.02)+.42*arco(a,r,3.9,.075,72.,.32,-.004)*step(fract(a/6.2832*4.+reloj*.03),.55)+.35*arco(a,r,3.44,.016,1.,.62,-.03));c+=magenta*(.95*arco(a,r,3.72,.05,3.,.12,.02)+.6*arco(a,r,4.06,.03,5.,.2,.015));gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` }), (ALTURA - .35) * k, 5); disco.rotation.set(.06, 0, -.05);
  // El resplandor bajo el cuerpo y las motas que suben
  pon(new T.PlaneGeometry(11, 11).rotateX(-PI / 2), new T.ShaderMaterial({ ...suma, uniforms: { nodo: NODO, cian, magenta }, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec4 nodo[${NODOS}];uniform vec3 cian,magenta;void main(){float a=0.,b=0.;for(int i=0;i<${NODOS};i+=2){vec2 d=u-nodo[i].xz;float k=exp(-dot(d,d)*.85);if(i%4==0)a+=k;else b+=k;}float m=smoothstep(5.4,3.,length(u));gl_FragColor=vec4((cian*a*.10+magenta*b*.09)*m,1.);
  #include <colorspace_fragment>
  }` }), (ALTURA - .7) * k, 4);
  const n = 90, P = [], F = []; for (let i = 0; i < n; i++) { const a = azar(i, 1) * 6.3, r = 2.9 * azar(i, 2) ** .6; P.push(cos(a) * r, 0, sin(a) * r); F.push(azar(i, 3), azar(i, 4)); }
  const motas = new T.Points(malla({ position: P, f: F }, { f: 2 }), new T.ShaderMaterial({ ...suma, uniforms: { reloj: RELOJ, cian, magenta, talla: { value: k } }, vertexShader: 'attribute vec2 f;uniform float reloj,talla;varying float v,k;void main(){float q=fract(f.x+reloj*(.05+.05*f.y));vec3 p=position*(.4+.75*q);p.y=q*3.9;v=sin(3.1416*q);k=f.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(1.2+2.4*f.y)*talla*projectionMatrix[1][1]*11./gl_Position.w;}', fragmentShader: 'uniform vec3 cian,magenta;varying float v,k;void main(){gl_FragColor=vec4((k>.72?magenta:cian)*v*.85,1.);\n#include <colorspace_fragment>\n}' })); motas.position.set(x, .7 * k, z); motas.scale.setScalar(k); motas.raycast = () => {}; motas.frustumCulled = false; motas.renderOrder = 7; g.add(motas);
  return cuerpo;
}
