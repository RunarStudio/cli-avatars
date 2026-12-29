// La poule: el estanque de piedra donde esperan los bots libres. index.html llama a medir(), coloca(), reparte(), despide(), tick() y quien().
import * as T from 'three';
import { SKIN } from './skins.js';
import { suelta, medir as esculpe, Taller, material, rampa, une, elip, cono, lim } from './avatares.js';

const { min, max, abs, sin, cos, hypot, PI, floor, ceil } = Math, suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const azar = i => { const x = sin(i * 127.1 + 11.7) * 43758.5453; return x - floor(x); };
const ANCHO = 4.2, GRANDE = 5.8, LARGO = 4.4, BORDE = .3, AGUA = .15, HUNDE = .47, GESTO = 3;
const BLOQUE = [[[0, 1]]];

/* ---------- sitios: orilla del fondo, lados, agua y orilla de cerca ---------- */
const pasoDe = w => w === GRANDE ? 1.18 : 1.35;
// x, z desde la esquina del fondo; giro hacia el agua sin dar la espalda a la cámara
function sitios(w, d) {
  const paso = pasoDe(w), l = [], pon = (x, z, giro, gesto, y) => l.push({ x, z, giro, gesto, y }), n = floor((w - 1) / 1.45), nx = max(1, Math.round((w - 2.6) / 1.6)), cerca = floor((w - 1) / 1.5);
  for (let z = 2.15, f = 0; z < d - 1.55; z += paso, f++) for (let i = 0; i < nx; i++) pon(w / 2 + (i - (nx - 1) / 2) * 1.6 + (f % 2 ? .22 : -.12), z + (i % 2) * .5, (azar(l.length + 3) - .5) * .7, (f + i) % 2 ? 'remojo' : 'flota', AGUA - HUNDE);
  for (let i = 0; i < n; i++) { const x = w * (i + .5) / n; if (abs(x - w / 2) > .95) pon(x, .46, (w / 2 - x) * .16, 'orilla', BORDE); }
  for (let z = 1.75, f = 0; z < d - 1.3; z += paso, f++) for (const s of [1, -1]) pon(s > 0 ? .4 : w - .4, z + (s > 0 ? 0 : .3), s * (.75 + azar(f) * .25), azar(f * 2 + s + 9) > .8 ? 'aparcado' : 'orilla', BORDE);
  for (let i = 0; i < cerca; i++) pon(w * (i + .5) / cerca + .1, d - .98, (azar(i + 40) - .5) * .4, 'acodado', AGUA - HUNDE);
  // El primero, en el centro; los demás, salteados para que nunca parezcan una fila
  return l.map((s, i) => [i ? 1 + azar(i * 3.7) : 0, s]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
}
// Tamaño para n bots: a un lado crece a lo largo; con "tope", encima del tablero, crece a lo ancho
export function medir(n, tope = 0) {
  let w = n > 26 && !tope ? GRANDE : ANCHO, d = LARGO;
  while (sitios(w, d).length < n) if (tope && w + 1.5 <= tope) w += 1.5; else d += pasoDe(w);
  return { w, d };
}

/* ---------- piedra y agua ---------- */
const hechas = {}, guarda = (n, f) => hechas[SKIN.id + n] ??= f(); // la piedra lleva su color dentro: una por skin
const talla = (f, caja, c, luz, tonos = SKIN.piedra) => { const t = new Taller(); t.añade(esculpe(f, caja, c, BLOQUE), (x, y, z, n, l) => rampa(tonos, l + luz + .05 * sin(x * 7 + 1) * sin(z * 9 + y * 5)), [.9, 0]); return t.geometria(); };
const piedra = () => guarda('sillar', () => talla((x, y, z) => { const a = abs(x) - .4, b = abs(y) - .4, c = abs(z) - .4; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - .1 + .018 * sin(x * 9 + 2) * sin(y * 8) * sin(z * 11 + 1); }, [-.7, -.7, -.7, .7, .7, .7], .07, .02));
// Caño: calavera con cuernos que vierte por la boca
const cano = () => guarda('calavera', () => {
  const p = [[.08, elip([0, .86, 0], [.44, .4, .44])], [.08, elip([0, .5, .14], [.3, .2, .3])], [.05, cono([-.3, .72, .3], [.3, .72, .3], .1, .1)], [.1, elip([0, .16, -.02], [.56, .24, .46])]];
  for (const s of [1, -1]) p.push([.05, cono([.36 * s, 1, .02], [.66 * s, 1.12, .06], .12, .08)], [.03, cono([.66 * s, 1.12, .06], [.74 * s, 1.42, .1], .08, .015)]);
  const vacia = [elip([.18, .75, .42], [.13, .13, .24]), elip([-.18, .75, .42], [.13, .13, .24]), elip([0, .58, .46], [.05, .07, .1]), elip([0, .4, .44], [.17, .09, .22])];
  return talla((x, y, z) => { let d = 9; for (const [k, f] of p) d = une(d, f(x, y, z), k); for (const f of vacia) d = -une(-d, f(x, y, z), .015); return d; }, [-.95, -.2, -.65, .95, 1.6, .75], .045, .04);
});
const pinta = g => (w, d) => {
  const r = 1, u = g.canvas.width / w; g.scale(u, u); g.beginPath(); g.roundRect(0, 0, w, d, r); g.clip(); SKIN.agua(g, w, d);
};
const lienzo = (w, h, dibuja) => { const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

export { talla, lienzo, azar };
// Una piedra suelta, para el paisaje de la skin
export const sillar = () => ({ geo: piedra(), mat: material() });

export class Poule {
  // slab: losa del tablero; salpica(p, n): gotas; letra: tipografía de los rótulos
  constructor(scene, { slab, salpica, letra }) {
    Object.assign(this, { scene, slab, salpica, letra, plazas: new Map(), visitas: new Map(), bots: new Map(), n: 0, obra: new T.Group(), sitios: [], vapor: [], t: 0 }); scene.add(this.obra);
    this.piedra = material(); this.niebla = lienzo(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, 'rgba(255,248,246,.55)'); q.addColorStop(.5, 'rgba(255,248,246,.2)'); q.addColorStop(1, 'rgba(255,248,246,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    const aro = lienzo(256, 256, g => { for (const [r, a, l] of [[62, .75, 7], [86, .4, 5], [112, .2, 4]]) { g.strokeStyle = `rgba(255,251,249,${a})`; g.lineWidth = l; g.beginPath(); g.ellipse(128, 128, r, r * .92, .3, 0, 7); g.stroke(); } });
    this.gAro = new T.PlaneGeometry(1.9, 1.9).rotateX(-PI / 2); this.mAro = new T.MeshBasicMaterial({ map: aro, transparent: true, depthWrite: false });
  }
  // Levanta el estanque con la esquina del fondo en (x, z) y sienta a todos
  coloca({ x, z, w, d, letras }) {
    const clave = [SKIN.id, x, z, w, d].join(); if (clave !== this.clave) {
      this.clave = clave; for (const m of this.obra.children) { if (m.userData.propio) { m.geometry.dispose(); m.material.map?.dispose(); } if (m.userData.propio || m.isSprite) m.material.dispose(); m.dispose?.(); } this.obra.clear(); this.obra.position.set(x, 0, z); this.w = w; this.d = d; this.sitios = sitios(w, d);
      const pon = (g, m, propio = 1) => { const o = new T.Mesh(g, m); o.userData.propio = propio; o.receiveShadow = true; this.obra.add(o); return o; };
      pon(this.slab(w + 1.15, d + 1.15, .3, 1.1), new T.MeshStandardMaterial({ color: SKIN.losaPoule, roughness: .95 })).position.set(w / 2, -.3, d / 2);
      this.agua = pon(new T.PlaneGeometry(w - .5, d - .5).rotateX(-PI / 2), SKIN.matAgua ? SKIN.matAgua(w - .5, d - .5) : new T.MeshStandardMaterial({ map: lienzo(ceil(w * 110), ceil(d * 110), g => pinta(g)(w - .5, d - .5)), roughness: .4, alphaTest: .5 })); this.agua.position.set(w / 2, AGUA, d / 2);
      if (SKIN.tanque) SKIN.tanque(pon, w, d, this.obra); else { this.muro(w, d); const c = pon(cano(), this.piedra, 0); c.castShadow = true; c.position.set(w / 2, .02, .3); c.scale.setScalar(.8);
      const caida = new T.CatmullRomCurve3([[0, .32, .3], [0, .33, .46], [0, .27, .6], [0, .08, .66]].map(p => new T.Vector3(...p))); pon(new T.TubeGeometry(caida, 10, .075, 7), new T.MeshStandardMaterial({ color: SKIN.espuma, roughness: .25 })).position.set(w / 2, 0, .3); }
      const o = pon(this.gAro, this.mAro, 0); o.position.set(w / 2, AGUA + .012, 1); o.scale.setScalar(.62); o.receiveShadow = false;
      this.vapor = Array.from({ length: Math.round(w * d / 4) }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: this.niebla, transparent: true, depthWrite: false })); s.raycast = () => {}; s.userData = { x: .8 + azar(i + 60) * (w - 1.6), z: .9 + azar(i + 80) * (d - 1.6), f: azar(i + 90) }; this.obra.add(s); return s; });
      this.cartel = pon(new T.PlaneGeometry(w + .4, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); this.cartel.receiveShadow = false; this.letras = letras; this.cuenta = -1;
    }
    this.sienta(); this.rotula();
  }
  muro(w, d) {
    const L = [], M = new T.Matrix4(), c = new T.Color(), anillo = (m, r, paso, alto, fondo, hueco) => {
      const a = w - 2 * m - 2 * r, b = d - 2 * m - 2 * r, q = PI * r / 2, P = 2 * (a + b) + 4 * q, tramo = [a, q, b, q, a, q, b, q], C = [[w - m - r, m + r], [w - m - r, d - m - r], [m + r, d - m - r], [m + r, m + r]];
      const en = s => { let i = 0; while (s > tramo[i] && i < 7) s -= tramo[i++]; const e = i >> 1, g = e * PI / 2 - PI / 2; if (i % 2) { const h = g + s / r; return [C[e][0] + r * cos(h), C[e][1] + r * sin(h), h + PI / 2]; } const [x, z] = C[(e + 3) % 4]; return [x + r * cos(g) - sin(g) * s, z + r * sin(g) + cos(g) * s, g + PI / 2]; };
      const l = []; let t = 0; while (t < P) { const p = paso * (.75 + .6 * azar(L.length + l.length + 17)); l.push(p); t += p; } let s = 0;
      for (const p of l) { const u = p * P / t, i = L.length + 1, [x, z, g] = en(s + u / 2); s += u; if (azar(i + 200) < hueco) { L.push(null); continue; } L.push([x, z, -g + (azar(i + 3) - .5) * .09, u * .98, alto * (.9 + .25 * azar(i + 5)), fondo * (.9 + .2 * azar(i + 9)), .72 + .4 * azar(i + 21)]); }
    };
    anillo(.24, 1.05, .68, BORDE + .1, .6, 0); anillo(-.2, 1.4, .68, .2, .42, .22);
    const V = L.filter(Boolean), m = new T.InstancedMesh(piedra(), this.piedra, V.length), e = new T.Euler();
    V.forEach(([x, z, g, u, h, f, k], i) => { m.setMatrixAt(i, M.compose(new T.Vector3(x, h / 2 - .1, z), new T.Quaternion().setFromEuler(e.set((azar(i) - .5) * .06, g, (azar(i + 50) - .5) * .05)), new T.Vector3(u, h, f))); m.setColorAt(i, c.setRGB(k, k * .97, k)); });
    m.castShadow = m.receiveShadow = true; this.obra.add(m);
  }
  // conocidos: Map id → identidad, como la da quien(); con "color" si trabaja sin tarea. ocupados: los id que trabajan en una tarea o están en una caja
  reparte(conocidos, ocupados, enCajas) {
    this.n = max(this.n, conocidos.size, min(1, enCajas)); this.bots = conocidos;
    for (const [id, s] of this.plazas) if (!conocidos.has(id) || ocupados.has(id)) { s.av.fuera(); this.scene.remove(s.v.g, s.aro); s.luz?.removeFromParent(); s.luz?.material.dispose(); if (s.agua) this.salpica(s.p, 7); this.plazas.delete(id); }
    for (const [id, s] of this.visitas) if (ocupados.has(id) || this.plazas.has(id) || conocidos.has(id)) this.echa(id, s);
    const usados = new Set([...this.plazas.values()].map(s => s.i));
    for (const [id, bot] of conocidos) if (!ocupados.has(id) && !this.plazas.has(id)) {
      let i = 0; while (usados.has(i)) i++; usados.add(i); const s = { i, p: new T.Vector3(), v3: new T.Vector3(), v: { g: new T.Group(), h: 0 }, aro: new T.Mesh(this.gAro, this.mAro) }; s.aro.visible = false; s.av = suelta(bot, s);
      s.av.cae = () => { s.mojado = true; if (s.fuera) return; s.aro.visible = true; this.salpica(s.p, s.agua ? 16 : 5); }; this.scene.add(s.v.g, s.aro); this.plazas.set(id, s);
    }
    if (this.clave) { this.sienta(); this.rotula(); }
  }
  // De donde sale quien no estaba en el tablero, y por donde se va: el agua, en el centro
  hondo() { const { x, z } = this.obra.position; return new T.Vector3(x + this.w / 2, AGUA - HUNDE, z + this.d * .55); }
  // Uno que acaba y no se queda: viene a pie, se mete en el agua (o donde diga p) y desaparece
  despide({ id, bot }, p = this.hondo()) { const s = { v3: new T.Vector3(), v: { g: new T.Group(), h: 0 }, p }; s.v.g.position.copy(s.p); s.av = suelta(bot, s); s.av.alias = id; s.av.estado('remojo', performance.now()); s.av.cae = () => { s.fin = 1.6; this.salpica(s.p, 16); }; this.scene.add(s.v.g); this.visitas.set(id, s); }
  echa(id, s, mudo) { s.av.fuera(mudo); s.v.g.removeFromParent(); this.visitas.delete(id); }
  // Está libre de verdad: ni trabaja ni pregunta. Con «oculta» (libres.js) no se le ve
  descansa(id, s) { return !s.color && !this.bots.get(id)?.chat?.asks; }
  sienta() {
    const enBorde = i => this.sitios[i % this.sitios.length].y === BORDE;
    for (const [id, s] of this.plazas) {
      // Quien trabaja sin tarea lo hace de pie en el borde, con su luz; los demás descansan
      const { color } = this.bots.get(id), { x, z } = this.obra.position; if (color && !enBorde(s.i)) { const usados = new Set([...this.plazas.values()].map(s => s.i)); let i = 0; while (i < this.sitios.length && (usados.has(i) || !enBorde(i))) i++; if (i < this.sitios.length) s.i = i; }
      if (color && !s.luz) { s.luz = new T.Mesh(this.gAro, new T.MeshBasicMaterial({ map: this.niebla, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.luz.scale.setScalar(1.25); s.v.g.add(s.luz); }
      const q = this.sitios[s.i % this.sitios.length]; if (s.q === q && s.color === color) continue; s.q = q; s.color = color; s.duerme = false; s.agua = q.y < 0;
      s.p.set(x + q.x, q.y, z + q.z); s.v.g.position.copy(s.p); s.v.g.rotation.y = q.giro; const k = s.agua ? 0 : .42; s.aro.position.set(s.p.x + sin(q.giro) * k, AGUA + .01, s.p.z + cos(q.giro) * k); s.aro.scale.setScalar(s.talla = s.agua ? q.gesto === 'flota' ? .95 : .75 : .42); s.av.estado(color ? 'trabaja' : q.gesto, performance.now()); if (s.luz) s.luz.position.y = .02;
    }
  }
  rotula() {
    const n = [...this.plazas.values()].filter(s => !s.color).length; if (n === this.cuenta) return; this.cuenta = n; const m = this.cartel; m.material.map?.dispose(); m.material.map = lienzo(ceil((this.w + .4) * 220), 220, g => { g.scale(2, 2); SKIN.rotulo(g, 'Libres  ' + n, 12, 55, this.letras, { letra: this.letra }); }); m.material.needsUpdate = true; m.renderOrder = 2; m.position.set(this.w / 2 + .1, SKIN.yRotulo, -1.7);
  }
  // Igual que Avatar.tick(). Siempre hay alguien moviéndose, por turnos; los demás duermen. reposo: nadie toma turno y el vapor se para
  tick(now, dt, tenue, calma, reposo) {
    const n = this.plazas.size, periodo = max(4.4, GESTO * n / (1.5 + n / 8)); let pide = Infinity; if (!reposo) this.t += dt;
    for (const [id, s] of this.plazas) {
      const fuera = !!this.oculta && this.descansa(id, s); if (fuera !== !!s.fuera) { s.fuera = fuera; s.v.g.visible = !fuera; s.aro.visible = !fuera && !!s.mojado; s.duerme = false; }
      if (fuera && s.av.acc && !s.av.nuevo && !s.av.viaje) continue; // el que vuelve andando se ve hasta que llega
      const fase = (now / 1e3 + s.i * .618 * periodo) % periodo, toca = !calma && !reposo && !s.color && fase < GESTO; s.av.vivo = toca ? suave(0, .4, fase) * suave(GESTO, GESTO - .5, fase) : 0; if (!calma && !reposo && !s.color) pide = min(pide, toca ? 66 : (periodo - fase) * 1e3);
      s.v.g.matrixWorldAutoUpdate = toca || !s.duerme || s.av.recien || s.av.hechizo || s.tenue !== tenue; if (!s.v.g.matrixWorldAutoUpdate) continue;
      const n = s.av.tick(now, s, tenue, calma); if (s.luz) s.luz.visible = !!s.color && !s.av.viaje; s.tenue = tenue; s.duerme = n === Infinity; pide = min(pide, n); if (toca && s.aro.visible) s.aro.scale.setScalar(s.talla * (1 + .22 * s.av.vivo * (1 + sin(now / 210))));
    }
    for (const [id, s] of this.visitas) { if (s.fin) { s.fin -= dt; s.v.g.position.y -= dt * .9; } if (s.fin < 0 || calma) { this.echa(id, s, true); continue; } pide = 0; s.av.tick(now, s, tenue, calma); }
    for (const s of this.vapor) { const u = s.userData, q = (this.t * .09 + u.f) % 1; s.position.set(u.x + .3 * sin(q * 5 + u.f * 9), AGUA + .25 + q * 1.1, u.z - q * .4); s.scale.setScalar(.9 + q * 1.3); s.material.opacity = SKIN.vapor * sin(PI * q); }
    return pide;
  }
  // El bot bajo el puntero, si hay alguno
  quien(rayo) { for (const [id, s] of this.plazas) if (!s.fuera && rayo.distanceSqToPoint(s.aro.position.clone().setY(.55)) < .3) return this.bots.get(id); }
}
