// «Ocultar en pausa»: quita del tablero lo aparcado y las tareas con una etiqueta en pausa. Se guarda en este navegador.
const $=s=>document.querySelector(s);

export function crearPausa({esc,store,etis,pregunta,archivada,ocultas,refresca,say,vista}){
  const p={si:false,e:[],...store.get('pausa')};
  const enPausa=t=>t.status==='parked'||p.e.some(k=>etis().lleva(t,k)),oculta=t=>p.si&&enPausa(t)&&!archivada(t)&&!pregunta(t);
  const cambia=o=>{Object.assign(p,o);store.set('pausa',p);refresca()},cuantas=()=>ocultas().filter(oculta).length;
  function muestra(){cambia({si:false});say('Lo que está en pausa vuelve a verse.',[['Ocultarlo otra vez',()=>cambia({si:true})]],6000)}
  function pausa(k,e){cambia({e:[...p.e,k]});p.si?say(`«${e}» está en pausa: sus tareas no se ven.`,[['Quitar la pausa',()=>sigue(k)]],7000):say(`«${e}» está en pausa. Sus tareas siguen a la vista hasta que ocultes lo que está en pausa.`,[['Ocultar en pausa',()=>cambia({si:true}),1]])}
  const sigue=k=>cambia({e:p.e.filter(x=>x!==k)});
  vista.suma('mi-pausa',{html(){const l=etis().usadas(),libres=l.filter(x=>!p.e.includes(x.k)),n=cuantas();
      return`<h3>En pausa</h3><label class="inter"><input type="checkbox" role="switch" data-k="si"${p.si?' checked':''}>Ocultar en pausa</label><p>${p.si?(n?n+(n===1?' oculta. ':' ocultas. '):'Ahora no hay nada que ocultar. '):''}Quita de la vista «Aparcado» y las tareas con estas etiquetas. Las que te preguntan algo se ven siempre.</p><div class="etis">${p.e.map(k=>{const e=esc(l.find(x=>x.k===k)?.e||k.slice(2));return`<span class="eti">${e}<button data-sigue="${esc(k)}" aria-label="Quitar la pausa a «${e}»">✕</button></span>`}).join('')}${libres.length?`<select data-k="pausar" aria-label="Pausar una etiqueta"><option value="">Pausar una etiqueta…</option>${libres.map(x=>`<option value="${esc(x.k)}">${esc(x.e)} (${x.n})</option>`).join('')}</select>`:''}</div>`},
    clic(b){sigue(b.dataset.sigue)},
    escribe(e){if(e.type==='checkbox')return cambia({si:e.checked});const k=e.value,x=etis().usadas().find(x=>x.k===k);e.blur();if(x)pausa(k,x.e)}});
  return{oculta,cuantas,muestra,get si(){return p.si},boton(){const n=cuantas();return n?`<button id="enpausa" title="Volver a verlas" aria-label="${n} en pausa: volver a verlas">${n}<b> en pausa</b><span> · mostrar</span></button>`:''}};
}
