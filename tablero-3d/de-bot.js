// Las tareas de un bot en la columna de al lado (en el móvil, la hoja de abajo), por columnas. La cámara no se mueve si no se le pide.
const $=s=>document.querySelector(s),HECHAS=8;

// zonas: {mine:{t:'Me toca'},…}, en el orden del tablero; suya(t) dice si es de ese bot. Las hechas, solo las últimas
export function porColumnas(tareas,{zonas,zonaDe,suya}){
  const l=tareas.filter(suya);
  return Object.keys(zonas).map(z=>{let v=l.filter(t=>zonaDe(t)===z);const n=v.length;if(z==='done')v=v.sort((a,b)=>String(b.cerrada||'').localeCompare(a.cerrada||'')).slice(0,HECHAS);return{z,t:zonas[z].t,n,l:v}}).filter(g=>g.n)}

export function crearDeBot({esc,IA,zonas,zonaDe,prioridades,tareas,suya,trabaja,cara,viste,abre,ve,antes}){
  $('#panel').insertAdjacentHTML('afterend','<aside id="debot" aria-label="Tareas de un bot" hidden><div class="arriba"><span class="quien"></span><button class="x" aria-label="Cerrar">✕</button></div><button id="debot-ve">Ver en el tablero</button><div class="cols"></div></aside>');
  const el=$('#debot');let bot=null;
  function pinta(){if(!bot)return;const g=porColumnas(tareas(),{zonas,zonaDe,suya:t=>suya(t,bot)}),n=g.reduce((a,x)=>a+x.n,0);
    const q=`${cara(bot)}<h2>${esc(bot.nombre)}<small>${bot.nombre===bot.ia?'':esc(bot.ia)+' · '}${n===1?'1 tarea':n+' tareas'}</small></h2>`,h=g.map(x=>`<h3>${esc(x.t)} <b>${x.n}</b></h3><ul>${x.l.map(t=>`<li><button data-f="${esc(t.file)}">${trabaja(t,bot)?'<i title="Trabajando ahora"></i>':''}<span>${esc(t.title)}</span>${x.z==='done'?'':`<small>${esc(prioridades[t.priority]||'')}</small>`}</button></li>`).join('')}</ul>${x.l.length<x.n?`<p>Las ${x.l.length} últimas.</p>`:''}`).join('')||'<p>No tiene ninguna tarea en el tablero.</p>';
    el.style.setProperty('--c',IA[bot.ia]||'var(--mute)');const a=el.querySelector('.quien'),b=el.querySelector('.cols');if(a.dicho!==q)a.innerHTML=a.dicho=q;if(b.dicho!==h)b.innerHTML=b.dicho=h}
  function cierra(){if(!bot)return false;bot=null;el.hidden=true;return true}
  el.querySelector('.x').onclick=cierra;el.querySelector('.quien').onclick=e=>{if(e.target.closest('.cara')){const b=bot;cierra();viste(b)}};$('#debot-ve').onclick=()=>ve(bot.id);
  el.querySelector('.cols').onclick=e=>{const f=e.target.closest('[data-f]')?.dataset.f;if(f)abre(f)};
  return{pinta,cierra,get abierta(){return!!bot},muestra(q){antes();bot=q;el.hidden=false;pinta();el.scrollTop=0}};
}
