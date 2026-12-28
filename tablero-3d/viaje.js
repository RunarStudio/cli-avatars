// Cómo cambia de sitio una caja. En «suaves» no se desplaza: se apaga donde estaba y aparece en el nuevo.
import {funde} from './fundido.js';
const SALE=200,ENTRA=260,LEJOS=1.2;
export const asoma=now=>({t:now-SALE,ya:true});
// Un paso del fundido. Devuelve si sigue
export function salta(b,to,ty,now,llevada){
  if(llevada){if(b.funde){b.funde=null;funde(b.v.g,1)}b.p.set(to.x,ty,to.z);return false}
  if(!b.funde&&Math.hypot(to.x-b.p.x,to.z-b.p.z)>LEJOS)b.funde={t:now};const f=b.funde;if(!f){b.p.set(to.x,ty,to.z);return false}
  const s=now-f.t;if(s<SALE&&!f.ya){funde(b.v.g,1-s/SALE);return true}
  if(!f.ya){f.ya=true;f.t=Math.max(f.t,now-SALE)}b.p.set(to.x,ty,to.z);const a=Math.min(1,(now-f.t-SALE)/ENTRA);funde(b.v.g,Math.max(0,a));if(a<1)return true;b.funde=null;return false}
export const entera=b=>{if(b.funde){b.funde=null;funde(b.v.g,1)}};
