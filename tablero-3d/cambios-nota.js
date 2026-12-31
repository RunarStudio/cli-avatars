// Los cambios de una tarea en su «Historial», separados: los de columna y los de la nota. Los da /api/cambios al abrirlo (rastro.js).
export function crearCambiosNota({esc,dueño,cuando,tarea}){
  const $=s=>document.querySelector(s),visto=new Map();let lado='nota';
  const quien=x=>x.quien===dueño()?'Tú':esc(x.quien||'Sin dato de quién'),clave=t=>t.mtime+'|'+t.status+'|'+t.toca;
  function dentro(t){const v=visto.get(t.file);if(v?.k!==clave(t))return v?.mal?'<p class="m">No he podido leer sus cambios.</p>':'<p class="m">Cargando…</p>';
    const g={nota:v.l.filter(x=>x.que.length),columna:v.l.filter(x=>x.columna)};
    return`<div class="etis" role="group" aria-label="Qué cambios ver">${[['nota','En la nota'],['columna','De columna']].map(([k,l])=>`<button data-lado="${k}" aria-pressed="${k===lado}">${l} <b>${g[k].length}</b></button>`).join('')}</div>${g[lado].length?`<ol class="cambios">${g[lado].map(x=>`<li><span>${lado==='columna'?`<b>${esc(x.columna[0])} → ${esc(x.columna[1])}</b>`:x.que.map(q=>`<b>${esc(q[0])}</b>${q[1]?' '+esc(q[1]):''}`).join('<br>')}</span><small>${quien(x)} · ${esc(cuando(x.t))}</small></li>`).join('')}</ol>`:`<p class="m">${lado==='columna'?'No consta ningún cambio de columna.':'No consta ningún cambio en la nota.'}</p>`}`}
  function pinta(t){const e=$('#pcambios');if(e)e.innerHTML=dentro(t)}
  async function carga(t){const k=clave(t);if(visto.get(t.file)?.k===k)return;try{const r=await fetch('/api/cambios?file='+encodeURIComponent(t.file));if(!r.ok)throw 0;visto.set(t.file,{k,l:await r.json()})}catch{visto.set(t.file,{mal:1})}if($('#panel').dataset.f===t.file)pinta(tarea(t.file)||t)}
  return{html:t=>`<h3>Cambios</h3><div id="pcambios">${dentro(t)}</div>`,
    enlaza(t){const e=$('#pcambios');if(!e)return;if($('#panel').classList.contains('historial'))carga(t);e.onclick=x=>{const b=x.target.closest('[data-lado]'),y=tarea(t.file);if(b&&y){lado=b.dataset.lado;pinta(y);$(`#pcambios [data-lado=${lado}]`)?.focus({preventScroll:true})}}},
    muda(pasa){pasa(visto)}}}
