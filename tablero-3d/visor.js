// El visor: los archivos, PRs y tickets de una tarea en pestañas, sobre el tablero y al lado de la columna. Solo lee; una nota de «adjuntos» se edita con el editor de siempre (notas.js).
import {elementos,deRef,icono} from './franja.js';
import {esNota,conCarpeta} from './notas.js';
import {MOVIL,APP} from './movil.js';
import {crudo} from './voz.js';
const $=s=>document.querySelector(s),estrecho=matchMedia('(max-width:860px),(max-height:500px) and (pointer:coarse)');
const peso=n=>n<1024?n+' bytes':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';

export function crearVisor({esc,estado,sel,md,inline,when,citados,vaultName,marcaFranja,despierta,edita}){
  const de={},hojas=new Map(),vistos=new Map(); // de: pestañas de cada tarea. hojas: lo leído. vistos: el último dato de cada elemento
  $('#stage').insertAdjacentHTML('beforeend',`<div id="velo" hidden></div><section id="visor" aria-label="Visor de archivos" hidden><div class="vcab"><div class="vpes" role="tablist" aria-label="Pestañas"></div><div class="vmas"><button id="vmas" aria-label="Añadir una pestaña" aria-expanded="false">+</button><div id="vmenu" hidden></div></div><div class="vact"><button id="vmin"><i></i><span>Minimizar al tablero</span></button><button id="vcierra">× <span>Cerrar</span></button></div></div>
<div class="vcuerpo"><article id="vpag" role="tabpanel" tabindex="0"></article><aside id="vdatos" aria-label="Datos"></aside></div><button id="vresp">Volver a la tarea y responder</button></section><button id="vuelve" hidden></button>`);
  const tarea=()=>estado().tasks.find(t=>t.file===sel()),mio=()=>de[sel()],tapa=()=>{const v=mio();return!!(v&&!v.min&&tarea())};
  function todos(t){const l=[...elementos(t),...citados(t).map(deRef)];for(const x of l)vistos.set(t.file+'|'+x.id,x);return l}
  const dato=(t,id)=>todos(t).find(x=>x.id===id)||{...vistos.get(t.file+'|'+id),ido:1};
  const dir=(t,id,crudo='')=>`/api/${crudo||id.startsWith('f-')?'archivo'+crudo:'ref'}?file=${encodeURIComponent(t.file)}&id=${encodeURIComponent(id)}`;

  /* ---------- la hoja ---------- */
  const sinRutas=s=>s.replace(/(```[\s\S]*?```|`[^`\n]*`)|!?\[([^\]\n]*)\]\((?!https?:)[^)\n]*\)/g,(m,c,l)=>c||(/^!\[[^\]\n]*\]\(adjuntos\//.test(m)?m:l)); // un enlace a otro archivo no lleva a ninguna parte desde aquí
  const senala=(t,x)=>x.archivo?[x.estado,x.m,x.bytes,x.ido].join():[t.body,t.next,x.url,x.ido].join('|');
  async function lee(t,x){const k=t.file+'|'+x.id,s=senala(t,x),h=hojas.get(k);if(h?.s===s)return;hojas.set(k,{...h,s});let j;
    try{const r=await fetch(dir(t,x.id));j=await r.json()}catch{j={error:MOVIL?'No hay conexión con tu PC':'El servidor local no responde',caido:1}}
    if(hojas.get(k)?.s!==s)return;hojas.set(k,{s:j.caido?'':s,j});if(sel()===t.file&&mio()?.a===x.id)hoja()}
  const tarjeta=(c,a,b)=>`<div class="vt" style="--c:var(--${c})"><small>${a}</small>${b}</div>`;
  const cita=c=>`<blockquote><b>${esc(c.en)}${c.t?' · '+when(c.t):''}:</b> ${inline(c.texto)}</blockquote>`;
  function pagina(t,x,j){
    const camino=(x.ruta||x.cita||'').split(/[\\/]/).map(esc).join(' / '),cab=(a,b)=>`<p class="vruta">${a}</p><h2>${esc(b)}</h2>`;
    if(!x.archivo){const sitios=j?.citas||[];return cab(x.icono==='pr'?'Pull request':'Ticket',x.title||x.l)+(x.title?`<p class="vsub">${esc(x.l)}</p>`:'')
      +`<p>${x.url?'Su página no se deja ver dentro de otra y el tablero no la consulta. Ábrela fuera para verla entera; esto es lo que se sabe aquí.':'No se conoce su dirección: falta su plantilla en config.json. Esto es lo que se sabe aquí.'}</p><h4>Dónde se cita</h4>${!j?'<p class="m">Cargando…</p>':sitios.length?sitios.map(cita).join(''):`<p class="m">${x.de?`Sale por ${esc(x.de)}; la nota no lo nombra.`:'La nota no dice nada más: está fijado a mano.'}</p>`}`}
    if(!j)return cab(camino,x.nombre)+'<p class="m">Cargando…</p>';
    if(j.error)return cab(camino,x.nombre)+`<blockquote><b>No se puede leer aquí.</b> ${esc(j.error)}.</blockquote>${x.estado==='ok'?'':'<p class="m">Se busca en la carpeta de tareas y en las carpetas de sus chats de Claude.</p>'}`;
    const arriba=camino+' · actualizado '+when(j.m).toLowerCase();
    if(x.tipo==='imagen')return cab(arriba,x.nombre)+`<img src="${esc(dir(t,x.id,'/crudo')+'&m='+j.m)}" alt="${esc(x.nombre)}">`;
    if(x.tipo==='audio')return cab(arriba,x.l)+'<audio controls preload="auto"></audio><p class="m">Una IA no puede oírla: si tiene que saberlo, escríbeselo.</p>';
    const lapiz=esNota(x)?`<button class="vedita">${icono('lapiz')} Editar</button>`:'';
    if(!j.texto.trim())return cab(arriba,x.nombre)+lapiz+`<p class="m">${lapiz?'La nota está vacía.':'El archivo está vacío.'}</p>`;
    if(x.tipo==='md'){const s=(lapiz?conCarpeta(j.texto):j.texto).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,''),h=/^#\s+(.+?)\s*$/m.exec(s.replace(/```[\s\S]*?```/g,''));return cab(arriba,h?h[1].replace(/[*`]/g,''):x.nombre)+lapiz+md(sinRutas(s),h?sinRutas(h[1]).trim():'').replace(/<button class="ck"[^>]*aria-pressed="(true|false)"[^>]*>.*?<\/button>/g,(_,si)=>`<span class="hecho" role="img" aria-label="${si==='true'?'Hecho':'Pendiente'}"></span>`)}
    if(x.tipo==='texto')return cab(arriba,x.nombre)+`<pre class="corre">${esc(j.texto)}</pre>`;
    const n=j.texto.replace(/\n$/,'').split('\n').length;return cab(arriba,x.nombre)+`<div class="cod"><pre aria-hidden="true">${Array.from({length:n},(_,i)=>i+1).join('\n')}</pre><pre tabindex="0"><code>${esc(j.texto)}</code></pre></div>`}
  function lateral(t,x,j){const fuera=(u,l,otra)=>`<a href="${esc(u)}"${otra?' target="_blank" rel="noopener noreferrer"':''}>↗ ${l}</a>`;
    if(!x.archivo)return`<h3>Datos</h3>${x.icono==='pr'?tarjeta(x.open?'ok':'mute','Estado',x.open?'Abierta':'No se sabe aquí'):''}${x.mas>=0?tarjeta('acento','Cambios',`<span><i class="mas">+${x.mas}</i> / <i class="menos">-${x.menos}</i></span>`):''}${j?.citas?tarjeta('duda','Citado en',[...new Set([...j.citas.map(c=>c.en),x.pin&&'Fijado a mano',x.de&&esc(x.de)].filter(Boolean))].map(esc).join(' · ')||'—'):''}${x.url?`<h3>Abrir fuera</h3>${fuera(x.url,esc(x.l),1)}`:''}`;
    if(!j||j.error)return'';
    const abs=j.abs.replace(/\\/g,'/'),uri=encodeURI(abs).replace(/[?#]/g,encodeURIComponent);
    return`<h3>Datos del archivo</h3>${tarjeta('acento','Última edición',when(j.m))}${tarjeta('ok','Tamaño',peso(j.bytes)+(x.tipo==='imagen'?'<span id="vpx"></span>':j.texto?` · ${j.texto.replace(/\n$/,'').split('\n').length} líneas`:''))}${tarjeta('mute','Dónde está',esc(j.en))}${tarjeta('duda','Citado en',esc([...new Set([...j.citas.map(c=>c.en),j.pin&&'Fijado a mano'].filter(Boolean))].join(' · '))||'Otro archivo fijado')}
${APP||x.tipo==='audio'?'':`<h3>Abrir fuera</h3>${fuera(dir(t,x.id,'/crudo'),x.tipo==='imagen'?'Imagen completa':'Texto tal cual',1)}`}${MOVIL&&!esNota(x)&&x.tipo!=='audio'?'<p class="m">Para editarlo, en tu PC.</p>':''}${!MOVIL&&!['imagen','audio'].includes(x.tipo)&&!['sin-app',undefined].includes(estado().conexiones?.Cursor?.estado)?fuera('cursor://file'+(uri[0]==='/'?'':'/')+uri,'Cursor'):''}${!MOVIL&&x.tipo==='md'&&vaultName()&&j.en==='Carpeta de tareas'?fuera('obsidian://open?path='+encodeURIComponent(j.abs),'Obsidian'):''}`}

  let puesta='';
  function hoja(){const t=tarea(),v=mio(),x=dato(t,v.a);lee(t,x);const h=hojas.get(t.file+'|'+x.id),j=h?.j,s=t.file+'|'+x.id,todo=pagina(t,x,j),p=$('#vpag');
    p.setAttribute('aria-label',x.l||'');if(hoja.t===todo&&puesta===s)return;
    const y=puesta===s?p.scrollTop:v.y[x.id]||0;p.className='md '+(x.archivo?x.tipo:'ref');p.innerHTML=todo;$('#vdatos').innerHTML=lateral(t,x,j);puesta=s;hoja.t=todo;p.scrollTop=y;
    const i=p.querySelector('img');if(i){i.onload=()=>{p.scrollTop=y;const e=$('#vpx');if(e)e.textContent=` · ${i.naturalWidth} × ${i.naturalHeight} px`};i.onerror=()=>i.replaceWith('Esta imagen no se puede mostrar.')}
    const s0=p.querySelector('audio');if(s0)crudo(t,x).then(u=>s0.src=u,()=>s0.replaceWith('No se ha podido traer la grabación.'))}
  $('#vpag').addEventListener('click',e=>{if(!e.target.closest('.vedita'))return;const t=tarea(),x=dato(t,mio().a),j=hojas.get(t.file+'|'+x.id)?.j;if(j)edita(t,x,j)});
  $('#vpag').addEventListener('scroll',()=>{const v=mio();if(v&&puesta===sel()+'|'+v.a)v.y[v.a]=$('#vpag').scrollTop},{passive:true});

  /* ---------- pestañas ---------- */
  let cabeza='';
  function pinta(){const v=mio(),t=tarea(),on=tapa(),n=v&&t?v.l.length:0;
    if($('#visor').hidden===on){$('#visor').hidden=$('#velo').hidden=!on;if(!on){menu(0);despierta()}}
    for(const e of document.querySelectorAll('#stage>:not(#visor,#velo,#toast,#vuelve)'))e.inert=on;for(const e of document.querySelectorAll('header,#tray,#panel'))e.inert=on&&estrecho.matches;
    const b=$('#vuelve');b.hidden=on||!n;b.textContent=`Volver al visor · ${n===1?'1 pestaña':n+' pestañas'}`;
    marca();if(!on)return;
    const l=v.l.map(id=>dato(t,id)),s=JSON.stringify([t.file,v.a,l.map(x=>[x.id,x.l,x.icono])]);
    if(s!==cabeza){cabeza=s;const f=$('.vpes').contains(document.activeElement)&&document.activeElement.dataset;
      $('.vpes').innerHTML=l.map(x=>`<div class="pes${x.id===v.a?' on':''}"><button role="tab" data-p="${esc(x.id)}" aria-selected="${x.id===v.a}" aria-controls="vpag" tabindex="${x.id===v.a?0:-1}" title="${esc(x.ruta||x.title||x.l)}">${icono(x.icono)}<span>${esc(x.l)}</span></button><button class="cx" data-x="${esc(x.id)}" aria-label="Cerrar ${esc(x.l)}">×</button></div>`).join('');
      $('.pes.on').scrollIntoView({block:'nearest',inline:'nearest'});if(f)(document.querySelector(`.vpes [data-p="${CSS.escape(v.a)}"]`)).focus()}
    hoja()}
  // La pastilla de lo que se está leyendo
  function marca(){const v=mio(),on=tapa();document.querySelectorAll('#prefs [data-abre]').forEach(b=>{b.setAttribute('aria-pressed',on&&b.dataset.abre===v.a)})}
  function abre(id,foco=1){const f=sel(),v=de[f]??={l:[],y:{}};const antes=v.min;if(!v.l.includes(id))v.l.push(id);v.a=id;v.min=false;menu(0);if(antes)marcaFranja();pinta();if(foco)$('#vpag').focus({preventScroll:true})}
  const aFranja=id=>(document.querySelector(`#prefs [data-abre="${CSS.escape(id)}"]`)||$('#pvisor')||$('#pclose'))?.focus({preventScroll:!estrecho.matches});
  function minimiza(){const v=mio();if(!v)return;const f=$('#visor').contains(document.activeElement);v.min=true;pinta();marcaFranja();if(f)aFranja(v.a)}
  function cierra(){const v=mio();if(!v)return;const f=$('#visor').contains(document.activeElement);delete de[sel()];for(const k of[...hojas.keys()])if(k.startsWith(sel()+'|'))hojas.delete(k);puesta='';pinta();marcaFranja();if(f)aFranja(v.a)}
  function quita(id){const v=mio(),i=v.l.indexOf(id);if(v.l.length<2)return cierra();v.l.splice(i,1);delete v.y[id];if(v.a===id)v.a=v.l[Math.min(i,v.l.length-1)];pinta();document.querySelector('.pes.on [role=tab]').focus()}
  function menu(si){const m=$('#vmenu');if(si){const t=tarea(),v=mio(),l=elementos(t).filter(x=>!v.l.includes(x.id));m.innerHTML=l.length?l.map(x=>`<button data-n="${esc(x.id)}">${icono(x.icono)}<span>${esc(x.l)}</span></button>`).join(''):'<p>Ya está abierto todo lo de esta tarea. Para sumar algo, añádelo en la columna.</p>'}
    m.hidden=!si;m.style.translate='';if(si)m.style.translate=Math.max(0,$('#visor').getBoundingClientRect().left+8-m.getBoundingClientRect().left)+'px';$('#vmas').setAttribute('aria-expanded',!!si);if(si)m.querySelector('button')?.focus()}

  $('.vpes').onclick=e=>{const b=e.target.closest('button')?.dataset;if(b?.x)quita(b.x);else if(b?.p){mio().a=b.p;pinta()}};
  $('.vpes').onkeydown=e=>{const v=mio(),p=e.target.dataset.p,i=v.l.indexOf(p),n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:v.l.length-1}[e.key];if(!p)return;if(e.key==='Delete'){e.preventDefault();quita(p)}else if(n!=null){e.preventDefault();v.a=v.l[(n+v.l.length)%v.l.length];pinta()}};
  $('#vmas').onclick=()=>menu($('#vmenu').hidden);$('#vmenu').onclick=e=>{const b=e.target.closest('button');if(b)abre(b.dataset.n)};
  $('#vmenu').onkeydown=e=>{const n={ArrowDown:'nextElementSibling',ArrowUp:'previousElementSibling'}[e.key];if(n){e.preventDefault();document.activeElement[n]?.focus()}};
  addEventListener('pointerdown',e=>{if(!e.target.closest?.('.vmas'))menu(0)});
  $('#vmin').onclick=$('#velo').onclick=minimiza;$('#vcierra').onclick=cierra;$('#vuelve').onclick=()=>abre(mio().a);
  $('#vresp').onclick=()=>{minimiza();const r=$('#presp');r?.scrollIntoView({block:'center'});r?.focus({preventScroll:true})};
  estrecho.addEventListener('change',()=>pinta());
  function muda(c,pasa){for(const x of[de,hojas,vistos])pasa(x);for(const h of hojas.values())h.s='';puesta=c(puesta)}
  return{muda,abre,pinta,marca,minimiza,cierra,get tapa(){return tapa()},minimizado:t=>de[t.file]?.min?de[t.file].l.length:0,
    deja(f){if(de[f])de[f].min=true},vuelve(){if(mio())abre(mio().a)},
    escape(){if(!$('#vmenu').hidden){menu(0);$('#vmas').focus();return true}if(!tapa())return false;minimiza();return true},
    guarda(){const c=JSON.stringify(de);return()=>{for(const k in de)delete de[k];Object.assign(de,JSON.parse(c));cabeza='';pinta()}}};
}
