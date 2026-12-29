// Mover varias tareas de una vez, y deshacerlo de una vez. Sin página: escribe(t,set,nota,era) guarda una y dice si pudo; nota.apunta recibe lo de antes.
// El motivo de aparcar se quita en la misma escritura, para que vuelva con el mismo «Deshacer».
import * as orden from './orden.js';

// slot: lo que dice acomodo(), o nada si la zona no lleva sitio. cambia(t): lo que hay que guardar en ella; vacío si solo cambia de sitio
export async function mueve(l,slot,{slots,cambia,escribe}){
  const van=slot?.van||{},eran=Object.fromEntries(l.map(t=>[t.file,slots[t.file]])),sets=l.map(t=>{const s=cambia(t);return[t,t.aparque&&s.status?{...s,aparque:''}:s]}),solas=sets.filter(([,s])=>!Object.keys(s).length).map(([t])=>t.file).filter(f=>van[f]&&(van[f].i!==eran[f]?.i||van[f].c!==eran[f]?.c));
  const era=orden.pon(slots,{...slot?.corren,...Object.fromEntries(solas.map(f=>[f,van[f]]))}),varias=[],mal=[];
  for(const[t,set]of sets){if(!Object.keys(set).length)continue;const f=t.file,nota={apunta(x){nota.prev=x},falla(x){nota.por=x}};if(van[f])slots[f]=van[f];
    if(await escribe(t,set,nota,eran[f]))varias.push({file:f,set:nota.prev,was:eran[f]});else{slots[f]=eran[f];mal.push({file:f,titulo:t.title,por:nota.por})}}
  if(!varias.length&&!solas.length)orden.vuelve(slots,era);
  return{varias,orden:era,mal,n:varias.length+solas.length}}

// Los sitios se ponen otra vez al final: mientras vuelven, el tablero puede haber movido alguno
export async function deshace(u,{slots,tarea,escribe}){const mal=[],bien=[];
  for(const x of u.varias){const t=tarea(x.file);if(!t){mal.push({titulo:x.file.slice(0,-3),por:'la nota ya no existe'});continue}const hoy=slots[t.file],nota={falla(y){nota.por=y}};slots[t.file]=x.was;if(await escribe(t,x.set,nota,hoy))bien.push([t.file,x.was]);else{slots[t.file]=hoy;mal.push({titulo:t.title,por:nota.por})}}
  for(const[f,s]of bien)if(s)slots[f]=s;orden.vuelve(slots,u.orden);return mal}
