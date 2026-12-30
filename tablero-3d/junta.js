// «Tablero y lista»: en una pantalla ancha, los dos a la vez. Es la lista de siempre al lado del 3D: mismos filtros, misma tarea abierta.
import {MOVIL} from './movil.js';
const $=s=>document.querySelector(s),d=document.documentElement;
export function crearJunta({store,vista,lista,sel}){
  const ancha=matchMedia('(min-width:1200px)'),tinte=document.head.appendChild(document.createElement('style'));let quiere=!MOVIL&&!!store.get('junta',false);
  // Con la lista a pantalla completa, o en una ventana estrecha, espera
  function mira(){const si=quiere&&ancha.matches&&!lista.si;d.classList.toggle('junta',si);lista.al_lado(si)}
  // La abierta, marcada en su tarjeta y a la vista
  function marca(){const f=sel();tinte.textContent=f?`.junta #lista .tar[data-f="${CSS.escape(f)}"]{box-shadow:inset 0 0 0 3px var(--rose)}`:'';if(f&&d.classList.contains('junta'))[...document.querySelectorAll('#lista .tar')].find(e=>e.dataset.f===f)?.scrollIntoView({block:'nearest'})}
  ancha.addEventListener('change',()=>{mira();vista.pinta()});
  if(!MOVIL)vista.suma('mi-junta',{html:()=>ancha.matches&&!lista.si?`<h3>Tablero y lista</h3><label class="inter"><input type="checkbox" role="switch" data-k="junta"${quiere?' checked':''}>Ver la lista al lado del 3D</label><p>Con los mismos filtros. La tarea que abras en uno se marca en el otro.</p>`:'',
    clic(){},escribe(e){quiere=e.checked;store.set('junta',quiere);mira();marca();vista.pinta()}});
  return{mira,marca,get si(){return d.classList.contains('junta')}}}
