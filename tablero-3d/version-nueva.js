// La franja «Hay una versión nueva»: esta pestaña es de antes que los archivos que ya sirve el tablero. Nunca recarga sola.
// Si lo que ha cambiado es el servidor, recargar no basta, y puede dejar la página a medias: dice que hay que reiniciarlo.
import {solo} from './solo.js';
import {MOVIL} from './movil.js';
const $=s=>document.querySelector(s),mia=document.documentElement.dataset.pagina;

export function crearVersionNueva({estado,aMedias,reinicia}){
  $('header').insertAdjacentHTML('afterbegin','<div id="nueva" hidden><span role="status"></span><button class="main"></button><button class="luego" aria-label="Ahora no" title="Ahora no">✕</button></div>');
  const el=$('#nueva'),[txt,ir,no]=el.children;let vista='',dejada='',muestra=false;
  function mira(){const s=estado(),c=muestra||!mia||!s.pagina?'':s.reinicia?'servidor '+s.pagina:s.pagina!==mia?s.pagina:'';
    el.hidden=!muestra&&(!c||c===dejada);if(el.hidden){vista=txt.textContent='';return}if(vista===(c||'muestra'))return;vista=c||'muestra';
    const pc=c.startsWith('servidor'),a_mano=pc&&solo.si;ir.hidden=a_mano;ir.textContent=pc?'Ir a Ajustes':'Recargar';
    txt.textContent=!pc?'Hay una versión nueva del tablero.':a_mano?`Hay una versión nueva. ${MOVIL?'En tu PC, cierra':'Cierra'} la ventana del tablero y ábrelo otra vez.`:'Hay una versión nueva, y el tablero tiene que reiniciarse. En Ajustes, «Buscar actualizaciones».'}
  ir.onclick=()=>{if(muestra)return;if(estado().reinicia)return reinicia();const m=aMedias();if(m)txt.textContent=`Antes de recargar, ${m}.`;else location.reload()};
  no.onclick=()=>{dejada=vista;mira()};
  return{mira,ensena(si){if(muestra!==si){muestra=si;mira()}}}; // para el recorrido
}
