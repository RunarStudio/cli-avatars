// Arriba de la tarea abierta: quién trabaja en ella ahora, con su retrato y una luz, y aparte quien solo está asignado. Sin nadie trabajando no sale.
// Los que no trabajan: sus chats abiertos, los del equipo sin chat y la IA elegida, una vez cada uno
export function asignados(t,on){const ya=new Set(on.map(c=>c.id)),ias=new Set(on.map(c=>c.ia)),l=[t.chat,...(t.team||[])].filter(c=>c&&!c.archived&&!c.missing&&!ya.has(c.id)&&!((c.nochat||c.orq)&&ias.has(c.ia)));
  return t.ia&&!ias.has(t.ia)&&!l.some(c=>c.ia===t.ia)?[...l,{ia:t.ia,title:t.ia}]:l}
export function crearTrabajan({esc,IA,presencia,quien,cara}){
  const nombre=(ia,n,mas)=>{const l=[n===ia?'':ia,mas].filter(Boolean).join(' · ');return`<b>${esc(n)}</b>${l&&`<small>${esc(l)}</small>`}`};
  return{de:t=>t?presencia.de(t).map(c=>c.id):[],
    html(t){const on=presencia.de(t);if(!on.length)return'';
      return`<div id="ptrabajan"><ul aria-label="Quién está en la tarea">${on.map(c=>{const q=quien(c);return`<li style="--c:${IA[c.ia]}" title="Trabajando ahora">${cara(q)}<button class="nom" data-bot="${esc(q.id)}" title="Ver sus tareas">${nombre(c.ia,q.nombre)}</button><i class="vivo"></i></li>`}).join('')}${asignados(t,on).map(c=>`<li class="asig" style="--c:${IA[c.ia]}" title="Asignado, sin trabajar ahora"><span>${nombre(c.ia,c.title||c.ia,'asignado')}</span></li>`).join('')}</ul></div>`}}}
