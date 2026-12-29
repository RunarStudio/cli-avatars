// Picar el suelo: un clic en un hueco del tablero da un golpe de pico, salta lo que hay ahí y el hoyo se cierra solo. index.html llama a golpea(), tick() y limpia().
import * as T from 'three';
import { SKIN, NEON, TIERRA, VERDE, RUIDO } from './skins.js';
import { golpes, alumbra, piedra, moneda } from './forja.js';
import { moja } from './ciber.js';
import { muerde } from './mimic.js';
import { colea } from './koi.js';
import { desgrana } from './castillo.js';

const { min, max, abs, sin, cos, exp, hypot, PI, random } = Math;
const G = 17, CAE = .07, C = .2; // gravedad; lo que tarda en caer el pico; lado de un píxel del suelo en Synthwave
const entre = (a, b) => a + (b - a) * random(), uno = l => l[random() * l.length | 0], lim = (x, a = 0, b = 1) => min(b, max(a, x));
const ARRIBA = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), K = new T.Color(), TUMBADA = new T.Quaternion();
const plana = g => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); f.computeVertexNormals(); return f; };
const pinta = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) K.set(f(p.getX(i), p.getY(i), p.getZ(i), i)).toArray(c, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const junta = l => { const g = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new T.Float32BufferAttribute(l.flatMap(x => [...x.attributes[k].array]), 3)); return g; };

/* ---------- formas ---------- */
const terron = () => { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = .78 + .4 * abs(sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7)); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * .8, p.getZ(i) * n); } return plana(g); };
const hoja = (x = 0, y = 0, z = 0, a = 0, e = .45) => { const w = .09, c = cos(a), s = sin(a), v = (u, h, k) => [x + u * w * -s + k * c, y + h, z + u * w * c + k * s], A = v(-1, 0, 0), B = v(1, 0, 0), D = v(-.8, .55, e * .35), E = v(.8, .55, e * .35), F = v(0, 1, e); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([A, B, E, A, E, D, D, E, F].flat(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3)); return g; };
// Un trozo de césped con su tierra debajo
const tepe = () => { const g = new T.BoxGeometry(2, 1.1, 1.7, 3, 2, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], n = sin(x * 7.1 + z * 11.3 + y * 5) * .16, k = y < 0 ? .62 : 1; p.setXYZ(i, x * k + n, y + n * .6, z * k - n); }
  const l = [pinta(plana(g), (x, y) => y > .3 ? '#74ad3c' : y > .05 ? '#4c7a26' : '#5b3a20')]; for (let i = 0; i < 9; i++) { const h = hoja(0, 0, 0, i * 2.4, .5); h.scale(1.5, .75 + .5 * abs(sin(i * 5)), 1.5); h.translate(sin(i * 2.4) * .7, .45, cos(i * 3.7) * .55); l.push(pinta(h, (x, y) => y > .9 ? '#b9da66' : '#5c9a32')); } return junta(l); };
const pixel = () => pinta(plana(new T.BoxGeometry(1, 1, 1)), (x, y, z, i) => ['#b0b0b0', '#808080', '#ffffff', '#505050', '#d4d4d4', '#707070'][i / 6 | 0]);
// El pico: la punta que clava está en el origen y el mango sale hacia +x
const GIRA = [1.32, .5];
function pico(acero, filo, madera, cuero) {
  const s = new T.Shape(); s.moveTo(.05, 0); s.quadraticCurveTo(-.27, .2, -.27, .5); s.quadraticCurveTo(-.27, .8, .05, 1.02); s.quadraticCurveTo(-.08, .74, -.08, .5); s.quadraticCurveTo(-.08, .28, .05, 0);
  const h = new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .015, bevelThickness: .015, bevelSegments: 1, curveSegments: 9 }), p = h.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (p.getZ(i) - .05) * (.3 + .9 * sin(PI * lim(p.getY(i), .02, .98))));
  const m = new T.CylinderGeometry(.042, .058, 1.5, 7, 4).rotateZ(PI / 2).translate(.52, .5, 0), q = m.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - .05 * sin((q.getX(i) + .2) * 2.2)); // el mango, algo curvo
  return junta([pinta(plana(h), (x, y) => abs(y - .5) > .36 ? filo : acero), pinta(plana(m), x => x > 1.02 ? cuero : madera), pinta(plana(new T.BoxGeometry(.17, .2, .17).translate(-.17, .49, 0)), () => cuero)]);
}

/* ---------- montones: muchas piezas iguales en una sola llamada de dibujo ---------- */
class Monton {
  constructor(grupo, geo, mat, n, sombra) { this.n = n; this.l = []; const m = this.m = new T.InstancedMesh(geo, mat, n); m.setColorAt(0, K.set('#fff')); m.frustumCulled = false; m.castShadow = m.receiveShadow = !!sombra; m.renderOrder = 2; m.count = 0; grupo.add(m); }
  echa(o) { if (this.l.length >= this.n) this.l.shift(); this.l.push(o); return o; }
  pinta(rejilla) {
    const { m, l } = this; m.count = l.length; m.visible = l.length > 0; if (!l.length) return;
    l.forEach((o, i) => { V.copy(o.p); if (rejilla && !o.casa) V.set(...V.toArray().map(x => Math.round(x / rejilla) * rejilla)); m.setMatrixAt(i, M.compose(V, o.q, V2.copy(o.s).multiplyScalar(o.k))); m.setColorAt(i, o.c); }); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
}
const V2 = new T.Vector3();
// Polvo o brillo: puntos blandos que miran a la cámara
class Nube {
  constructor(grupo, n, luz) {
    this.n = n; this.l = []; const g = this.g = new T.BufferGeometry(); for (const [k, d] of [['position', 3], ['tinte', 3], ['dato', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * d), d));
    const m = this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: luz ? T.AdditiveBlending : T.NormalBlending, uniforms: { alto: { value: 1 } }, vertexShader: 'attribute vec3 tinte;attribute vec2 dato;uniform float alto;varying vec4 c;void main(){c=vec4(tinte,dato.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=dato.x*alto*projectionMatrix[1][1]/gl_Position.w;}',
      fragmentShader: `varying vec4 c;${RUIDO}void main(){vec2 u=gl_PointCoord-.5;float r=length(u)*2.,a=${luz ? 'pow(max(0.,1.-r),2.2)' : 'smoothstep(1.,.15,r+.55*nn(gl_PointCoord*5.+c.a*4.)-.2)'};gl_FragColor=vec4(c.rgb,a*c.a);\n#include <colorspace_fragment>\n}` }));
    m.frustumCulled = false; m.renderOrder = 3; g.setDrawRange(0, 0); m.onBeforeRender = R => { m.material.uniforms.alto.value = R.getDrawingBufferSize(TAM).y / 2; }; grupo.add(m);
  }
  echa(o) { if (this.l.length >= this.n) this.l.shift(); this.l.push(o); }
  pinta() { const { position: p, tinte: t, dato: d } = this.g.attributes, n = min(this.n, this.l.length); this.m.visible = n > 0; this.g.setDrawRange(0, n); if (!n) return; for (let i = 0; i < n; i++) { const o = this.l[i]; p.setXYZ(i, o.p.x, o.p.y, o.p.z); t.setXYZ(i, o.c.r, o.c.g, o.c.b); d.setXY(i, o.g, o.a); } p.needsUpdate = t.needsUpdate = d.needsUpdate = true; }
}
const TAM = new T.Vector2();

/* ---------- hoyos: un plano por golpe; el sombreador recorre su fondo, y por eso se ve hondo desde cualquier lado ---------- */
// dato: radio, hondura, semilla y cuánto está abierto
const VS = 'attribute vec4 dato;attribute vec2 giro;varying vec4 vD;varying vec2 vS;varying vec3 vP,vO;', DENTRO = 'vD=dato;vS=giro;vP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vO=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;';
const FS = 'varying vec4 vD;varying vec2 vS;varying vec3 vP,vO;' + RUIDO, TECHO = .15;
// orilla: cuánto monte levanta alrededor; dentro: lo que brilla en el fondo
function hoyoTierra(orilla = 1, dentro = '') {
  const m = new T.MeshStandardMaterial({ roughness: 1 }); m.customProgramCacheKey = () => 'hoyo' + orilla + dentro; m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <project_vertex>', '#include <project_vertex>\n' + DENTRO);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform mat4 projectionMatrix;${FS}
      float lejos(vec2 p){float l=length(p);return l/(vD.x*(.84+.34*nn(p/max(l,1e-4)*1.8+vD.z)));}
      float monte(vec2 p){float k=lejos(p),l=length(p),lado=dot(p/max(l,1e-4),vec2(-vS.x,vS.y));
        return vD.w*(-vD.y*(1.-pow(min(k,1.),2.4))+(.05+.24*vD.y)*${orilla.toFixed(2)}*exp(-pow((k-1.2)/.25,2.))*(.75+.6*lado)*(.45+1.1*nn(p*8.+vD.z)))+.022*(nn(p*30.+vD.z)-.5)*smoothstep(1.75,1.3,k);}`)
      .replace('#include <map_fragment>', `
      vec3 d=normalize(vP-cameraPosition),q=vec3(vP.x-vO.x,${TECHO},vP.z-vO.z);float paso=.022/-d.y;
      for(int i=0;i<28;i++){if(q.y<monte(q.xz))break;q+=d*paso;}
      for(int i=0;i<4;i++){paso*=.5;q+=d*(q.y<monte(q.xz)?-paso:paso);}
      float k=lejos(q.xz),h=monte(q.xz);if(k>1.&&h<.012+.02*nn(q.xz*40.)||k>1.8||vD.w<.02+.3*nn(q.xz*22.))discard;
      float sombra=0.;for(int i=1;i<7;i++){vec3 z=q+vec3(-.394,.86,.322)*(float(i)*.045);sombra=max(sombra,smoothstep(0.,.03,monte(z.xz)-z.y));}
      diffuseColor.rgb*=(.72+.55*nn(q.xz*13.+vD.z))*mix(1.,.3,smoothstep(0.,.22,-q.y))*mix(1.,.42,sombra);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + dentro)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      normal=normalize((viewMatrix*vec4(normalize(vec3(monte(q.xz-vec2(.02,0.))-monte(q.xz+vec2(.02,0.)),.04,monte(q.xz-vec2(0.,.02))-monte(q.xz+vec2(0.,.02)))),0.)).xyz);`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if(q.y<.03)q=vec3(vP.x-vO.x,${TECHO},vP.z-vO.z)+d*(${TECHO}-.03)/-d.y;vec4 fin=projectionMatrix*viewMatrix*vec4(vO+q-vec3(0.,${TECHO},0.),1.);gl_FragDepth=.5+.5*fin.z/fin.w;`); };
  return m;
}
const hoyoPixel = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: VS + 'varying vec3 c;void main(){c=instanceColor;' + DENTRO + 'gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: `${FS}varying vec3 c;
  bool falta(vec2 g){return length((g+.5)*${C})/vD.x+.55*hh(g+vD.z)-.2<vD.w;}
  void main(){vec3 d=normalize(vP-cameraPosition),q=vec3(vP.x-vO.x,0.,vP.z-vO.z);vec2 g=floor(q.xz/${C}),f=fract(q.xz/${C});
    if(!falta(g)){float e=9.;if(falta(g+vec2(1,0)))e=min(e,1.-f.x);if(falta(g-vec2(1,0)))e=min(e,f.x);if(falta(g+vec2(0,1)))e=min(e,1.-f.y);if(falta(g-vec2(0,1)))e=min(e,f.y);
      if(e>1.)discard;float a=smoothstep(.2,.1,e);gl_FragColor=vec4(mix(c,vec3(1.),.65*a),max(a,.5*exp(-e*5.)));}
    else{float paso=vD.y/26./-d.y;bool pared=false;for(int i=0;i<26;i++){q+=d*paso;if(!falta(floor(q.xz/${C}))){pared=true;break;}}
      float h=clamp(-q.y/vD.y,0.,1.);vec2 u=abs(fract(q.xz/${C})-.5);
      vec3 k=pared?c*(1.1*pow(1.-h,1.6)+.05)+vec3(1.)*.55*smoothstep(.12,0.,h)+c*.5*step(.78,fract(-q.y/.075))*(1.-h):vec3(.012,.002,.035)+c*.35*smoothstep(.4,.48,max(u.x,u.y));
      gl_FragColor=vec4(k,1.);}
    #include <colorspace_fragment>
  }` });
// La onda de Synthwave: un anillo de píxeles que se enciende al pasar
const onda = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: VS + 'varying vec3 c;void main(){c=instanceColor;' + DENTRO + 'gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: `${FS}varying vec3 c;
  void main(){vec2 p=(vP-vO).xz,g=floor(p/${C}),f=abs(fract(p/${C})-.5);float t=vS.y,l=length((g+.5)*${C}),o=(l-t*7.5)/.2,a=exp(-o*o)*exp(-t*4.)*(.35+.65*hh(g+vD.z))*step(max(f.x,f.y),.4)+.9*exp(-l*l*3.6)*exp(-t*15.);
  gl_FragColor=vec4(mix(c,vec3(1.),.35*exp(-t*9.))*a,1.);
  #include <colorspace_fragment>
  }` });

class Hoyos {
  constructor(grupo, mat, lado, orden) { const g = new T.PlaneGeometry(1, 1).rotateX(-PI / 2), n = golpes.value.length; this.lado = lado; for (const [k, d] of [['dato', 4], ['giro', 2]]) g.setAttribute(k, this[k] = new T.InstancedBufferAttribute(new Float32Array(n * d), d)); const m = this.m = new T.InstancedMesh(g, mat, n); m.setColorAt(0, K.set('#fff')); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = orden; m.count = 0; grupo.add(m); }
  pinta(l, y, giro) { const { m } = this; m.count = l.length; m.visible = l.length > 0; if (!l.length) return; l.forEach((h, i) => { m.setMatrixAt(i, M.compose(V.set(h.p.x, h.p.y + y, h.p.z), Q.identity(), V2.setScalar(this.lado(h)))); m.setColorAt(i, h.c); this.dato.setXYZW(i, h.r, h.hondo, h.semilla, h.abre); this.giro.setXY(i, ...giro(h)); }); for (const a of [m.instanceMatrix, m.instanceColor, this.dato, this.giro]) a.needsUpdate = true; }
}

/* ---------- lo de cada skin ---------- */
const EQUIPO = {
  pradera(g) {
    const luz = { side: T.DoubleSide, vertexColors: true };
    return { queda: 4.6, terron: new Monton(g, terron(), new T.MeshStandardMaterial({ roughness: 1 }), 260, 1), hoja: new Monton(g, pinta(hoja(), (x, y) => y > .8 ? '#ffffff' : y > .3 ? '#cfd8c4' : '#93a184'), new T.MeshBasicMaterial(luz), 180), tepe: new Monton(g, tepe(), new T.MeshStandardMaterial({ roughness: 1, ...luz }), 24, 1), nube: new Nube(g, 80), hoyo: new Hoyos(g, hoyoTierra(), h => h.r * 4, 1), pico: pico('#5d6266', '#d5d9da', '#94602f', '#3d291a'), mat: new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 }) };
  },
  mazmorra(g) {
    const oro = alumbra(new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, emissive: '#7a4a08', emissiveIntensity: .5 }), { grano: 0 });
    return { queda: 4.2, brasa: ['#ffd27a', '#ff9a3c'], terron: new Monton(g, terron(), piedra('#ffffff'), 200, 1), hoja: new Monton(g, pinta(hoja(), () => '#ffffff'), new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }), 160), astilla: new Monton(g, plana(new T.ConeGeometry(.22, 2.6, 4)), piedra('#ffffff'), 90, 1), moneda: new Monton(g, moneda().scale(10, 10, 10), oro, 60, 1), chispa: new Monton(g, terron(), new T.MeshBasicMaterial(), 80), nube: new Nube(g, 90), hoyo: new Hoyos(g, hoyoTierra(), h => h.r * 4, 1), pico: pico('#565a60', '#c9cdd2', '#5f3d22', '#2a1c12'), mat: new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15 }) };
  },
  cyberpunk(g) {
    const m = o => moja(new T.MeshStandardMaterial({ roughness: .45, metalness: .3, ...o }), { grano: 0 }), viruta = new T.CylinderGeometry(.55, .55, .14, 3).scale(1, 1, 2);
    return { queda: 4.2, brasa: ['#ffffff', '#bff6ff', '#7fe9ff'], terron: new Monton(g, terron(), m({ roughness: .8 }), 200, 1), hoja: new Monton(g, pinta(plana(new T.CircleGeometry(.5, 5)), () => '#ffffff'), m({ side: T.DoubleSide, vertexColors: true }), 120), astilla: new Monton(g, plana(viruta), m(), 110, 1), chispa: new Monton(g, terron().scale(1, 1, 3.6), new T.MeshBasicMaterial(), 150), nube: new Nube(g, 90),
      // Bajo el suelo hay cables encendidos
      hoyo: new Hoyos(g, hoyoTierra(.3, '{float c=dot(q.xz,vec2(.5,.87))*12.+sin(dot(q.xz,vec2(.87,-.5))*7.+vD.z)*.5,i=hh(vec2(floor(c),vD.z));totalEmissiveRadiance+=mix(vec3(.05,.75,.7),vec3(1.,.12,.45),step(.8,i))*smoothstep(.3,.12,abs(fract(c)-.5))*(.05+.75*step(.35,i))*smoothstep(-.08,-.2,q.y)*vD.w;}'), h => h.r * 4, 1), pico: pico('#46555d', '#e9ff3b', '#1f282d', '#19d3c5'), mat: m({ vertexColors: true }) };
  },
  playa(g) {
    const m = o => new T.MeshStandardMaterial({ roughness: 1, ...o });
    return { queda: 4.6, vuelve: 1, brasa: ['#fff6dc'], terron: new Monton(g, terron(), m(), 320, 1), hoja: new Monton(g, plana(new T.BoxGeometry(.09, .09, 1.5)), m(), 120), astilla: new Monton(g, plana(new T.BoxGeometry(.5, .2, 2.4)), m(), 90, 1), chispa: new Monton(g, terron(), new T.MeshBasicMaterial(), 40), nube: new Nube(g, 110), hoyo: new Hoyos(g, hoyoTierra(1.45), h => h.r * 4, 1), pico: pico('#5f7078', '#eef2f0', '#c69a62', '#c9382f'), mat: m({ vertexColors: true, roughness: .55, metalness: .1 }) };
  },
  synthwave(g) {
    return { queda: 1.7, pixel: new Monton(g, pixel(), new T.MeshBasicMaterial({ vertexColors: true }), 260, 1), nube: new Nube(g, 260, 1), hoyo: new Hoyos(g, hoyoPixel(), h => h.r * 3.4, 1), onda: new Hoyos(g, onda(), () => 6, 2), pico: pico('#ff4fb8', '#ffffff', '#6a3dff', '#ffd0f4'), mat: new T.MeshBasicMaterial({ vertexColors: true }) };
  },
};

// La Mazmorra: el fondo del hoyo, los trozos, el polvo y cuánto salta de cada cosa, según dónde se pica
const LOSA = {
  campo: { hoyo: '#82755f', c: ['#5f574b', '#463f36', '#7d7364'], polvo: '#8d8373', terron: 1, chispa: 10 },
  mine: { hoyo: '#7f293f', c: ['#86182b', '#661525', '#a8323f'], polvo: '#7a4a48', terron: .25, hoja: [26, ['#86182b', '#a8323f', '#5a1020', '#e6c272']] },
  claude: { hoyo: '#5a6c7e', c: ['#40505c', '#2b333a', '#6d8391'], polvo: '#c3d2da', terron: 1, chispa: 3, tiza: 10 },
  wait: { hoyo: '#a06e3e', c: ['#7f562f', '#5c3b1f', '#b98a55'], polvo: '#a98358', terron: .2, astilla: 24 },
  parked: { hoyo: '#a39a8a', c: ['#78746b', '#5a554d', '#a39b8c'], polvo: '#b9b2a4', terron: .8, hoja: [7, ['#e2dcd0', '#c9c2b4']], nube: 20 },
  done: { hoyo: '#74725a', c: ['#434031', '#35332a', '#2e4418'], polvo: '#6d7a4c', terron: .6, hoja: [20, ['#527628', '#6d9434', '#8db64a', '#3d5a1f']] },
  agua: { c: ['#ffffff'], moneda: 6 }, mimic: { c: ['#74432a', '#5d331c', '#83502f'], polvo: '#c9a35a', moneda: 16, astilla: 5, chispa: 6 },
};
// La Cyberpunk: asfalto, chapa, circuito, rejilla, óxido y baldosa. En el agua solo salpica, y al koi no se le arranca nada
const PLACA = {
  campo: { hoyo: '#3a454b', c: ['#2a343a', '#1c2429', '#46535a'], polvo: '#6a777d', terron: 1, chispa: 9, astilla: 3 },
  mine: { hoyo: '#4d5842', c: ['#3f4836', '#5c6850', '#a9b83a'], polvo: '#6d7466', terron: .15, astilla: 16, chispa: 20 },
  claude: { hoyo: '#2f5450', c: ['#1d3f3b', '#2c5d57', '#8fa9a6'], polvo: '#5d7f7b', terron: .2, astilla: 5, chispa: 16, hoja: [14, ['#1d4a45', '#2c6d66', '#a9c4c1']] },
  wait: { hoyo: '#54404d', c: ['#4a3843', '#6d5766', '#8f7a88'], polvo: '#77666f', terron: .1, astilla: 22, chispa: 13 },
  parked: { hoyo: '#57493f', c: ['#4a3b31', '#333c41', '#6b5648'], polvo: '#7d6a5c', terron: .4, hoja: [16, ['#5e4636', '#7a5c47', '#3a4449']], chispa: 3, nube: 20 },
  done: { hoyo: '#3c5c51', c: ['#2a4a3f', '#3d6858', '#a9c4b8'], polvo: '#7f9a8f', terron: .7, hoja: [12, ['#3d6858', '#a9c4b8', '#2a4a3f']], chispa: 2 },
  piedra: { c: ['#53646c', '#2f3c43', '#8c9aa2'], polvo: '#6d7c84', astilla: 9, chispa: 24 }, agua: {}, charco: {}, koi: { nube: 0 },
};
// La Playa: arena seca, mojada o quemada, y la que hay bajo cada toalla con sus hilos; en la tarima, astillas
const SECA = { hoyo: '#c8965a', c: ['#d8a862', '#e9c68a', '#bd8b4c'], polvo: '#ecd0a0', terron: 1.35, nube: 14 }, tela = hilos => ({ ...SECA, terron: .9, hoja: [16, hilos] });
const ARENA = {
  campo: SECA, mojada: { hoyo: '#7c5a38', c: ['#8d673f', '#73502e', '#a37c4e'], polvo: '#a98a62', terron: 1.2, nube: 3 }, ceniza: { hoyo: '#2b231f', c: ['#2b2422', '#4a3f3a', '#1b1716'], polvo: '#5b5049', terron: 1 },
  mine: tela(['#e58f7c', '#eebbab', '#f7ecdc']), claude: tela(['#7d9bb5', '#abbfce', '#f1efe6']), wait: tela(['#ebc073', '#f1d5a4', '#f8efdc']), done: tela(['#6fae95', '#eff0e2']),
  parked: { hoyo: '#8d7753', c: ['#cdbb9c', '#a8987a', '#e2d3b4'], polvo: '#d9c9a8', terron: .15, astilla: 26, nube: 6 },
  piedra: { c: ['#e3d3b2', '#b8a988', '#f4ead2'], polvo: '#e6dac0', terron: .5, chispa: 8 }, agua: {}, charco: {}, castillo: { ...SECA, terron: .7, nube: 9 },
};
const SUELOS = { mazmorra: LOSA, cyberpunk: PLACA, playa: ARENA }, losa = s => SUELOS[SKIN.id][s.n ?? s.de] ?? SUELOS[SKIN.id].campo;

// Cuánta tiza hay cerca de un punto de un lienzo; lee una copia pequeña, una vez por lienzo
const COPIAS = new WeakMap();
function tiza(i, u, v, r) {
  let q = COPIAS.get(i); if (!q) { const c = document.createElement('canvas'), w = c.width = max(1, i.width >> 3), h = c.height = max(1, i.height >> 3), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, h); COPIAS.set(i, q = { w, h, x: g.getImageData(0, 0, w, h).data }); }
  const k = max(1, r * q.w | 0), a = u * q.w | 0, b = v * q.h | 0; let c = 0; for (let y = max(0, b - k); y <= min(q.h - 1, b + k); y++) for (let x = max(0, a - k); x <= min(q.w - 1, a + k); x++) { const j = (y * q.w + x) * 4; if (q.x[j + 3] > 110 && q.x[j] > 150 && q.x[j + 1] > 150) c++; } return c / (2 * k + 1) ** 2;
}

export class Pico {
  // cuadros(): las zonas, el estanque y la fosa, como rectángulos; cajas(): dónde están y cuánto suben; pintado(): los rótulos; tiembla(p): el golpe se nota cerca; suena(s): a qué da
  constructor(scene, o) { Object.assign(this, o, { scene, equipos: {}, golpe: null, hoyos: [], libres: golpes.value.map((_, i) => i) }); }
  get e() {
    return this.equipos[SKIN.id] ??= (() => { const g = new T.Group(), e = EQUIPO[SKIN.id](g); this.scene.add(g); e.grupo = g; e.mango = new T.Group(); e.herramienta = new T.Mesh(e.pico, e.mat); e.herramienta.castShadow = true; e.herramienta.position.set(-GIRA[0], -GIRA[1], 0); const b = e.brazo = new T.Group(); b.position.set(...GIRA, 0); b.add(e.herramienta); e.mango.add(b); e.mango.visible = false; g.add(e.mango); e.montones = [e.terron, e.hoja, e.tepe, e.pixel, e.astilla, e.moneda, e.chispa].filter(Boolean); g.traverse(o => { o.raycast = () => {}; }); return e; })();
  }
  // Dibuja una vez cada pieza, sin tamaño, para que el primer golpe no espere a la gráfica
  calienta(rayo, dibuja) {
    const { e } = this; if (this.vivo || this.golpe || this.hoyos.length) return; for (let i = 0; i < 6; i++) this.sitio(rayo);
    for (const { m } of [...e.montones, e.hoyo, e.onda].filter(Boolean)) { m.count = 1; m.visible = true; m.setMatrixAt(0, M.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; } e.nube.m.visible = true; e.nube.g.setDrawRange(0, 1); e.mango.visible = true; e.mango.scale.setScalar(1e-4); dibuja(); this.limpia();
  }
  zonaEn(p) { return this.R.find(q => q.de && p.x >= q.a && p.x <= q.b && p.z >= q.c && p.z <= q.d); }
  pozo(x, z, m = 0) { const { obra, w, d, clave } = this.poule, q = obra.position; return !!clave && x > q.x - .57 + m && x < q.x + w + .57 - m && z > q.z - .57 + m && z < q.z + d + .57 - m; }
  // Lo que falta hasta el borde más cercano: un hoyo no pasa de una zona a otra
  borde(p) { const z = this.zonaEn(p); return z ? min(p.x - z.a, z.b - p.x, p.z - z.c, z.d - p.z) : min(9, ...this.R.map(q => hypot(max(q.a - p.x, 0, p.x - q.b), max(q.c - p.z, 0, p.z - q.d)))); }
  // Qué hay bajo el puntero: dónde, de qué está hecho y si ahí cabe un hoyo
  sitio(r) {
    this.R = this.cuadros(); const en = y => r.ray.intersectPlane(new T.Plane(ARRIBA, -y), new T.Vector3()), a = en(0), q = a && this.zonaEn(a), p = q ? a : en(SKIN.camino); if (!p) return;
    const h = r.intersectObjects([this.poule.obra, !q && SKIN.duro].filter(Boolean), true).find(h => h.object !== this.poule.cartel && h.object.geometry !== this.poule.gAro), o = h?.object, prado = SKIN.id === 'pradera';
    if (h && (h.distance < p.distanceTo(r.ray.origin) - .03 || o !== SKIN.duro && this.pozo(p.x, p.z))) return { p: h.point, de: o === this.poule.agua ? 'agua' : o === SKIN.duro && !prado ? SKIN.toca ?? 'valle' : o === this.poule.obra.children[0] && prado ? 'done' : 'piedra' };
    let n = 0; if (prado) for (const m of this.pintado()) { const { width: w, height: d } = m.geometry.parameters, i = m.material.map?.image, u = (p.x - m.position.x - (m.parent === this.poule.obra ? m.parent.position.x : 0)) / w + .5, v = (p.z - m.position.z - (m.parent === this.poule.obra ? m.parent.position.z : 0)) / d + .5; if (!i || u < 0 || u > 1 || v < 0 || v > 1) continue; n = max(n, tiza(i, u, v, .12 / w)); }
    const t = !q && SKIN.terreno?.(p.x, p.z); if (t === 'charco' || !q && SKIN.charco?.(p.x, p.z)) return { p, de: 'charco' };
    return { p, n: q?.n, de: q ? q.de : t ? t : SKIN.quemado?.(p.x, p.z) ? 'ceniza' : 'campo', hoyo: true, cal: n > .06 };
  }
  // lejos: a cuánto está la cámara. De lejos el golpe es mayor, para que se vea igual de bien
  golpea(rayo, giro, lejos, calma) {
    const s = this.sitio(rayo); if (!s) return; if (this.golpe && !this.golpe.dado) this.da(this.golpe);
    s.giro = giro + entre(-.35, .35); s.t = 0; s.f = lim(lejos / 22, 1, 1.6); this.golpe = s; if (calma) { s.dado = true; this.golpe = null; this.suena(s); if (s.hoyo) this.abre(s, 1); }
  }
  // El hoyo. Otro golpe en el mismo sitio lo ahonda en vez de sumar otro
  abre(s, quieto) {
    const now = performance.now(), e = this.e, color = SUELOS[SKIN.id] ? losa(s).hoyo ?? SUELOS[SKIN.id].campo.hoyo : { pradera: () => s.de === 'campo' ? '#5e3d22' : s.de === 'ceniza' ? '#2b231d' : TIERRA[s.de]?.[0] ?? '#5e3d22', synthwave: () => NEON[s.de] ?? '#b03dff' }[SKIN.id]();
    let h = s.hoyo && this.hoyos.find(h => h.r && hypot(h.p.x - s.p.x, h.p.z - s.p.z) < h.r * .85);
    if (h) { h.nivel = min(3, h.nivel + 1); s.p.x += (h.p.x - s.p.x) * .5; s.p.z += (h.p.z - s.p.z) * .5; } else { if (!this.libres.length) this.quita(this.hoyos[0]); h = { i: this.libres.pop(), p: s.p.clone(), nivel: 1, semilla: random() * 50, abre: 0, c: new T.Color(color) }; if (SKIN.id === 'synthwave' && s.hoyo) { h.p.x = Math.round(h.p.x / C) * C; h.p.z = Math.round(h.p.z / C) * C; } this.hoyos.push(h); }
    h.r = s.hoyo ? min([0, .38, .46, .54][h.nivel] * s.f, max(.13, this.borde(h.p) / 1.3)) : 0; h.hondo = min(h.r * .72, .46); h.t = 0; h.giro = s.giro; h.cierra = 0; h.hasta = now + (s.hoyo ? e.queda * 1e3 : 900); if (quieto) { h.abre = 1; h.t = 9; }
    clearTimeout(h.reloj); h.reloj = setTimeout(this.despierta, h.hasta - now + 20); return h;
  }
  quita(h) { clearTimeout(h.reloj); this.hoyos.splice(this.hoyos.indexOf(h), 1); this.libres.push(h.i); golpes.value[h.i].set(0, 0, 0, 99); for (const m of this.e.montones) for (const o of m.l) if (o.h === h) o.muere ??= .3; }
  limpia() { while (this.hoyos.length) this.quita(this.hoyos[0]); this.golpe = null; for (const e of Object.values(this.equipos)) { for (const m of [...e.montones, e.nube]) { m.l = []; m.pinta(); } e.hoyo.pinta([]); e.onda?.pinta([]); e.mango.visible = false; } }
  // El pico toca el suelo
  da(s) {
    const roca = SKIN.id in SUELOS; s.dado = true; this.suena(s); if (s.de === 'agua' || s.de === 'charco') { if (roca) this.astillas(s); if (s.de === 'charco') this.abre(s); return this.salpica(s.p, 16); } if (s.de === 'mimic') muerde(); if (s.de === 'koi') colea(); if (s.de === 'castillo') desgrana(s.p); const h = this.abre(s); if (s.de === 'castillo') h.dura = 3.3; this.tiembla(s.p); this[roca ? 'astillas' : SKIN.id === 'pradera' ? 'tierra' : 'pixeles'](s, h);
  }
  // Una dirección: casi todo sale hacia donde empuja el pico
  sale(s, fuera, sube) { const a = s.giro + (random() < .78 ? (random() + random() - 1) * 1.25 : random() * 2 * PI); const k = s.f ** .6; return new T.Vector3(-cos(a) * fuera, sube, sin(a) * fuera).multiplyScalar(k); }
  // Echa una pieza de un montón, con su tamaño, su empuje y su tono
  trozo(s, h) { const { e } = this, { p } = s; return (m, talla, v, tono, o) => { talla *= s.f; const g = talla * (m === e.hoja ? 1 : entre(.8, 1.15)); return m.echa({ p: p.clone().add(V.set(entre(-.14, .14), .05, entre(-.14, .14))), v, q: new T.Quaternion().random(), eje: new T.Vector3().randomDirection(), w: entre(6, 17), s: new T.Vector3(g, g * entre(.75, 1.1), g * entre(.8, 1.2)), k: 1, alto: talla * .6, c: new T.Color(tono).multiplyScalar(entre(.75, 1.45)), t: 0, h, ...o }); }; }
  astillas(s, h) {
    const { e } = this, q = losa(s), pieza = this.trozo(s, h), n = q.terron ?? 0, agua = s.de === 'agua' || s.de === 'charco', arena = () => e.vuelve && s.hoyo && { vuelve: 1, espera: entre(0, .4) };
    for (let i = 0; i < 4 * n; i++) pieza(e.terron, entre(.09, .14), this.sale(s, entre(.7, 2), entre(3.2, 4.8)), uno(q.c), arena());
    for (let i = 0; i < 10 * n; i++) pieza(e.terron, entre(.045, .08), this.sale(s, entre(1, 3.3), entre(3.4, 6.4)), uno(q.c), arena());
    for (let i = 0; i < 16 * n; i++) pieza(e.terron, entre(.016, .034), this.sale(s, entre(1.6, 5), entre(3, 8)), uno(q.c), { vida: entre(.5, .95) });
    for (let i = 0; i < (q.astilla ?? 0); i++) pieza(e.astilla, entre(.04, .13), this.sale(s, entre(1, 4.4), entre(3.2, 7.4)), uno(q.c), { alto: .04 });
    for (let i = 0; i < (q.hoja?.[0] ?? 0); i++) pieza(e.hoja, entre(.13, .26), this.sale(s, entre(1, 4.2), entre(3, 7)), uno(q.hoja[1]), { hoja: random() * 9, alto: .012 });
    for (let i = 0; i < (q.tiza ?? 0); i++) pieza(e.terron, entre(.02, .045), this.sale(s, entre(1.2, 4), entre(3, 7)), '#dfeaf0', { vida: entre(.5, .9) });
    for (let i = 0; i < (q.chispa ?? 0); i++) pieza(e.chispa, entre(.014, .026), this.sale(s, entre(3, 6.5), entre(2, 6)), uno(e.brasa), { vida: entre(.18, .42) });
    for (let i = 0; i < (q.moneda ?? 0); i++) { const g = .15 * s.f, o = pieza(e.moneda, .15, this.sale(s, entre(agua ? .3 : 1.2, agua ? 1.1 : 3.6), entre(4, 7)), '#f0b93e', { s: new T.Vector3(g, g, g), alto: .04 }); if (agua) o.p.y += .25; }
    if (agua) return; const polvo = new T.Color(q.polvo); for (let i = 0; i < (q.nube ?? 10); i++) e.nube.echa({ p: s.p.clone().setY(s.p.y + .08), v: this.sale(s, entre(.9, 4), entre(.5, 1.9)), c: polvo, t: 0, vida: entre(.4, .85), g0: s.f * entre(.12, .26), g1: s.f * entre(.5, 1.05), a0: entre(.2, .42), g: .2, a: 0 });
  }
  tierra(s, h) {
    const { e } = this, { p } = s, c = s.de === 'campo' ? ['#5e3d22', '#432a17', '#7a5230'] : s.de === 'ceniza' ? ['#2b231d', '#171210', '#4a4038'] : s.de === 'piedra' ? SKIN.piedra.slice(2) : TIERRA[s.de], pasto = s.de === 'campo';
    const pieza = this.trozo(s, h);
    for (let i = 0; i < 4; i++) pieza(e.terron, entre(.1, .15), this.sale(s, entre(.7, 2), entre(3.2, 4.8)), uno(c));
    for (let i = 0; i < 9; i++) pieza(e.terron, entre(.05, .085), this.sale(s, entre(1, 3.1), entre(3.4, 6.4)), uno(c));
    for (let i = 0; i < 16; i++) pieza(e.terron, entre(.018, .038), this.sale(s, entre(1.6, 5), entre(3, 8)), uno(c), { vida: entre(.5, .95) });
    if (!pasto && s.de !== 'piedra' && s.de !== 'ceniza') for (let i = 0; i < 3; i++) pieza(e.terron, entre(.035, .065), this.sale(s, entre(1.4, 3.6), entre(4, 6.6)), uno(['#a99f8c', '#c4baa5', '#857b69']));
    if (s.de === 'piedra') for (let i = 0; i < 9; i++) pieza(e.terron, entre(.014, .024), this.sale(s, entre(3, 6.5), entre(2, 6)), '#ffe9a6', { vida: entre(.18, .4) });
    if (s.cal) for (let i = 0; i < 10; i++) pieza(e.terron, entre(.022, .05), this.sale(s, entre(1.2, 4), entre(3, 7)), '#f3efdc', i < 6 ? {} : { vida: entre(.5, .9) });
    for (let i = pasto ? 22 : s.de === 'done' ? 7 : s.de === 'ceniza' ? 9 : 0; i--;) pieza(e.hoja, entre(.17, .31), this.sale(s, entre(1.2, 5), entre(3.4, 8.2)), s.de === 'ceniza' ? uno(['#2a2420', '#4b423a', '#1b1613']) : uno(VERDE.slice(1)), { hoja: random() * 9, alto: .012 });
    if (pasto) for (let i = 0; i < 3; i++) pieza(e.tepe, entre(.11, .17), this.sale(s, entre(.9, 2.3), entre(3.6, 5.4)), '#ffffff', { w: entre(5, 10) });
    const polvo = K.set(s.cal ? '#f5f1e2' : s.de === 'ceniza' ? '#5b5148' : c[2]).clone().lerp(new T.Color('#d9c09a'), s.cal ? 0 : .12); for (let i = 0; i < 11; i++) e.nube.echa({ p: p.clone().setY(p.y + .08), v: this.sale(s, entre(.9, 4.2), entre(.5, 1.9)), c: polvo, t: 0, vida: entre(.4, .8), g0: s.f * entre(.12, .26), g1: s.f * entre(.5, 1.05), a0: entre(.25, .5), g: .2, a: 0 });
  }
  pixeles(s, h) {
    const { e } = this, { p } = s, n = NEON[s.de] ?? '#b03dff', c = s.de === 'piedra' ? ['#b592ff', '#6340b4', '#ffffff'] : s.de === 'valle' ? ['#ff2fa8', '#37d6ff', '#ffffff', '#ff2fa8'] : [n, n, n, new T.Color(n).lerp(new T.Color('#fff'), .55), '#ffffff'];
    const pieza = (talla, v, o) => { talla *= s.f; const k = uno(c), q = { p: p.clone().add(V.set(entre(-.25, .25), .06, entre(-.25, .25))), v, q: new T.Quaternion(), s: new T.Vector3().setScalar(talla), k: 1, alto: talla / 2, c: new T.Color(k), t: 0, h, bota: .5, ...o }; e.pixel.echa(q); e.nube.echa({ de: q, p: q.p, c: q.c, g: talla * 4.6, a: .5, talla }); };
    for (let i = s.hoyo ? 15 : 8; i--;) pieza(uno([.16, .15, .12]), this.sale(s, entre(.6, 2.6), entre(3.2, 6.4)), s.hoyo ? { espera: entre(0, .28), vuelve: 1 } : { vida: entre(.7, 1.2) });
    for (let i = 0; i < 20; i++) pieza(uno([.035, .05, .07]), this.sale(s, entre(1.4, 5), entre(3, 8.5)), { vida: entre(.4, 1.05) });
  }
  // La altura del suelo en un punto; sobre una caja no hay sitio
  suelo(x, z) { for (const c of this.C) if (abs(x - c.x) < 1.5 && abs(z - c.z) < .95) return c.h; for (const h of this.hoyos) if (h.r && !h.cierra && hypot(x - h.p.x, z - h.p.z) < h.r * .72) return -9; if (this.pozo(x, z, .85)) return -9; return this.zonaEn({ x, z }) ? 0 : SKIN.camino; }
  // Un paso de una pieza. Devuelve si sigue moviéndose
  vuela(o, dt) {
    o.t += dt; if (o.muere != null) { o.muere -= dt; o.k = lim(o.muere / .3); o.p.y -= dt * .25; return true; }
    if (o.vida && o.t > o.vida) { if (o.bota) { o.muere = 0; return true; } o.muere = .12; } if (o.vida && o.bota && o.t > o.vida - .25) o.k = o.t * 14 % 1 > .5 ? 1 : 0;
    if (o.quieta) return false; const { p, v } = o, x = p.x, z = p.z; v.y -= G * dt;
    if (o.hoja != null) { const k = exp(-dt * (v.y < 0 ? 7 : 2.4)), l = exp(-dt * 2.6); v.y *= k; v.x = v.x * l + sin(o.t * 8 + o.hoja) * dt * 6 * (v.y < 0); v.z = v.z * l + cos(o.t * 6.5 + o.hoja * 2) * dt * 5 * (v.y < 0); }
    p.addScaledVector(v, dt); if (o.eje) o.q.premultiply(Q.setFromAxisAngle(o.eje, o.w * dt)); const s = this.suelo(p.x, p.z) + o.alto * (o.bota ? 1 : .8);
    if (s > p.y + .1) { p.x = x; p.z = z; v.x *= -.45; v.z *= -.45; } // da contra una caja o un escalón
    else if (p.y < s) { p.y = s; const cae = -v.y;
      if (o.hoja != null) { o.quieta = true; o.q.copy(TUMBADA.setFromAxisAngle(V.set(1, 0, 0), PI / 2 + entre(-.2, .2))).premultiply(Q.setFromAxisAngle(ARRIBA, random() * 7)); }
      else { v.y = cae > 1.3 ? cae * (o.bota ?? .3) : 0; const r = v.y ? .62 : exp(-dt * 11); v.x *= r; v.z *= r; if (o.eje) { const l = hypot(v.x, v.z); if (l > .05) o.eje.lerp(V.set(v.z / l, 0, -v.x / l), .7).normalize(); o.w = v.y ? o.w * .6 : l / max(.05, o.alto); } if (!v.y && hypot(v.x, v.z) < .16) o.quieta = true; if (s > 0.4) o.muere ??= .3; } }
    if (p.y < .1 && this.pozo(p.x, p.z, .85)) { o.muere = 0; if (o.alto > .035) this.salpica(p.clone(), 3); } // se hunde en el agua
    if (p.y < -1) o.muere = 0; return true;
  }
  // El píxel vuelve a su sitio; la arena resbala hasta el hoyo
  recoge(o, dt) { o.casa ??= { p: o.p.clone(), a: o.h.p.clone().add(new T.Vector3(entre(-.3, .3), -.05, entre(-.3, .3))), t: -o.espera }; const u = lim((o.casa.t += dt) / .34), q = u * u * u; o.p.lerpVectors(o.casa.p, o.casa.a, q); o.p.y += sin(PI * q) * (o.bota ? .5 : .06); o.k = 1 - .35 * q; if (u >= 1) o.muere = 0; return true; }
  // Como los demás: en cuántos ms quiere el próximo fotograma
  tick(dt, calma) {
    if (!this.golpe && !this.hoyos.length && !this.vivo) return Infinity; const { e } = this, now = performance.now(), g = this.golpe; let mueve = false; if (calma) for (const m of [...e.montones, e.nube]) m.l = [];
    if (g) { // cae acelerando, se queda clavado un instante y sale haciendo palanca
      g.t += dt; const t = g.t - CAE; if (t >= 0 && !g.dado) this.da(g); mueve = true; const a = t < 0 ? 1.25 * (1 - (g.t / CAE) ** 2) : t < .11 ? .05 * sin(t * 95) * exp(-t * 26) : .75 * lim((t - .11) / .17) ** 1.6;
      e.mango.visible = t < .28; e.mango.position.copy(g.p); e.mango.position.y -= t < 0 ? 0 : .09 * (1 - lim((t - .11) / .1)); e.mango.rotation.y = g.giro; e.brazo.rotation.z = -a; e.mango.scale.setScalar(1.05 * g.f * (t > .2 ? 1 - lim((t - .2) / .08) ** 2 : lim(.6 + g.t * 9))); if (t > .28 && g.dado) this.golpe = null;
    }
    for (const h of [...this.hoyos]) {
      h.t += dt; if (now >= h.hasta) { h.cierra += dt; if (!h.r || calma) { this.quita(h); mueve = true; continue; } }
      if (h.cierra) { if (!e.pixel && h.cierra <= dt) for (const m of e.montones) for (const o of m.l) if (o.h === h && !o.vuelve) o.muere ??= entre(.3, .6);
        const [espera, tarda] = e.pixel ? [.22, .42] : e.vuelve ? [.15, .85] : [0, .55], u = lim((h.cierra - espera) / tarda); h.abre = 1 - u * u * (3 - 2 * u); if (u >= 1) { this.quita(h); mueve = true; continue; } } else h.abre = calma ? 1 : min(1, max(h.abre, .55) + dt * 9);
      if (h.cierra || h.t < (h.dura ?? 1)) mueve = true; golpes.value[h.i].set(h.p.x, h.p.z, h.r * 1.25 * h.abre, calma ? 9 : h.t);
    }
    if (mueve || this.vivo) this.C = this.cajas(); let vuelan = false;
    for (const m of e.montones) { for (const o of m.l) if (o.vuelve && o.h.cierra && o.muere == null ? this.recoge(o, dt) : this.vuela(o, dt)) vuelan = true; m.l = m.l.filter(o => o.muere == null || o.muere > 0); m.pinta(e.pixel && .04); }
    for (const o of e.nube.l) if (o.de) { o.a = o.de.muere === 0 ? 0 : .5 * o.de.k; o.t = o.de.muere != null && o.de.muere <= 0 ? 9 : 0; o.vida = 1; } else { vuelan = true; o.t += dt; const u = o.t / o.vida; o.v.multiplyScalar(exp(-dt * 4.5)); o.p.addScaledVector(o.v, dt); o.g = o.g0 + (o.g1 - o.g0) * (1 - (1 - min(1, u)) ** 2); o.a = o.a0 * (1 - u) ** 1.4; }
    e.nube.l = e.nube.l.filter(o => o.t < o.vida); e.nube.pinta(); e.hoyo.pinta(this.hoyos.filter(h => h.r), e.pixel ? .012 : TECHO, h => e.pixel ? [0, 0] : [cos(h.giro), sin(h.giro)]); e.onda?.pinta(this.hoyos.filter(h => h.t < 1 && h.p.y < .2), .03, h => [0, h.t]);
    this.vivo = vuelan || mueve; return this.vivo ? 0 : Infinity;
  }
}
