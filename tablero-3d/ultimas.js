// La tira de abajo: lo último que hiciste y «Deshacer»; al pulsarla, las cinco últimas. Sale de la pila de «Deshacer»: no guarda nada y al recargar se vacía.
export const CUANTAS=5;
const ZONA={done:'Hecha',parked:'Aparcada'};
const CAMPOS=[['iteraciones','Hecha esta vez'],['archivada',t=>t.archivada?'Archivada':'Sale del archivo'],['status,toca',(t,z,set)=>z.id==='wait'&&!('status'in set)?'Depende de '+z.toca:ZONA[z.id]||`Pasa a «${z.t}»`],['priority',(t,z)=>'Prioridad '+z.pr.toLowerCase()],['next','Siguiente paso'],['pregunta','Pregunta cerrada'],['fijada',t=>t.fijada?'Fijada':'Sin fijar'],['permanente,repite,weekdays,times_per_week,every_n_days','Cada cuánto toca'],['due','Fecha'],['etiquetas','Etiquetas'],['espera','A qué espera'],['refs,archivos','Enlaces y archivos'],['equipo,chat,ia,ia_bot,ia_desde,puente','Quién la trabaja']];
// Qué se hizo, dicho en dos palabras. u: entrada de la pila, recién puesta; t: la tarea como queda; z: {id,t,toca,pr} de su zona y prioridad
export function dice(u,t,z={}){
  if(u.avatares)return u.avatares.length>1?'Avatares cambiados':'Avatar cambiado';if(u.lote)return'Archivadas';if(u.varias)return u.n>1?u.n+' tareas movidas':'Tarea movida';if(u.papelera)return'A la papelera';if(u.copia)return'Duplicada';if(u.titulo)return'Otro nombre';if(u.vuelta)return'Vuelve a una versión de antes';if(u.text)return'Nota guardada';if(u.orden&&!u.set)return'Cambia de sitio';
  const c=t&&CAMPOS.find(([k])=>k.split(',').some(k=>k in(u.set||{})))?.[1];return typeof c==='function'?c(t,z,u.set):c||'Guardada'}
// Las últimas, la más nueva primero: solo esa se puede deshacer, como hace la pila
export const ultimas=(pila,nombre,n=CUANTAS)=>pila.slice(-n).reverse().map((u,i)=>({que:u.que||'Guardada',hora:u.hora,t:u.file?nombre(u.file):'',deshace:!i}));

export function crearUltimas({pila,tarea,zona,nombre,esc,deshace}){let abierta=false,visto='';
  document.querySelector('#ir').insertAdjacentHTML('beforebegin','<section id="ultimas" aria-label="Últimas acciones" hidden></section>');const el=document.querySelector('#ultimas'),pie=document.querySelector('#legend');
  new ResizeObserver(()=>el.style.setProperty('--pie',pie.offsetHeight?pie.offsetHeight+20+'px':'58px')).observe(pie);
  const linea=x=>`<b>${esc(x.que)}</b>${x.t?` <span>${esc(x.t)}</span>`:''}`,h=t=>new Date(t).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
  function pinta(){const l=ultimas(pila,nombre),x=l[0];if(l.length<2)abierta=false;
    const html=!x?'':`${abierta?`<ol id="ultimas-l">${l.slice(1).reverse().map(x=>`<li><time>${h(x.hora)}</time><p>${linea(x)}</p></li>`).join('')}</ol>`:''}<div><button data-abre aria-expanded="${abierta}"${l.length<2?' disabled':''} title="${esc(x.que+(x.t?': '+x.t:''))}"><p>${linea(x)}</p>${l.length>1?'<i></i>':''}</button><button data-deshace>Deshacer</button></div>`;
    if(html===visto)return;visto=html;el.hidden=!x;el.innerHTML=html}
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if('deshace'in b.dataset)return deshace();abierta=!abierta;pinta();el.querySelector('[data-abre]').focus()};
  return{pinta,apunta(u,entra){if(entra){u.que=dice(u,tarea(u.file),zona(tarea(u.file)));u.hora=Date.now()}pinta()}}}
