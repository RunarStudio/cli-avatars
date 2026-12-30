// La marca de «te toca a ti»: un cartel con su punta. En la página, «TÚ» si es su turno, «?» si le preguntan y un reloj si es un recordatorio. Sobre la caja 3D y en el minimapa no va el «TÚ». Quién la lleva lo dice turno.js.
import * as T from 'three';
const FORMA='M6 1h16a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-4.5L14 25l-3.5-7H6a5 5 0 0 1-5-5V6a5 5 0 0 1 5-5z',MARFIL='#fff4d6',TINTA='#17120b',LETRA='Bahnschrift,"DIN Alternate","Segoe UI",sans-serif',RELOJ='M14 4.2a5.3 5.3 0 1 0 .01 0M14 6.6v3.1l2.2 1.5',que=por=>por==='pregunta'?'?':'TÚ';
// Marfil y tinta en todas las skins: ni una IA, ni un piso, ni la chincheta usan esos colores
export const marca=por=>`<svg class="tu ${por}" viewBox="0 0 28 26" aria-hidden="true"><path d="${FORMA}"/>${por==='recuerdo'?`<path class="reloj" d="${RELOJ}"/>`:`<text x="14" y="${por==='pregunta'?15.5:14.3}" text-anchor="middle">${que(por)}</text>`}</svg>`;
function dibuja(g,por,letra=true){const p=new Path2D(FORMA),llena=por!=='turno';g.lineJoin='round';g.strokeStyle=TINTA;g.lineWidth=5;g.stroke(p);g.fillStyle=llena?MARFIL:TINTA;g.fill(p);g.strokeStyle=MARFIL;g.lineWidth=llena?1:2.4;g.stroke(p);
  if(letra&&por==='recuerdo'){g.strokeStyle=TINTA;g.lineWidth=2;g.lineCap='round';g.stroke(new Path2D(RELOJ))}else if(letra){g.fillStyle=llena?TINTA:MARFIL;g.textAlign='center';g.textBaseline='middle';g.font=`800 ${llena?19:13.5}px ${LETRA}`;g.fillText(que(por),14,llena?10.4:10.2)}}
const ALTO={turno:.9,pregunta:1.15,recuerdo:1.15},MINIMO={turno:22,pregunta:27,recuerdo:27},telas={}; // unidades del tablero; píxeles en pantalla cuando se mira de lejos
function tela(por){return telas[por]??=(()=>{const c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=256;g.scale(8,8);g.translate(2,3);dibuja(g,por);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})()}
// Mira siempre a la cámara y se dibuja sobre todo lo demás. Está quieta, salvo cuando llega una pregunta (signo.js)
export function cartel(por,k=1){const s=new T.Sprite(new T.SpriteMaterial({map:tela(por),depthTest:false,transparent:true}));s.center.set(.5,.1);s.renderOrder=6;
  s.userData.mide=(unidad,tenue,velo=1)=>{s.scale.setScalar(Math.min(1.9,Math.max(k,MINIMO[por]/(ALTO[por]*unidad)))*ALTO[por]*1.25);s.material.opacity=(tenue?.25:1)*velo};return s}
// En el minimapa, con la punta en x,y. px: su alto
export function enMapa(g,por,x,y,px,k){const e=px/k/26;g.save();g.translate(x-14*e,y-25*e);g.scale(e,e);dibuja(g,por,false);g.restore()}
