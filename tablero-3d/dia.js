// «Resumen del día»: la ventana. Lo que dice sale de resumen.js, y cada línea abre su tarea.
import {MOVIL} from './movil.js';
import {resumen,texto,largo,iso,medianoche,NADA} from './resumen.js';
import {htmlSemana,htmlFirmasBot,htmlCierres,htmlColumnasHoy,semanaCierres,firmasPorBot} from './ias-historial.js';
const $=s=>document.querySelector(s);
export function crearDia({esc,estado,dueño,abiertas,tarea,abre,vista}){
  document.body.insertAdjacentHTML('beforeend','<dialog id="dia" aria-labelledby="dia-t"></dialog>');const d=$('#dia');let dia=0,r=null;
  if(MOVIL)vista.suma('mi-dia',{html:()=>'<h3>Resumen del día</h3><p>Lo cerrado, lo creado, quién trabajó y qué queda.</p><button>Ver el resumen</button>',clic(){vista.cierra();muestra()}});
  else $('#cuentas').insertAdjacentHTML('beforeend','<button id="abre-dia">Resumen del día</button>');
  function pinta(foco){const S=estado(),hoy=medianoche(Date.now()),arriba=d.scrollTop;dia=Math.min(dia,hoy);r=resumen({tareas:S.tasks,dia,ahora:Date.now(),limite:S.limite,dueño:dueño(),abiertas});const l=largo(dia);
    d.innerHTML=`<button class="x" aria-label="Cerrar">✕</button><h2 id="dia-t">Resumen del día</h2>
<div class="dias"><button data-mas="-1" aria-label="El día anterior">‹</button><input type="date" aria-label="Elegir el día" value="${iso(dia)}" max="${iso(hoy)}"><button data-mas="1" aria-label="El día siguiente"${r.hoy?' disabled':''}>›</button>${r.hoy?'':'<button data-hoy>Hoy</button>'}</div>
<p class="cual" role="status">${l[0].toUpperCase()+l.slice(1)}</p>${htmlSemana(semanaCierres(S.tasks))}${htmlFirmasBot(firmasPorBot(S.tasks))}${r.hoy?htmlCierres(S.tasks,dueño()):''}${r.hoy?htmlColumnasHoy(S.tasks):''}${r.vacio?`<p class="nada">${NADA}</p>`:''}
${r.secciones.map(s=>`<section class="${s.id}"><h3>${s.titulo} <small>${s.l.length}</small></h3><ul>${s.l.map(x=>`<li><button data-f="${esc(x.file)}"><b>${esc(x.titulo)}</b>${x.dice?`<span>${esc(x.dice)}</span>`:''}</button></li>`).join('')}</ul></section>`).join('')}
<div class="fin"><button class="main" data-copia>Copiar como texto</button><p>Sale de tus notas, sin ninguna IA. Lo que no esté apuntado en ellas no aparece.</p></div>`;
    d.scrollTop=foco?0:arriba;if(foco)(d.querySelector(foco+':enabled')||d.querySelector('[data-mas="-1"]')).focus({preventScroll:true})}
  function muestra(){dia=medianoche(Date.now());if(!d.open)d.showModal();pinta('.x')}
  async function copia(b){const t=texto(r);try{await navigator.clipboard.writeText(t);b.textContent='Copiado';setTimeout(()=>b.textContent='Copiar como texto',3000)}
    catch{b.parentNode.innerHTML='<p>El navegador no me deja copiar. Cópialo de aquí:</p><textarea rows="8" readonly aria-label="El resumen como texto"></textarea>';const e=d.querySelector('textarea');e.value=t;e.focus();e.select()}}
  d.onclick=e=>{const b=e.target.closest('button');if(e.target===d||b?.matches('.x'))return d.close();if(!b)return;
    if(b.dataset.mas){dia=medianoche(dia,+b.dataset.mas);return pinta(`[data-mas="${b.dataset.mas}"]`)}if('hoy'in b.dataset){dia=medianoche(Date.now());return pinta('[data-mas="-1"]')}if('copia'in b.dataset)return copia(b);
    const t=tarea(b.dataset.f);d.close();if(t)abre(t)};
  d.onchange=e=>{if(e.target.type==='date'&&e.target.value){dia=+new Date(e.target.value+'T00:00');pinta('input')}};
  return{muestra,cierra:()=>d.close()};
}
