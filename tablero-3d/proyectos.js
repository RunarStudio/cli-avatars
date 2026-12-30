// Los proyectos: su recuento en «Ajustes» y el filtro de cada uno. Un proyecto es el campo «proyecto» de la nota, sin mirar tildes ni mayúsculas. La prueba proyectos.test.js.
import {llano} from './filtros.js';
import {htmlProyecto} from './distintivos.js';

// Los que hay, con más abiertas primero; al final, las que no tienen (k vacía)
export function porProyecto(tareas){const m=new Map();
  for(const t of tareas){const p=t.proyecto||'',k=llano(p),x=m.get(k)||m.set(k,{k,p,abiertas:[],hechas:[],archivadas:[]}).get(k);x[t.status!=='done'?'abiertas':t.archivada?'archivadas':'hechas'].push(t)}
  return[...m.values()].sort((a,b)=>!a.k-!b.k||b.abiertas.length-a.abiertas.length||a.p.localeCompare(b.p,'es'))}
const n=(l,una,varias)=>l.length+' '+(l.length===1?una:varias);
export const cuantas=x=>[n(x.abiertas,'abierta','abiertas'),n(x.hechas,'hecha','hechas'),x.archivadas.length&&n(x.archivadas,'archivada','archivadas')].filter(Boolean).join(' · ');

export function crearProyectos({esc,FIL,todas,filtros,ajustes}){
  const $=s=>document.querySelector(s);
  // Cada uno es un filtro más; dos a la vez no: uno quita al otro
  const apunta=()=>{for(const{k,p}of porProyecto(todas()))if(k)FIL['p:'+k]=['«'+p+'»',t=>llano(t.proyecto||'')===k,'proyecto']};
  function pinta(){const l=porProyecto(todas());
    $('#proyectos ul').innerHTML=l.map(x=>`<li><button data-proy="${esc(x.k)}">${x.k?htmlProyecto(x.p,esc):'Sin proyecto'}<small>${cuantas(x)}</small></button></li>`).join('');
    $('#proyectos p').textContent=l.some(x=>x.k)?'Toca uno y el tablero deja solo sus tareas.':'Ponle un proyecto a una tarea, en «Editar», y aquí verás cuántas tiene cada uno.'}
  const parte={html:'<section id="proyectos"><h3>Proyectos</h3><ul></ul><p class="pc" role="status"></p></section>',alAbrir:pinta,
    lista(){$('#proyectos').onclick=e=>{const b=e.target.closest('[data-proy]');if(!b)return;ajustes().cerrar();filtros().pon([b.dataset.proy?'p:'+b.dataset.proy:'sin-proy'],'')}}};
  return{parte,apunta};
}
