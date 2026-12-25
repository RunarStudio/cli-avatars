// Antes de pasar una tarea a «Hecho»: si le quedan casillas o una IA está en ella, se pregunta. Sin motivo no hay pregunta.
import {cuenta} from './casillas.js';

export function motivo(t,ias){const{hechas,total}=cuenta(t.body),n=total-hechas,l=[n&&(n===1?'queda 1 casilla sin marcar':`quedan ${n} casillas sin marcar`),ias.length&&`${ias.join(', ').replace(/, (\w+)$/,' y $1')} ${ias.length>1?'están':'está'} trabajando en ella`].filter(Boolean).join(' y ');
  return{n,ias,frase:l&&l[0].toUpperCase()+l.slice(1)+'.'}}
export const peor=(a,b)=>b.n>a.n||b.ias.some(i=>!a.ias.includes(i));

export function crearCierre({esc,tarea,ias,load,say}){
  document.body.insertAdjacentHTML('beforeend','<dialog id="cerrar" aria-labelledby="cerrar-t" aria-describedby="cerrar-p"></dialog>');const d=document.querySelector('#cerrar');
  const pregunta=(t,m,otra)=>new Promise(si=>{d.innerHTML=`<h2 id="cerrar-t">¿Pasar «${esc(t.title)}» a Hecho?</h2><p id="cerrar-p">${otra?'Acaba de cambiar. ':''}${esc(m.frase)}</p><div class="row"><button class="main" value="si">Pasar a Hecho</button><button value="" autofocus>Cancelar</button></div>`;
    d.returnValue='';d.onclick=e=>{const b=e.target.closest('button');if(b)d.close(b.value)};d.onclose=()=>si(d.returnValue==='si');d.showModal()});
  // La tarea tal como está al confirmar, o nada si no se pasa
  return async t=>{const f=t.file;let m=motivo(t,ias(t)),otra=false;if(!m.frase)return t;
    for(;;){if(!await pregunta(t,m,otra))return null;await load();t=tarea(f);if(!t||t.status==='done'){say(t?'Ya estaba en «Hecho».':'La nota ya no existe.',[],6000);return null}
      const n=motivo(t,ias(t));if(!peor(m,n))return t;m=n;otra=true}}
}
