// «Eliminar tarea», al final de su columna, y «Papelera», en Ajustes: restaurar, borrar para siempre y vaciar.
import {hora} from './anteriores.js';
const $=s=>document.querySelector(s),n=(x,una,varias)=>x+' '+(x===1?una:varias);

export function crearEliminadas({esc,ias,preguntas,conTexto,post,aparte,apila,say,deshace,select,sel,ajustes}){
  document.head.insertAdjacentHTML('beforeend',`<style>
#pfin{margin:26px 0 6px;padding-top:12px;border-top:1px solid var(--line)}#pelimina,#vacia{background:none;border:1px solid var(--line);color:var(--mute)}:is(#pelimina,#vacia):hover{border-color:var(--full);color:var(--ink)}
#eliminadas ul{list-style:none;margin:0 0 12px;padding:0;max-height:330px;overflow-y:auto}#eliminadas li{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:8px 0}#eliminadas li div{flex:1 1 200px;overflow-wrap:anywhere}#eliminadas small{display:block;color:var(--mute);font-size:13px}html:not(.movil) #eliminadas li button{min-height:34px;padding:4px 11px;font-size:13.5px}#eliminadas .pc{margin:0 0 10px}
#seguro p{margin:0 0 16px;overflow-wrap:anywhere}#seguro h2{overflow-wrap:anywhere}#seguro .no{background:#b3203a;color:#fff}</style>`);
  document.body.insertAdjacentHTML('beforeend','<dialog id="seguro" aria-labelledby="seguro-t" aria-describedby="seguro-p"></dialog>');const d=$('#seguro');let l=[],dice='';
  const seguro=(t,p,si)=>new Promise(r=>{d.innerHTML=`<h2 id="seguro-t">${t}</h2><p id="seguro-p">${p}</p><div class="row"><button class="no" value="si">${si}</button><button value="" autofocus>Cancelar</button></div>`;d.returnValue='';d.onclick=e=>{const b=e.target.closest('button');if(b)d.close(b.value)};d.onclose=()=>r(d.returnValue==='si');d.showModal()});
  const motivo=t=>[ias(t).length&&`${ias(t).join(' y ')} ${ias(t).length>1?'están':'está'} con ella y no se ${ias(t).length>1?'enteran':'entera'}`,preguntas(t).length&&'tiene una pregunta sin contestar'].filter(Boolean).join(', y ');
  async function elimina(t){if(conTexto(t.file))return say('Antes, guarda o borra el texto que tienes a medias en esta tarea.',[],7000);
    const m=motivo(t);if(m&&!await seguro(`¿Eliminar «${esc(t.title)}»?`,`${esc(m[0].toUpperCase()+m.slice(1))}. Va a la papelera: la puedes restaurar.`,'Eliminar'))return;
    try{const{id}=await aparte(()=>post('/api/eliminar',{file:t.file,expect:{ia_desde:t.ia_desde,equipo:t.equipo,pregunta:t.pregunta}}));apila({file:t.file,papelera:id});if(sel()===t.file)select(null);
      say(`«${t.title}» está en la papelera.`,[['Deshacer',deshace],['Ver la papelera',()=>ajustes().abrir('','#eliminadas')]],1e4)}catch(e){say('No se eliminó: '+e.message+'.')}}
  const restaura=async id=>(await aparte(()=>post('/api/restaurar',{id}))).file;

  function pinta(){$('#eliminadas h3').textContent='Papelera'+(l.length?' · '+l.length:'');
    $('#eliminadas>div').innerHTML=(l.length?`<ul>${l.map(x=>`<li><div>${esc(x.title)}<small>Eliminada ${hora(x.t)}</small></div><button data-vuelve="${x.id}" aria-label="Restaurar «${esc(x.title)}»">Restaurar</button><button data-borra="${x.id}" aria-label="Borrar «${esc(x.title)}» para siempre">Borrar</button></li>`).join('')}</ul><button id="vacia">Vaciar la papelera</button>`:'<p class="pc">Vacía. Aquí van las tareas que elimines, y se quedan hasta que las restaures o las borres tú.</p>')+`<p class="pc" role="status">${dice}</p>`}
  async function mira(){try{const r=await fetch('/api/papelera');if(!r.ok)throw 0;l=await r.json()}catch{dice='El tablero no responde.'}pinta()}
  const COPIA='No se puede deshacer. Solo quedaría en una copia automática, si se hizo alguna mientras existía.';
  async function clic(e){const b=e.target.closest('button');if(!b)return;const x=l.find(x=>x.id===(b.dataset.vuelve||b.dataset.borra));dice='';
    try{if(b.dataset.vuelve){const f=await restaura(x.id);dice=`Restaurada: «${esc(f.slice(0,-3))}»${f===x.title+'.md'?'':', porque ya había otra con su nombre'}.`}
      else{const ids=x?[x.id]:l.map(x=>x.id);if(!await seguro(x?`¿Borrar «${esc(x.title)}» para siempre?`:`¿Vaciar la papelera? ${l.length===1?'Se borra 1 tarea':`Se borran ${l.length} tareas`} para siempre`,COPIA,x?'Borrar para siempre':'Vaciar'))return;
        const r=await post('/api/borrar',{ids});dice=n(r.n,'tarea borrada','tareas borradas')+' para siempre.'+(r.sin?` ${n(r.sin,'no se pudo','no se pudieron')}.`:'')}}
    catch(e){dice='No se hizo: '+esc(e.message)+'.'}await mira()}
  return{boton:'<div id="pfin"><button id="pelimina">Eliminar tarea</button></div>',elimina,cierra:()=>d.close(''),
    async deshaz(u){const f=await restaura(u.papelera);select(f);return f},
    parte:{html:'<section id="eliminadas"><h3>Papelera</h3><div></div></section>',lista(){$('#eliminadas').addEventListener('click',clic)},alAbrir(){dice='';mira()}}};
}
