// «+ Del mismo proyecto»: una tarea nueva que solo toma el proyecto de la abierta. El diálogo lo dice, y ahí se quita.
import {htmlProyecto} from './distintivos.js';
export function crearNuevaProyecto({esc}){
  const h=document.querySelector('#dlg h2');h.insertAdjacentHTML('afterend','<p id="nproy" hidden></p>');const p=h.nextElementSibling;let va='';
  const pon=(n='')=>{va=n;p.hidden=!n;p.innerHTML=n?`Proyecto ${htmlProyecto(n,esc)}<button type="button" aria-label="Quitar el proyecto «${esc(n)}»" title="Quitar">✕</button>`:''};
  p.onclick=e=>{if(e.target.closest('button')){pon();document.querySelector('#ntitle').focus()}};
  return{pon,get va(){return va}};
}
