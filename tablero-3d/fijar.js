// Fijar una tarea: su caja va la primera de su zona y prioridad, con una chincheta en la esquina de atrás.
import * as T from 'three';
import {SKIN} from './skins.js';
const cuando=t=>t.fijada==='1'?'9':t.fijada; // «1»: recién pulsado, el servidor aún no ha puesto la hora
// Las fijadas, por orden de llegada, antes que las demás
export const porFijada=(a,b)=>!!b.fijada-!!a.fijada||(a.fijada?cuando(a).localeCompare(cuando(b))||a.title.localeCompare(b.title,'es'):0);
// El sitio de t entre las fijadas de su zona
export const puesto=(t,zona)=>zona.filter(x=>x!==t&&x.fijada&&porFijada(x,{...t,fijada:t.fijada||'9'})<0).length;

const pieza=(r1,r2,h,y)=>new T.CylinderGeometry(r1,r2,h,20).translate(0,y,0),PIEZAS=[pieza(.2,.23,.07,.24),pieza(.105,.15,.26,.4),pieza(.24,.2,.1,.57)],AGUJA=pieza(.025,.012,.24,.1),acero=new T.MeshStandardMaterial({color:'#d9dde2',roughness:.3,metalness:.4}),tintes={};
export function chincheta(){const m=tintes[SKIN.id]??=new T.MeshStandardMaterial({color:SKIN.pin,emissive:SKIN.pin,emissiveIntensity:.35,roughness:.35}),g=new T.Group();
  for(const p of[...PIEZAS,AGUJA]){const x=new T.Mesh(p,p===AGUJA?acero:m);x.castShadow=true;g.add(x)}g.rotation.set(-.15,0,.3);return g}
export const fija=async(t,write,say)=>{const va=!t.fijada;if(await write(t,{fijada:va?'1':''}))say(va?'Fijada: va la primera de su zona, en su misma prioridad.':t.status==='done'?'Ya no está fijada: vuelve a su sitio por fecha.':'Ya no está fijada. Se queda donde está.',[],5000)};
