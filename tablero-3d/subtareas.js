// Subtareas: una tarea normal con «madre». La madre las enseña con cómo van; ellas, de quién son. Un solo nivel. Qué madre vale lo dice el servidor (organiza.js).
const $=s=>document.querySelector(s);
export function crearSubtareas({esc,todas,tarea,abre,nueva,mismo,write,estado}){
  const hijas=t=>todas().filter(x=>x.deMadre?.f===t.file&&x.file!==t.file),abiertas=t=>hijas(t).filter(x=>x.status!=='done');
  const cuenta=t=>{const l=hijas(t);return l.length?`${l.filter(x=>x.status==='done').length}/${l.length}`:''};
  const ir=(f,s)=>`<button class="ir" data-ir="${esc(f)}">${esc(s)}</button>`;
  // En el resumen: arriba, de quién es; abajo, las suyas y el botón de otra
  const madre=t=>{const m=t.deMadre;return m?`<p id="pdemadre">Subtarea de ${m.f?ir(m.f,tarea(m.f)?.title||m.n):`«${esc(m.n)}», que no está en el tablero`}</p>`:''};
  const html=t=>{const l=hijas(t).sort((a,b)=>(a.status==='done')-(b.status==='done')),bs=(t.deMadre||t.status==='done'?'':'<button data-otra>+ Subtarea</button>')+(t.proyecto?'<button data-mismo>+ Del mismo proyecto</button>':'');
    return`<div id="psubt">${l.length?`<h3>Subtareas ${cuenta(t)}</h3><ul>${l.map(x=>`<li class="${x.status==='done'?'hecha':''}">${ir(x.file,x.title)}<small>${x.status==='done'?'✓ Hecha':esc(estado(x))}</small></li>`).join('')}</ul>`:''}${bs?`<div class="row">${bs}</div>`:''}</div>`};
  // En «Editar»: colgarla de otra, o soltarla
  const campo=t=>{if(hijas(t).length)return'';const m=t.deMadre,l=todas().filter(x=>x.file!==t.file&&!x.deMadre&&(x.status!=='done'||x.file===m?.f)).sort((a,b)=>a.title.localeCompare(b.title,'es'));
    return`<label>Subtarea de<select id="pmadre"><option value="">Ninguna</option>${m&&!l.some(x=>x.file===m.f)?`<option value="-" selected>${esc(m.n)}</option>`:''}${l.map(x=>`<option value="${esc(x.file)}"${x.file===m?.f?' selected':''}>${esc(x.title)}</option>`).join('')}</select></label>`};
  function enlaza(cur){for(const c of document.querySelectorAll('#psubt,#pdemadre'))c.onclick=e=>{const b=e.target.closest('button'),t=cur();if(!b||!t)return;if('otra'in b.dataset)return nueva(t);if('mismo'in b.dataset)return mismo(t);const x=tarea(b.dataset.ir);if(x)abre(x)};
    const s=$('#pmadre');if(s)s.onchange=()=>{const t=cur(),x=tarea(s.value);s.blur();if(t&&s.value!=='-')write(t,{madre:x?`[[${x.title}]]`:''})}}
  // En la tarjeta de la lista
  const corto=t=>t.deMadre?`↳ ${tarea(t.deMadre.f)?.title||t.deMadre.n}`:cuenta(t)&&`Subtareas ${cuenta(t)}`;
  return{html,madre,campo,enlaza,corto,abiertas,sig:t=>t&&[tarea(t.deMadre?.f)?.title,...hijas(t).map(x=>[x.file,estado(x)])]};
}
