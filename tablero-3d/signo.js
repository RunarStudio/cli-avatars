// El «?» de una pregunta recién llegada sube y baja una vez. En «suaves» aparece poco a poco, sin moverse.
import {mov} from './movimiento.js';
const DURA=1e3;
// Un paso, después de mide(). Devuelve si sigue
export function alza(b,now){const tu=b.v.tu,s=Math.max(0,now-b.salto)/DURA;if(!b.salto)return false;const fin=s>=1||mov.quieto;if(fin)b.salto=0;if(!tu)return!fin;tu.userData.y??=tu.position.y;
  tu.position.y=tu.userData.y+(fin||mov.suave?0:.75*tu.scale.y*Math.sin(Math.PI*s)**2);if(mov.suave&&!fin)tu.material.opacity*=Math.min(1,s*2.5);return!fin}
