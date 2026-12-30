// Antes de pasar una tarea a «Hecho»: si le quedan casillas o subtareas, o una IA está en ella, se pregunta. Sin motivo no hay pregunta.
import {cuenta} from './casillas.js';

export function motivo(t,ias,s=0){const{hechas,total}=cuenta(t.body),n=total-hechas,l=[n&&(n===1?'queda 1 casilla sin marcar':`quedan ${n} casillas sin marcar`),s&&(s===1?'queda 1 subtarea abierta':`quedan ${s} subtareas abiertas`),ias.length&&`${ias.join(', ').replace(/, (\w+)$/,' y $1')} ${ias.length>1?'están':'está'} trabajando en ella`].filter(Boolean);if(l.length>2)l.splice(0,2,l[0]+', '+l[1]);const f=l.join(' y ');
  return{n,s,ias,frase:f&&f[0].toUpperCase()+f.slice(1)+'.'}}
export const peor=(a,b)=>b.n>a.n||b.s>a.s||b.ias.some(i=>!a.ias.includes(i));

export function crearCierre({esc,tarea,ias,hijas,load,say}){
  document.body.insertAdjacentHTML('beforeend','<dialog id="cerrar" aria-labelledby="cerrar-t" aria-describedby="cerrar-p"></dialog>');const d=document.querySelector('#cerrar');
  // l: [[tarea,motivo]…] las que tienen motivo, de n que van
  const pregunta=(l,n,otra)=>new Promise(si=>{const ya=otra?'Acaba de cambiar. ':'';d.innerHTML=`<h2 id="cerrar-t">¿Pasar ${n>1?n+' tareas':`«${esc(l[0][0].title)}»`} a Hecho?</h2>${n>1?`<div id="cerrar-p">${ya&&`<p>${ya}</p>`}<ul>${l.map(([t,m])=>`<li><b>${esc(t.title)}</b> ${esc(m.frase)}</li>`).join('')}</ul></div>`:`<p id="cerrar-p">${ya}${esc(l[0][1].frase)}</p>`}<div class="row"><button class="main" value="si">Pasar a Hecho</button><button value="" autofocus>Cancelar</button></div>`;
    d.returnValue='';d.onclick=e=>{const b=e.target.closest('button');if(b)d.close(b.value)};d.onclose=()=>si(d.returnValue==='si');d.showModal()});
  // Las tareas tal como están al confirmar, con una sola pregunta para todas, o nada si no se pasan
  return async l=>{const de=t=>[t,motivo(t,ias(t),hijas(t).filter(h=>!l.some(x=>x.file===h.file)).length)];let p=l.map(de),otra=false;
    for(;;){const con=p.filter(([,m])=>m.frase);if(!con.length)return p.map(([t])=>t);if(!await pregunta(con,p.length,otra))return null;await load();
      const hoy=p.map(([t,m])=>[tarea(t.file),m]).filter(([t])=>t&&t.status!=='done');if(!hoy.length){say(tarea(p[0][0].file)?'Ya estaba en «Hecho».':'La nota ya no existe.',[],6000);return null}
      p=hoy.map(([t])=>de(t));if(!p.some(([,m],i)=>peor(hoy[i][1],m)))return p.map(([t])=>t);otra=true}}
}
