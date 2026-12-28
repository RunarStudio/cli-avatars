// El brillo de quien trabaja y el de quien lo deja, que no se corta: se va apagando mientras sube el de quien siga.
import {APAGA} from './movimiento.js';
const CORTO=400; // quien se va a otra tarea se lleva su luz
export function olvida(b){if(!b.va)return;for(const o of[b.va.halo,b.va.rim]){o.removeFromParent();o.material.dispose()}b.va=null}
// Antes de rehacer una caja: si en "quedan" falta alguna IA de las que brillaban, guarda su brillo para que se apague
export function guarda(b,quedan,now){const{glow,who}=b.v;if(!glow||who.every(ia=>quedan.includes(ia)))return;olvida(b);b.va={...glow,t:now,dura:APAGA};b.v.glow=null;Object.assign(glow.rim.material,{transparent:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,needsUpdate:true});glow.rim.raycast=()=>{}}
// Lo guardado pasa a la caja nueva. Sin avatar que espere, se apaga antes
export function cuelga(b){if(!b.va)return;b.v.g.add(b.va.halo);b.v.cima.add(b.va.rim);b.va.rim.position.y=b.v.canto}
export function acorta(b){if(b.va)b.va.dura=b.avs.some(a=>a.adios)?APAGA:CORTO}
// Un paso. Devuelve si algo se está apagando
export function brilla(b,now,luce){const va=b.va,k=va?Math.min(1,Math.max(0,now-va.t)/va.dura):1,velo=b.velo??1,pon=(gl,a)=>{const m=gl.halo.material;m.opacity=1;luce(gl);m.opacity*=a};
  if(b.v.glow)pon(b.v.glow,k*velo);if(!va)return false;pon(va,(1-k)*velo);va.rim.material.opacity=(1-k)*velo;if(k===1)olvida(b);return true}
