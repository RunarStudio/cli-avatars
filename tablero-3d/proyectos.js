// Los proyectos: su recuento en «Ajustes» y el filtro de cada uno. Un proyecto es el campo «proyecto» de la nota, sin mirar tildes ni mayúsculas. La prueba proyectos.test.js.
import {llano} from './filtros.js';
import {htmlProyecto} from './distintivos.js';
import {fichaCorta} from './indice.js';
import {copiaTexto,bajaTexto} from './seguimiento.js';

// Los que hay, con más abiertas primero; al final, las que no tienen (k vacía)
export function porProyecto(tareas){const m=new Map();
  for(const t of tareas){const p=t.proyecto||'',k=llano(p),x=m.get(k)||m.set(k,{k,p,abiertas:[],hechas:[],archivadas:[]}).get(k);x[t.status!=='done'?'abiertas':t.archivada?'archivadas':'hechas'].push(t)}
  return[...m.values()].sort((a,b)=>!a.k-!b.k||b.abiertas.length-a.abiertas.length||a.p.localeCompare(b.p,'es'))}
// Los que tienen algo abierto, y los que no. «Sin proyecto» no es uno: va siempre con los primeros
export const porAbiertas=l=>[l.filter(x=>x.abiertas.length||!x.k),l.filter(x=>!x.abiertas.length&&x.k)];
const n=(l,una,varias)=>l.length+' '+(l.length===1?una:varias);
export const cuantas=x=>[n(x.abiertas,'abierta','abiertas'),n(x.hechas,'hecha','hechas'),x.archivadas.length&&n(x.archivadas,'archivada','archivadas')].filter(Boolean).join(' · ');

// Las de uno, en texto y por columnas; lo hecho, al final. Las archivadas no van, y se dice
export function textoProyecto(x,{zonas,zona,dueño,ia}){const l=[...x.abiertas,...x.hechas],a=x.archivadas.length;
  return[(x.p||'Sin proyecto')+' ('+cuantas({...x,archivadas:[]})+')','',...Object.entries(zonas).flatMap(([z,{t:n}])=>{const s=l.filter(t=>zona(t)===z);
    return s.length?[n+' ('+s.length+')','',...s.flatMap(t=>z==='done'?['- '+t.title]:[...('- '+fichaCorta(t,{dueño,ia:ia(t)})+(t.due?'\nFecha límite: '+t.due.split('-').reverse().join('/'):'')).split('\n').map((r,i)=>i?'  '+r:r),'']),'']:[]}),
    ...(a?[a===1?'Hay 1 archivada, que no está aquí.':`Hay ${a} archivadas, que no están aquí.`,'']:[])].join('\n').replace(/\n{3,}/g,'\n\n')}

export function crearProyectos({esc,FIL,todas,filtros,ajustes,zonas,zona,dueño,ia}){
  const $=s=>document.querySelector(s);
  // Cada uno es un filtro más; dos a la vez no: uno quita al otro
  const apunta=()=>{for(const{k,p}of porProyecto(todas()))if(k)FIL['p:'+k]=['«'+p+'»',t=>llano(t.proyecto||'')===k,'proyecto']};
  function pinta(){const l=porProyecto(todas());
    const fila=x=>`<li><button data-proy="${esc(x.k)}">${x.k?htmlProyecto(x.p,esc):'Sin proyecto'}<small>${cuantas(x)}</small></button><button data-protexto="${esc(x.k)}" aria-label="Copiar como texto las tareas de ${esc(x.p||'Sin proyecto')}">Copiar</button></li>`,[abiertos,parados]=porAbiertas(l);
    $('#proyectos ul').innerHTML=abiertos.map(fila).join('');$('#proyectos ul+div').innerHTML=parados.length?`<h4>Sin ninguna tarea abierta <small>${parados.length}</small></h4><ul>${parados.map(fila).join('')}</ul>`:'';
    $('#proyectos p').textContent=l.some(x=>x.k)?'Toca uno y el tablero deja solo sus tareas. «Copiar» se las lleva como texto.':'Ponle un proyecto a una tarea, en «Editar», y aquí verás cuántas tiene cada uno.'}
  // Copia y, si el navegador no deja, baja un .txt
  async function copia(b){const x=porProyecto(todas()).find(x=>x.k===b.dataset.protexto);if(!x)return pinta();
    const txt=textoProyecto(x,{zonas,zona,dueño:dueño(),ia}),di=s=>$('#proyectos p').textContent=s;
    if(!await copiaTexto(txt))return bajaTexto(txt,(x.k||'sin proyecto').replace(/[^\p{L}\p{N}]+/gu,'-')+'.txt',di);
    b.textContent='Copiado ✓';di('Copiado: '+(x.p||'Sin proyecto')+', '+cuantas({...x,archivadas:[]})+'.');setTimeout(()=>b.textContent='Copiar',2500)}
  const parte={html:'<section id="proyectos"><h3>Proyectos</h3><ul></ul><div></div><p class="pc" role="status"></p></section>',alAbrir:pinta,
    lista(){$('#proyectos').onclick=async e=>{const c=e.target.closest('[data-protexto]');if(c)return copia(c);const b=e.target.closest('[data-proy]');if(!b)return;ajustes().cerrar();filtros().pon([b.dataset.proy?'p:'+b.dataset.proy:'sin-proy'],'')}}};
  return{parte,apunta};
}
