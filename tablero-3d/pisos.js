// El piso nuevo de una caja que gana contexto crece desde abajo, y lo que hay encima sube con él.
import {mov} from './movimiento.js';
const DURA=700,suave=q=>q*q*(3-2*q);
// Tras rehacer la caja. Solo si las notas o los chats dicen que hay más de los que ya se le habían visto
export function cuenta(b,now){const n=b.v.pisos.length;if(b.pisos&&n>b.pisos&&mov.notas&&!mov.seco&&!mov.suave&&!mov.quieto)b.crece={t:now,de:b.pisos};else if(n!==b.pisos)b.crece=null;b.pisos=n}
// Un paso. Devuelve si sigue
export function crece(b,now,alto){const c=b.crece;if(!c)return false;const s=mov.suave||mov.quieto?1:Math.min(1,Math.max(0,now-c.t)/DURA),k=suave(s),nuevos=b.v.pisos.slice(c.de);
  nuevos.forEach((m,i)=>{m.position.y=(c.de+i*k)*alto;m.scale.y=Math.max(.001,k)});b.v.cima.position.y=-nuevos.length*alto*(1-k);if(s<1)return true;b.crece=null;return false}
