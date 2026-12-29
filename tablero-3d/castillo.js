// El castillo de arena: una torre en espiral, como una caracola, entre murallas que la marea ya se está llevando por una esquina.
import * as T from 'three';
import { azar, junta, malla, cubo, cil, en } from './forja.js';
import { SUELO, LUZ, arena, madera, pintada, estrella, venera, siembra } from './orilla.js';
const { min, max, sin, cos, PI, floor, round, hypot } = Math;
const SECA = '#e0b873', MEDIA = '#cfa35f', HONDA = '#4a2f18', CLARA = '#edca8a';

// La torre: una rampa que sube girando, con su muro por fuera y otro más alto por dentro
function espiral(R0, H, vueltas, sube = .0) {
  const n = 44, K = round(n * vueltas), P = [], N = [], C = [], c = new T.Color(), claro = new T.Color(CLARA), medio = new T.Color(SECA), hondo = new T.Color('#b98a4c');
  const R = i => max(.42, R0 * (1 - .84 * (max(0, i) / K) ** .92)) * (1 + .012 * sin(i * 2.3)), Y = i => i < 0 ? sube : sube + .55 + (H - .55) * (i / K) ** .96, A = i => i / n * 2 * PI + 1.1;
  const q = (v, nn, k) => { for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...v[j]); N.push(...nn[j]); C.push(k[j].r, k[j].g, k[j].b); } }, p = (r, a, y) => [sin(a) * r, y, cos(a) * r], tono = (y0, i) => c.copy(medio).multiplyScalar(.92 + .14 * azar(i, 3)).clone();
  for (let i = 0; i < K; i++) {
    const a = A(i), b = A(i + 1), r = R(i), s = R(i + 1), y = Y(i), z = Y(i + 1), ya = Y(i - n), yb = Y(i + 1 - n), r1 = i + n < K ? R(i + n) : 0, s1 = i + 1 + n < K ? R(i + 1 + n) : 0, na = [sin(a) * .97, .24, cos(a) * .97], nb = [sin(b) * .97, .24, cos(b) * .97], u = [0, 1, 0], t = 1.07;
    const k = tono(y, i), k2 = tono(y, i + 1), o = hondo.clone().multiplyScalar(.80); q([p(r * t, a, ya), p(s * t, b, yb), p(s, b, z), p(r, a, y)], [na, nb, nb, na], [o, o, k2, k]); // el muro
    q([p(r, a, y), p(s, b, z), p(s1, b, z), p(r1, a, y)], [u, u, u, u], [claro, claro, medio, medio]); // la rampa
  }
  return { geo: malla({ position: P, normal: N, color: C }), R, Y, A, K, n };
}
// Un tejado de cucurucho: alero volado, hiladas de tejas marcadas a dedo y una bola en la punta
function cucurucho(r, h, s) {
  const per = [[r * .86, 0], [r * 1.12, .02]], n = max(4, round(h / .17)); for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, q = w => r * 1.12 * (1 - w) ** 1.12 + .03; per.push([q(u), .06 + u * h], [q(v) + .035 * (1 - v), .04 + v * h]); }
  per.push([.075, h + .06], [.085, h + .12], [.05, h + .18], [0, h + .20]); const g = new T.LatheGeometry(per.map(q => new T.Vector2(...q)), 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)); p.setX(i, p.getX(i) * (1 + .02 * sin(a * 5 + s)) + .04 * sin(s) * y); p.setY(i, y + .02 * sin(a * 3 + s * 2)); } g.computeVertexNormals(); return g;
}
const arco = (w, h) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, PI, 0, true); s.lineTo(w / 2, 0); return new T.ShapeGeometry(s, 7); };
// Torre redonda: pie ancho, cornisa volada y almenas
function torre(l, x, z, r, h, s, punta) {
  const M = en(x, SUELO, z, 0, s), p = (g, c, m, k = .1) => l.push([g, c, M.clone().multiply(m), k]), per = [[r * 1.34, 0], [r * 1.16, .22], [r * 1.02, .6], [r * .95, h - .42], [r * 1.0, h - .34], [r * 1.17, h - .2], [r * 1.19, h], [r * .84, h], [r * .82, h - .12], [0, h - .10]].map(q => new T.Vector2(...q));
  p(new T.LatheGeometry(per, 22), (x, y) => y > h - .13 ? CLARA : y < .3 ? '#b98f56' : SECA, en(0, 0, 0)); const n = 9; for (let i = 0; i < n; i++) { if (azar(i, s) > .93) continue; const a = i / n * 2 * PI; p(cubo(r * .40, .24, r * .27), CLARA, en(sin(a) * r * 1.02, h + .1, cos(a) * r * 1.02, 0, a, 0, 1, .8 + .35 * azar(i, s + 2), 1)); }
  for (const a of [0, 1.35, -1.35]) p(arco(r * .30, .34), HONDA, en(sin(a - s) * (r * .965 + .015), h * .42, cos(a - s) * (r * .965 + .015), 0, a - s), 0);
  if (punta) p(cucurucho(r * .92, punta, s), (x, y) => y < .1 ? CLARA : MEDIA, en(0, h + .02, 0));
}
/* ---------- el clic: por la torre más cercana baja un hilo de arena y la banderita da un tirón. Nunca se rompe ---------- */
const CAE = { value: 9 }, TORRE = { value: new T.Vector4() }, TALLE = { value: new T.Vector2() }; let tocado = -9e9, torres = []; // torre: x, alto, z y radio arriba; talle: cuánto se ensancha al bajar y el tamaño
export function desgrana(p) { tocado = performance.now(); const lejos = ([t, s]) => hypot(t.x - p.x, t.z - p.z) - t.w - s.x * t.y, [t, s] = torres.reduce((a, b) => lejos(b) < lejos(a) ? b : a); TORRE.value.copy(t); TALLE.value.copy(s); }
function hilo() {
  const P = [], F = []; for (let i = 0; i < 900; i++) { P.push(0, 0, 0); F.push(azar(i, 61), azar(i, 62), azar(i, 63), azar(i, 64)); }
  const o = new T.Points(malla({ position: P, f: F }, { f: 4 }), new T.ShaderMaterial({ uniforms: { cae: CAE, torre: TORRE, talle: TALLE, tinte: LUZ }, vertexShader: `attribute vec4 f;uniform float cae;uniform vec4 torre;uniform vec2 talle;varying float v;
    void main(){float c=floor(f.y*3.),t=cae-f.x*1.35-c*.12,h=torre.y*.96,y=max(0.,h-1.9*t*t),q=1.-y/h,llega=sqrt(h/1.9),a=(c-1.)*.62+.10+(f.z-.5)*(.10+.34*q),r=torre.w*1.04+talle.x*(h-y)+(f.w*.10+.45*f.w*f.w*smoothstep(0.,.35,t-llega))*talle.y;v=.72+.5*f.z;
    vec3 p=vec3(torre.x+sin(a)*r,y+.05+.10*(1.-f.w)*step(llega,t),torre.z+cos(a)*r);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    gl_PointSize=t<0.||cae>3.2?0.:max(1.6,(.8+1.7*f.w)*talle.y*projectionMatrix[1][1]*15./gl_Position.w)*(1.-smoothstep(2.6,3.2,cae));}`, fragmentShader: 'uniform vec3 tinte;varying float v;void main(){if(v<0.||length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(vec3(.80,.50,.19)*v*tinte,1.);\n#include <colorspace_fragment>\n}' }));
  o.frustumCulled = false; o.raycast = () => {}; o.onBeforeRender = () => { CAE.value = min(9, (performance.now() - tocado) / 1e3); }; return o;
}
// k: el tamaño. Devuelve lo que recibe el clic
export function castillo(g, x, z, k = 1) {
  const l = [], palos = [], R = 3.05, A = [-2.45, -1.32, -.33, .33, 1.32, 2.45], H = [1.35, 1.55, 1.5, 1.5, .62, 1.35], pos = A.map(a => [sin(a) * R, cos(a) * R * .96]);
  // El zócalo: un montón que se desparrama
  { const m = new T.CylinderGeometry(3.72, 4.25, .3, 64, 1), p = m.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), q = 1 + .035 * sin(a * 7) + .03 * sin(a * 13 + 1); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } l.push([m, (x, y) => y > 0 ? '#e6c079' : '#b98f56', en(0, SUELO + .12, 0)]); }
  for (let i = 0; i < 70; i++) { const a = azar(i, 31) * 6.3, r = 3.35 + .75 * azar(i, 32), s = .05 + .13 * azar(i, 33) ** 2; l.push([new T.IcosahedronGeometry(s, 1), i % 2 ? SECA : MEDIA, en(sin(a) * r, SUELO + .27 + s * .2, cos(a) * r, i, i, i, 1, .65, 1)]); }
  // Murallas, con almenas; la de la esquina rota se deshace
  A.forEach((_, i) => { const j = (i + 1) % A.length, [a, b] = [pos[i], pos[j]], L = hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), n = max(2, round(L / .46)), puerta = i === 2; if (puerta) return;
    for (let q = 0; q < n * 2; q++) { const u = (q + .5) / (n * 2), roto = i === 3 ? max(0, (u - .28) / .72) : i === 4 ? max(0, (.62 - u) / .62) : 0, h = (i === 0 && u < 0 ? 1 : 1.02) * (1 - .72 * roto ** .8) + (roto ? .42 * (azar(q, 5) - .6) * min(1, roto * 3) : 0), X = a[0] + (b[0] - a[0]) * u, Z = a[1] + (b[1] - a[1]) * u; l.push([cubo(L / n / 2 + .012, h, .44 + .22 * roto), (x, y) => y > 0 ? CLARA : MEDIA, en(X, SUELO + .2 + h / 2, Z, 0, ry), .07]); if (!roto && q % 2) l.push([cubo(.25, .22, .17), CLARA, en(X - sin(ry) * -.0 + sin(ry) * 0, SUELO + .3 + h, Z, 0, ry, 0, 1, .85 + .3 * azar(q, i), 1)]); } });
  // Torres; la de la derecha, abajo, ya solo es un muñón
  pos.forEach(([X, Z], i) => { if (i === 4) return; torre(l, X, Z, i === 2 || i === 3 ? .47 : .62, H[i] + (i === 2 || i === 3 ? .25 : 0), i * 1.7 + .3, [1.15, 1.45, 0, 0, 0, 1.15][i]); });
  { const [X, Z] = pos[4]; l.push([new T.LatheGeometry([[1.02, 0], [.82, .16], [.64, .38], [.52, .62], [.34, .70], [0, .52]].map(q => new T.Vector2(...q)), 20), MEDIA, en(X, SUELO, Z, .05, 0, -.10)]); for (let i = 0; i < 26; i++) { const a = -.3 + 2.4 * azar(i, 1), r = .7 + 1.25 * azar(i, 2), s = .09 + .20 * azar(i, 3); l.push([new T.IcosahedronGeometry(s, 1), i % 2 ? MEDIA : '#b98f56', en(X + sin(a) * r * .8, SUELO + s * .35, Z + cos(a) * r * .8, i, i, i, 1, .7, 1)]); } }
  // La puerta: arco hondo, rejas de palitos y un puente de tablas
  { const Z = pos[2][1]; l.push([cubo(1.5, 1.32, .5), SECA, en(0, SUELO + .8, Z - .02)], [cubo(1.62, .14, .62), CLARA, en(0, SUELO + 1.5, Z - .02)], [arco(.80, 1.02), '#2b1a0d', en(0, SUELO + .2, Z + .24), 0]); for (const q of [-.55, -.18, .18, .55]) l.push([cubo(.23, .22, .2), CLARA, en(q, SUELO + 1.66, Z + .14)]); for (const q of [-.24, 0, .24]) palos.push([cil(.028, .03, .92, 5), '#b9a68a', en(q, SUELO + .62, Z + .27)]); palos.push([cil(.028, .03, .74, 5), '#b9a68a', en(0, SUELO + .72, Z + .285, 0, 0, PI / 2)]);
    for (let i = 0; i < 9; i++) palos.push([cubo(1.02 - .10 * azar(i, 4), .06, .19), ['#c9b590', '#b6a07c', '#d6c5a4'][i % 3], en((azar(i, 5) - .5) * .08, SUELO + .235 - .018 * i, Z + .42 + i * .215, .03, (azar(i, 6) - .5) * .07)]); }
  // La torre en espiral
  const e = espiral(2.05, 4.3, 3.55, SUELO + .2), cz = -.25, top = e.Y(e.K), L2 = [];
  for (let i = 3; i < e.K - 6; i += 3) { const a = e.A(i), r = e.R(i) - .055; if (azar(i, 9) > .06) L2.push([cubo(.155, .17, .10), CLARA, en(sin(a) * r, e.Y(i) + .07, cz + cos(a) * r, 0, a, 0, 1, .8 + .4 * azar(i, 2), 1), .08]); }
  for (let i = 5; i < e.K - 14; i += 6) { const a = e.A(i), y1 = e.Y(i), y0 = e.Y(i - e.n), h = min(.62, (y1 - y0) * .62), r = e.R(i) * 1.036 + .012; if (cos(a) > -.55) L2.push([arco(.23, h), HONDA, en(sin(a) * r, y0 + (y1 - y0) * .16, cz + cos(a) * r, -.05, a), 0]); }
  l.push(...L2); const yt = top; l.push([new T.LatheGeometry([[.50, -.3], [.44, 0], [.40, .42], [.53, .56], [.54, .70], [.36, .70], [0, .66]].map(q => new T.Vector2(...q)), 18), SECA, en(0, yt, cz)]); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; l.push([cubo(.18, .17, .12), CLARA, en(sin(a) * .46, yt + .77, cz + cos(a) * .46, 0, a)]); }
  l.push([cucurucho(.40, 1.15, 1), MEDIA, en(0, yt + .72, cz)]);
  const M = new T.Matrix4().makeTranslation(x, 0, z).multiply(new T.Matrix4().makeScale(k, k, k)), pon = (geo, m) => { const o = new T.Mesh(geo, m); o.applyMatrix4(M); o.castShadow = o.receiveShadow = true; o.raycast = () => {}; g.add(o); return o; };
  pon(junta(l, true), arena()); pon(e.geo.translate(0, 0, cz), arena());
  palos.push([cil(.022, .03, 1.2, 6), '#cbb592', en(.02, yt + 1.95, cz)]); pon(junta(palos), madera());
  // La banderita: ondea en la gráfica
  const tela = new T.PlaneGeometry(.95, .56, 12, 4).translate(.475, 0, 0), q = tela.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) * (1 - .55 * q.getX(i) / .95)); tela.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(q.count * 3).fill(1), 3));
  const b = pon(tela, pintada({ color: '#d5261f', side: T.DoubleSide, emissive: '#7a0d0a', emissiveIntensity: .35 }, { clave: 'bandera', vert: '{float u=position.x;transformed.z+=u*.26*sin(u*6.5-reloj*5.2);transformed.y+=u*.07*sin(u*4.-reloj*3.7);float t=exp(-cae*2.4)*step(cae,3.);transformed.z+=u*u*.75*t*sin(cae*21.-u*3.);transformed.y+=u*u*.45*t*sin(cae*15.);}', uni: { cae: CAE }, cabV: 'uniform float cae;' })); b.position.set(x + .03 * k, (yt + 2.27) * k, z + cz * k); b.rotation.y = .18;
  // Emblemas: una estrella sobre la puerta y veneras en las torres
  const de = m => M.clone().multiply(m), Z = pos[2][1]; siembra(g, estrella(), [[de(en(0, SUELO + 1.42, Z + .34, PI / 2, .31, 0, .27)), '#e2683f'], [de(en(-3.55, SUELO + .28, 2.1, .1, .4, 0, .42)), '#d9583a']]);
  siembra(g, venera(), [2, 3].map(i => [de(en(pos[i][0], SUELO + 1.30, pos[i][1] + .47, PI / 2 - .05, 0, 0, .17)), '#fff1dc']));
  torres = pos.flatMap(([X, Z], i) => i === 4 ? [] : [[new T.Vector4(x + X * k, (H[i] + (i === 2 || i === 3 ? .25 : 0)) * k, z + Z * k, (i === 2 || i === 3 ? .47 : .62) * 1.17 * k), new T.Vector2(.05, k)]]); torres.push([new T.Vector4(x, yt * k, z + cz * k, .5 * k), new T.Vector2(.42, k)]); g.add(hilo());
  // Lo que recibe el clic: la silueta, sin el foso
  const toque = pon(new T.LatheGeometry([[3.75, 0], [3.7, 1.6], [2.2, 2.2], [1.1, 4.2], [.6, yt + .7], [0, yt + 2]].map(q => new T.Vector2(...q)), 14), new T.MeshBasicMaterial()); toque.visible = false; delete toque.raycast; return toque;
}
