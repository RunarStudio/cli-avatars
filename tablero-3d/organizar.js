// Organizar una tarea: lo que el dueño le pone para reconocerla, en la columna. Se ve en su caja y en su tarjeta (distintivos.js).
import {htmlProyecto} from './distintivos.js';
import {llano} from './filtros.js';
import {icono} from './franja.js';
const $=s=>document.querySelector(s),TALLAS=['S','M','L'];
export function crearOrganizar({recordar,esc,FIL,vista,filtros,vistas,todas,write,solo,subt}){
  const estrella=t=>`<button data-org="favorita" data-v="1" aria-pressed="${!!t.favorita}">${t.favorita?'★':'☆'} Favorita</button>`;
  const una=(k,rotulo,l)=>t=>`<div class="row" role="group" aria-label="${rotulo}">${l.map(([v,d])=>`<button data-org="${k}" data-v="${v}" aria-pressed="${t[k]===v}">${d}</button>`).join('')}</div>`,ambito=una('ambito','Trabajo o personal',[['trabajo','Trabajo'],['personal','Personal']]),talla=una('talla','Tamaño estimado',TALLAS.map(x=>[x,x]));
  for(const x of TALLAS)FIL['talla'+x]=['de tamaño '+x,t=>t.talla===x];
  vista.suma('mi-tallas',{html:()=>`<h3>Tamaño</h3><div class="etis">${TALLAS.map(x=>`<button data-k="talla${x}" aria-pressed="${filtros().tiene('talla'+x)}">${x} <b>${vistas().filter(FIL['talla'+x][1]).length}</b></button>`).join('')}</div>`,clic:b=>filtros().pulsa(b.dataset.k)});
  // Pulsar lo que ya está puesto lo quita
  const pulsa=(e,t)=>{const b=e.target.closest('[data-org]');if(!b||!t)return;const{org:k,v}=b.dataset;b.blur();write(t,{[k]:t[k]===v?'':v})};
  // En el resumen: la estrella, que ahí mismo se pone y se quita
  const chips=t=>(t.proyecto?`<button id="pcopia-proyecto" title="Copiar solo el proyecto" aria-label="Copiar el proyecto «${esc(t.proyecto)}»">${htmlProyecto(t.proyecto,esc)}${icono('copia')}</button>`:'')+(t.ambito?`<span>${t.ambito==='trabajo'?'Trabajo':'Personal'}</span>`:'')+(t.talla?`<span>Tamaño ${t.talla}</span>`:'')+(t.silenciada?'<span>Silenciada</span>':'')+(solo.si?t.favorita?'<span>★ Favorita</span>':'':estrella(t));
  // Los proyectos que hay, los más usados primero
  const proyectos=()=>{const m=new Map();for(const{proyecto:p}of todas())if(p){const k=llano(p),x=m.get(k)||{p,n:0};x.n++;m.set(k,x)}return[...m.values()].sort((a,b)=>b.n-a.n).map(x=>x.p)};
  const campo=t=>`<label>Proyecto<input id="pproy" list="pproys" maxlength="40" enterkeyhint="done" autocomplete="off" placeholder="Ninguno" value="${esc(t.proyecto)}"></label><datalist id="pproys">${proyectos().map(p=>`<option value="${esc(p)}">`).join('')}</datalist>`;
  // Lo que una subtarea nueva toma de su madre
  const hereda=t=>({madre:`[[${t.title}]]`,proyecto:t.proyecto,ambito:t.ambito});
  return{chips,hereda,html:t=>`<div id="porg" role="group" aria-label="Organizar"><div class="row">${estrella(t)}</div>${ambito(t)}${talla(t)}<div class="row"><button data-org="silenciada" data-v="1" aria-pressed="${!!t.silenciada}">Silenciar avisos</button></div>${recordar.campo(t)}${campo(t)}${subt.campo(t)}</div>`,
    enlaza(cur){const i=$('#pproy');i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();i.blur()}};
      i.onchange=()=>{const t=cur(),v=i.value.trim(),p=proyectos().find(p=>llano(p)===llano(v))||v;i.value=p;if(t&&p!==t.proyecto)write(t,{proyecto:p})};
      for(const s of['#porg','.ficha-clave']){const e=$('#panel '+s);if(e)e.addEventListener('click',x=>pulsa(x,cur()))}}};
}
