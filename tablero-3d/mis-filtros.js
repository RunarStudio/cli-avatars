// «Mis filtros», en «Vista»: guardar con un nombre lo que hay puesto y volver a ponerlo. Los guarda el servidor (filtros-guardados.js).
import {telefono} from './movil.js';
import {icono} from './franja.js';
import {solo} from './solo.js';
const TOPE=12;

export function crearMisFiltros({esc,post,estado,say,vista,filtros,nombra,pon,camara}){
  const lista=()=>estado().filtros||[],puesto=x=>x.q===filtros().texto&&[...x.l].sort().join()===filtros().puestos.sort().join();
  let nombre='',con=false,antes; // lo escrito a medias, y el que se está cambiando
  const campo=(boton,otro='')=>`<form data-fg><input aria-label="Nombre del filtro" data-k="nombre" maxlength="40" placeholder="Nombre" autocomplete="off" value="${esc(nombre)}"><button data-guarda>${boton}</button>${otro}</form>`;
  function html(){const l=lista(),hay=filtros().hay;if(solo.si&&!l.length)return'';
    return'<h3>Mis filtros</h3>'+(l.length?`<ul>${l.map((x,i)=>x.n===antes?`<li>${campo('Cambiar','<button type="button" data-cancela>Cancelar</button>')}</li>`:`<li><button class="nom" data-k="fg${i}" data-pon="${i}" aria-pressed="${puesto(x)}">${esc(x.n)}<small>${esc([...x.l.map(nombra),x.q&&'«'+x.q+'»',x.v&&'cámara'].filter(Boolean).join(' + '))}</small></button><button data-fg data-cambia="${i}" aria-label="Cambiar el nombre de «${esc(x.n)}»" title="Cambiar el nombre">${icono('lapiz')}</button><button data-fg data-quita-f="${i}" aria-label="Borrar «${esc(x.n)}»" title="Borrar">✕</button></li>`).join('')}</ul>`:'')+
      (antes!==undefined||l.some(puesto)?'':!hay?`<p data-fg>Filtra o busca algo, y aquí podrás guardarlo con un nombre.</p>`:l.length>=TOPE?`<p data-fg>Tienes ${TOPE}, el máximo. Borra uno para guardar otro.</p>`:`<p data-fg>Guarda lo que tienes puesto ahora:</p>${campo('Guardar')}${camara()?`<label class="inter" data-fg><input type="checkbox" role="switch" data-k="con-camara"${con?' checked':''}>Con la cámara como está ahora</label>`:''}`)}
  async function guarda(x,dice){document.activeElement?.blur();try{estado().filtros=(await post('/api/filtro',x)).filtros;nombre='';con=false;antes=undefined;say(dice,[],4000)}catch(e){say(`No se guardó: ${e.message}.`,[],8000)}vista.pinta()}
  const escribe=()=>document.querySelector('#mi-filtros input')?.focus();
  vista.suma('mi-filtros',{html,escribe(e){if(e.type==='checkbox')con=e.checked;else nombre=e.value},clic({dataset:b}){const l=lista();
    if(b.pon){pon(l[b.pon]);if(telefono())vista.cierra()}
    if(b.cambia){antes=nombre=l[b.cambia].n;vista.pinta();escribe()}
    if('cancela'in b){antes=undefined;nombre='';vista.pinta()}
    if(b.quitaF){const x=l[b.quitaF];guarda({antes:x.n},`Borrado: «${x.n}».`)}}});
  document.querySelector('#mi-filtros').addEventListener('submit',e=>{e.preventDefault();const n=nombre.trim(),f=filtros();if(!n)return escribe();
    if(antes!==undefined)guarda({antes,n},`Ahora se llama «${n}».`);else guarda({n,l:f.puestos,q:f.texto,...(con&&{v:camara()})},`Guardado: «${n}». Lo tienes en «Vista».`)});
}
