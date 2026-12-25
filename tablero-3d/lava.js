// La fosa de lava: a la derecha de la poule, donde caen los bots de una IA que no conecta. index.html llama a caida(), reparte(), coloca(), tick() y quien().
import * as T from 'three';
import { SKIN } from './skins.js';
import { suelta, material, elip, cono, lim, medir as esculpe, Taller, rampa } from './avatares.js';
import { talla, lienzo, azar } from './poule.js';

const { min, max, abs, sin, cos, hypot, PI } = Math;
const W = 3.6, D = 4.2, ALTO = .1, HUNDE = .44, MEMORIA = 14e3, IAS = ['Claude', 'Cursor', 'Grok'], ID = { Claude: /^local_/, Cursor: /^cursor_/, Grok: /^grok_/ };
// Lo que ocupa a la derecha de la poule, desde el borde del agua
export const HUECO = 1.18, PASO = HUECO + W, FOSA = { w: W, d: D };
const SITIOS = [[-.5, .15], [.6, .5], [.3, -.65], [-.7, -.85], [-.55, 1.05], [.5, 1.35]];
const COLOR = { Claude: '#ff9e3d', Cursor: '#6bb6ff', Grok: '#c78bff' };
// Los colores de la lava, si la skin no trae los suyos. gota: lo que salta; rescoldo: cuánto arde con todo conectado
export const LAVA = { viva: '#ff1f7d', costra: '#241a2a', vino: '#5c1238', blanca: '#ffeadf', luz: '255,45,130', brasa: '255,205,215', gota: '#ff3d8b', rescoldo: 0 };
// Contorno redondeado: 1 en el borde de media anchura a, b
const cerco = (x, z, a, b) => ((abs(x) / a) ** 3 + (abs(z) / b) ** 3) ** (1 / 3);

/* ---------- lava: placas de costra que flotan sobre lo que arde. vida 0 = fría, 1 = encendida ---------- */
const VS = 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', FS = `
uniform float t,vida;uniform vec3 b[6],costra,vino,viva,blanca;varying vec2 p;
vec2 h2(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);}
float ruido(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y);}
void main(){
  if(pow(abs(p.x)/1.66,3.)+pow(abs(p.y)/1.94,3.)>1.)discard;
  float n=ruido(p*1.2+t*vec2(.06,.1)),m=ruido(p*3.4-t*vec2(.12,.05)),a=9.,c=9.,calor=.1+.5*n*n+.12*m,cuerpo=0.;
  vec2 q=p*1.35+.4*vec2(n,m),g=floor(q),f=fract(q);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),k=.5+.36*sin(t*.4+6.2831*h2(g+o));vec2 r=o+k-f;float d=dot(r,r);if(d<a){c=a;a=d;}else c=min(c,d);}
  for(int i=0;i<6;i++){float d=length((p-b[i].xy)*vec2(1.,1.2));cuerpo=max(cuerpo,b[i].z*(.72*exp(-d*d*5.5)+.2*exp(-d*1.8)*(.5+.5*sin(d*13.-t*4.))));}
  for(int i=0;i<3;i++){float e=t*.42+float(i)*.37,u=fract(e);vec2 o=(h2(vec2(floor(e),float(i)))-.5)*vec2(2.,2.6);float r=.05+.2*u,d=length(p-o);calor+=vida*(1.-u)*1.1*smoothstep(r,r*.55,abs(d-r*step(.55,u)));}
  calor=(calor+cuerpo)*vida;float x=1.-smoothstep(0.,.07+.55*calor,sqrt(c)-sqrt(a));x=max(x*(.34+.66*vida),smoothstep(.62,1.25,calor));
  vec3 k=costra*(.65+.8*m);k=mix(k,vino,smoothstep(.05,.45,x));k=mix(k,viva,smoothstep(.35,.75,x));k=mix(k,blanca,smoothstep(.78,1.1,x*(.72+.5*calor)));
  gl_FragColor=vec4(k,1.);
  #include <colorspace_fragment>
}`;
// La piedra que mira a la lava recibe su luz
function basalto(vida, viva) {
  const m = material(), f = m.onBeforeCompile;
  m.onBeforeCompile = s => { s.uniforms.vida = vida; s.uniforms.viva = viva;
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvLuz=(.12+max(0.,dot(normal.xz,-normalize(w.xz))))*exp(-max(0.,w.y-.1)*2.6)*smoothstep(2.5,1.1,length(w.xz*vec2(1.,.84)));').replace('#include <common>', '#include <common>\nvarying float vLuz;');
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=viva*vLuz*vida*1.5;').replace('#include <common>', '#include <common>\nvarying float vLuz;uniform float vida;uniform vec3 viva;'); f(s); };
  return m;
}
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * .25; };
// Columna hexagonal de un metro, para plantarlas como una calzada de gigantes
const columna = () => talla((x, y, z) => smax(max(abs(x) * .866 + abs(z) * .5, abs(z)) - .196, abs(y - .5) - .5 + .03 * sin(x * 9 + z * 5), .07), [-.3, -.1, -.3, .3, 1.1, .3], .055, .03, SKIN.basalto);
// El enchufe en la piedra: dos agujeros que miran
const toma = () => talla((x, y, z) => {
  const q = [abs(x) - .4 + .1 * y, abs(y - .6) - .62, abs(z) - .16], d = hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - .09;
  const plato = hypot(max(hypot(x, y - .72) - .29, 0), max(abs(z - .3) - .11, 0)) - .015, ojo = max(hypot(abs(x) - .12, y - .74) - .062, abs(z - .2) - .3);
  return smax(smax(d, -plato, .04), -ojo, .02);
}, [-.65, -.15, -.4, .65, 1.4, .45], .036, .1, SKIN.basalto);
// La clavija: las patas miran hacia +z
function clavija() {
  const t = new Taller(), goma = ['#4a3f52', '#8c7f92', '#cbbfc9', '#f0e6e6', '#fffaf5'];
  t.añade(esculpe((x, y, z) => { const c = cono([0, 0, -.3], [0, 0, .06], .13, .27)(x, y, z), disco = max(hypot(x, y) - .3, abs(z - .12) - .1), h = lim(.5 + .5 * (disco - c) / .06); return disco + (c - disco) * h - .06 * h * (1 - h) + .012 * max(0, sin(z * 46)) * (z < -.05); }, [-.4, -.4, -.6, .4, .4, .35], .04, [[[0, 1]]]), (x, y, z, n, l) => rampa(goma, l), [.5, 0]);
  for (const x of [-.12, .12]) t.pieza(new T.CapsuleGeometry(.05, .3, 4, 10).rotateX(PI / 2), '', '#d8c9b8', [.25, .1], new T.Matrix4().makeTranslation(x, 0, .36));
  return t.geometria();
}
const redondo = c => lienzo(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 63); for (const [p, a] of [[0, 1], [.35, .5], [.7, .12], [1, 0]]) q.addColorStop(p, `rgba(${c},${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });

export class Lava {
  constructor(scene, { slab, salpica, letra, store }) {
    Object.assign(this, { scene, slab, salpica, letra, store, plazas: new Map(), bots: new Map(), fallos: [], obra: new T.Group(), vida: { value: 0 }, t: 40 }); scene.add(this.obra); this.obra.visible = false;
    this.gente = new Map(store.get('gente', []).map(([ia, l]) => [ia, { l, t: 0 }])); this.calma = { nombre: 'Mantenimiento', lava: true };
  }
  // Una IA está caída si no conecta; la que no está instalada, solo si alguna vez se la vio aquí
  caida(S, ia) {
    const c = S.conexiones?.[ia]; if (!c || c.conectada) return false;
    return c.estado !== 'sin-app' || this.gente.has(ia) || S.tasks.some(t => t.ia === ia && t.ia_desde || ID[ia].test(t.chatRef) || t.team.some(m => m.ia === ia));
  }
  // Saca de "bots" (los de la poule) a los de una IA caída y los trae aquí. enCaja: los que están en una caja
  reparte(S, bots, enCaja) {
    const now = Date.now(), chats = [...S.chats, ...S.bots, ...S.tasks.flatMap(t => [t.chat, ...t.team])].filter(c => c && !c.nochat && !c.missing), antes = JSON.stringify([...this.gente].map(([ia, g]) => [ia, g.l]));
    this.fallos = IAS.filter(ia => this.caida(S, ia)); this.bots = new Map();
    for (const ia of IAS) {
      const suyos = [...new Map([...bots.values(), ...enCaja].filter(b => b.ia === ia && !b.id.includes('@')).map(b => [b.id, { id: b.id, piel: b.piel, ia, nombre: b.nombre }])).values()], hay = chats.some(c => c.ia === ia);
      if (hay || suyos.length && !this.gente.has(ia)) this.gente.set(ia, { l: suyos, t: now });
      const g = this.gente.get(ia);
      if (this.fallos.includes(ia)) {
        for (const b of suyos) bots.delete(b.id);
        const l = g?.l.length ? [...g.l].sort((a, b) => (a.piel === ia) - (b.piel === ia)) : [{ id: ia, piel: ia, ia, nombre: ia }], n = this.fallos.length > 2 ? 2 : 3;
        l.slice(0, n).forEach(b => this.bots.set(b.id, { ...b, falla: S.conexiones[ia].linea, mas: max(0, l.length - n) }));
      // Se han ido todos de golpe: puede ser un fallo que aún no se sabe. Esperan donde estaban
      } else if (!hay && g && now - g.t < MEMORIA) for (const b of g.l) if (!bots.has(b.id)) bots.set(b.id, b);
    }
    const ahora = [...this.gente].map(([ia, g]) => [ia, g.l]); if (JSON.stringify(ahora) !== antes) this.store.set('gente', ahora);
    for (const [id, s] of this.plazas) if (!this.bots.has(id)) { s.av.fuera(); s.v.g.removeFromParent(); this.salpica(s.p, 9); this.plazas.delete(id); }
    const usados = new Set([...this.plazas.values()].map(s => s.i));
    for (const [id, bot] of this.bots) if (!this.plazas.has(id)) {
      let i = 0; while (usados.has(i)) i++; usados.add(i); const s = { i, p: new T.Vector3(), v3: new T.Vector3(), v: { g: new T.Group(), h: 0 } }; s.av = suelta(bot, s); s.av.estado('lava', performance.now());
      s.av.cae = () => this.salpica(s.p, 18); this.scene.add(s.v.g); this.plazas.set(id, s);
    }
    if (this.obra.visible) { this.sienta(); this.rotula(); }
  }
  // x, z: la esquina del fondo
  coloca(x, z) { if (this.skin !== SKIN.id) this.levanta(); this.obra.visible = true; this.obra.position.set(x + W / 2, 0, z + D / 2); this.sienta(); this.rotula(); }
  // Por donde se va quien no cabe, si su IA está caída
  hondo(ia) { const o = this.obra.position; if (this.fallos.includes(ia)) return new T.Vector3(o.x, ALTO - HUNDE, o.z); }
  sienta() { const o = this.obra.position; for (const s of this.plazas.values()) { const [x, z] = SITIOS[s.i]; s.p.set(o.x + x, ALTO - HUNDE, o.z + z); s.v.g.position.copy(s.p); s.v.g.rotation.y = -x * .3; } }
  levanta() {
    this.obra.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); this.obra.clear(); this.skin = SKIN.id; this.dice = null;
    const F = SKIN.lava ?? LAVA, viva = { value: new T.Color(F.viva) }, pon = (g, m) => { const o = new T.Mesh(g, m); this.obra.add(o); return o; }, piedra = basalto(this.vida, viva), M = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), c = new T.Color(), L = []; if (!this.fallos.length) this.vida.value = F.rescoldo;
    const base = pon(this.slab(W + .9, D + .9, .3, 1.3), new T.MeshStandardMaterial({ color: SKIN.losaLava, roughness: .95 })); base.position.y = -.3; base.receiveShadow = true;
    this.lava = pon(new T.PlaneGeometry(W - .5, D - .5).rotateX(-PI / 2), new T.ShaderMaterial({ vertexShader: VS, fragmentShader: SKIN.nucleo ?? FS, uniforms: { t: { value: 0 }, vida: this.vida, b: { value: SITIOS.map(() => new T.Vector3()) }, viva, costra: { value: new T.Color(F.costra) }, vino: { value: new T.Color(F.vino) }, blanca: { value: new T.Color(F.blanca) } } })); this.lava.position.y = ALTO;
    if (SKIN.reactor) SKIN.reactor(pon, W, D); else {
    // Columnas en panal entre los dos contornos: altas al fondo, bajas delante para no tapar a nadie
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const x = i * .35, z = (j + (i & 1) / 2) * .404, n = i * 31 + j * 7 + 300, dentro = cerco(x, z, 1.2, 1.5), fuera = cerco(x, z, W / 2 + .02, D / 2 + .02); if (dentro < 1 || fuera > 1.1 || fuera > 1 && azar(n) < .6 || z < -1.25 && abs(x + .45) < .6) continue;
      const h = fuera > 1 ? .1 + .14 * azar(n + 9) : .2 + .16 * azar(n + 9) + .42 * lim(-z / 2) * (.5 + azar(n + 4)); L.push([x, h, z, .75 + .5 * azar(n + 2), n]);
    }
    const col = new T.InstancedMesh(columna(), piedra, L.length); L.forEach(([x, h, z, k, n], i) => { col.setMatrixAt(i, M.compose(new T.Vector3(x, -.02, z), q.setFromEuler(e.set((azar(n + 1) - .5) * .09, 0, (azar(n + 6) - .5) * .09)), new T.Vector3(.99, h, .99))); col.setColorAt(i, c.setRGB(k, k * .97, k)); }); col.castShadow = col.receiveShadow = true; this.obra.add(col);
    const t = pon(toma().translate(-.45, -.26, -1.62), piedra); t.castShadow = t.receiveShadow = true;
    }
    // Clavija y cable: metida si todo conecta, tirada en el borde si algo falla
    const gC = clavija(), mC = material(), mCable = new T.MeshStandardMaterial({ color: SKIN.cable, roughness: .6 }), cable = (...p) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v => new T.Vector3(...v))), 28, .062, 7);
    [this.puesta, this.suelta] = [[[-.45, .48, -1], [0, PI, 0], cable([-.45, .48, -.74], [-.3, .42, -.52], [.1, .34, -.68], [.5, .58, -1.2], [1.05, .58, -1.6], [1.7, .2, -1.75], [2.1, .02, -1.5])], [[1.02, .8, -1.42], [-.35, -.95, .25], cable([1.24, .7, -1.6], [1.45, .62, -1.72], [1.75, .3, -1.6], [1.9, .05, -1.2], [2.1, .02, -1.5])]].map(([p, r, tubo]) => { const g = new T.Group(), a = new T.Mesh(gC, mC), b = new T.Mesh(tubo, mCable); a.position.set(...p); a.rotation.set(...r); a.castShadow = b.castShadow = true; g.add(a, b); this.obra.add(g); return g; });
    const luz = redondo(F.luz), suma = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    this.halo = pon(new T.PlaneGeometry(W * 2.1, D * 2.05).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: luz, ...suma })); this.halo.position.y = .012;
    this.bruma = new T.Sprite(new T.SpriteMaterial({ map: luz, ...suma })); this.bruma.position.set(0, .7, 0); this.bruma.scale.set(4.4, 3.4, 1); this.obra.add(this.bruma);
    this.brasas = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(66), 3)), new T.PointsMaterial({ map: redondo(F.brasa), size: .17, ...suma })); this.brasas.frustumCulled = false; this.obra.add(this.brasas);
    this.cartel = pon(new T.PlaneGeometry(4.1, 1.7).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); this.cartel.renderOrder = 2; this.cartel.position.set(4.1 / 2 - W / 2 - .1, SKIN.yRotulo, -D / 2 - 1.35 - (SKIN.atras ?? 0));
    this.obra.traverse(o => { if (o !== this.lava) o.raycast = () => {}; });
  }
  // El título y, debajo, qué IA falla
  rotula() {
    const k = this.fallos.join(); if (k === this.dice) return; this.dice = k; const m = this.cartel.material; m.map?.dispose();
    m.map = lienzo(902, 374, g => {
      g.scale(2, 2); SKIN.rotulo(g, 'Mantenimiento', 12, 55, 54, { letra: this.letra }); g.font = `600 54px ${this.letra}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.shadowColor = 'rgba(8,10,4,.95)'; g.shadowBlur = 10; let x = 12;
      const l = this.fallos.length ? this.fallos.flatMap((ia, i) => [...i ? [[' · ', '#cdb9d4']] : [], [ia, COLOR[ia]]]) : [['Todo conecta', '#efe6f2']], k = min(1, 420 / g.measureText(l.map(q => q[0]).join('')).width); g.font = `600 ${54 * k}px ${this.letra}`;
      for (const [s, c] of l) { if (SKIN.claro) { g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = '#14283a'; g.shadowBlur = 0; g.strokeText(s, x, 115); } g.fillStyle = c; g.fillText(s, x, 115); g.fillText(s, x, 115); x += g.measureText(s).width; }
    }); m.needsUpdate = true;
  }
  // Igual que Avatar.tick(). Encendida late a ~12 fps; fría no pide nada
  tick(now, tenue, calma) {
    if (!this.obra.visible) return Infinity; const arde = this.fallos.length > 0, dt = min(.12, (now - (this.ult ?? now)) / 1e3), v = this.vida; this.ult = now; let pide = arde ? 83 : Infinity;
    const frio = (SKIN.lava ?? LAVA).rescoldo, meta = arde ? 1 : frio; if (v.value !== meta) { v.value = calma ? meta : lim(v.value + (v.value < meta ? dt : -dt) / 1.3, ...(v.value < meta ? [0, meta] : [meta, 1])); pide = 40; } if (!calma) this.t += dt * v.value;
    const u = this.lava.material.uniforms, t = u.t.value = this.t; for (const [i, b] of u.b.value.entries()) b.z = 0;
    const vistas = new Set(); // Un solo letrero por IA
    for (const s of this.plazas.values()) { const { ia } = s.av.bot; pide = min(pide, s.av.tick(now, s, tenue, calma)); s.av.aviso.visible &&= !vistas.has(ia); vistas.add(ia); if (!s.av.viaje) u.b.value[s.i].set(...SITIOS[s.i], 1); }
    this.puesta.visible = !arde; this.suelta.visible = arde; const late = .86 + .14 * sin(t * 1.7); this.halo.material.opacity = .5 * v.value * late; this.bruma.material.opacity = .2 * v.value * late; this.brasas.visible = v.value > frio; this.brasas.material.opacity = v.value;
    if (arde) { const a = this.brasas.geometry.attributes.position; for (let i = 0; i < 22; i++) { const q = (t * (.16 + .14 * azar(i)) + azar(i + 30)) % 1; a.setXYZ(i, (azar(i + 60) - .5) * 2.2 + .22 * sin(q * 7 + i), q > .93 ? -9 : ALTO + q * 2.3, (azar(i + 90) - .5) * 2.7 - q * .3); } a.needsUpdate = true; }
    return calma ? Infinity : pide;
  }
  // Quien está bajo el puntero; en el resto de la fosa, el más cercano
  quien(rayo) {
    if (!this.obra.visible) return; const p = rayo.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -ALTO), new T.Vector3()), o = this.obra.position, l = [...this.plazas.values()].filter(s => !s.av.viaje), de = s => rayo.distanceSqToPoint(new T.Vector3(s.p.x, .5, s.p.z));
    const s = l.sort((a, b) => de(a) - de(b))[0], dentro = p && cerco(p.x - o.x, p.z - o.z, W / 2 + .1, D / 2 + .1) < 1; if (s && (dentro || de(s) < .3)) return this.bots.get(s.av.id); if (dentro) return this.calma;
  }
}
