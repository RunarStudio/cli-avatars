// Las etiquetas: ponerlas y quitarlas en la columna, dibujarlas en su caja y filtrar por ellas en «Vista».
import {llano} from './filtros.js';
const $=s=>document.querySelector(s),TOPE=12,LARGO=40;
export const etiquetas=t=>[...new Map((t.etiquetas||'').split('|').map(e=>e.trim()).filter(Boolean).reverse().map(e=>[llano(e),e])).values()].reverse();

// Las que quepan en w, en una fila; las demás se cuentan
export function dibuja(g,l,x,y,w,alto,{tinta,letra}){const x0=x;
  const px=Math.round(alto*.72),hueco=12,ancho=s=>g.measureText(s).width+alto*.62;g.font=`600 ${px}px ${letra}`;let n=l.length,a;const mas=()=>n<l.length?ancho('+'+(l.length-n))+hueco:0;
  while(n>1&&l.slice(0,n).reduce((s,e)=>s+ancho(e)+hueco,mas())-hueco>w)n--;
  const pon=s=>{let e=s;while(e.length>2&&ancho(e+(e===s?'':'…'))>w-mas())e=e.slice(0,-1);if(e!==s)e=e.trimEnd()+'…';a=ancho(e);g.globalAlpha=.17;g.beginPath();g.roundRect(x,y,a,alto,alto/2);g.fill();g.globalAlpha=1;g.fillText(e,x+alto*.31,y+alto*.75);x+=a+hueco};
  g.fillStyle=tinta;l.slice(0,n).forEach(pon);if(n<l.length)pon('+'+(l.length-n));return x-hueco-x0}

export function crearEtiquetas({esc,FIL,todas,vistas,write,say,filtros,vista,repinta}){
  const medio={},clave=e=>'e:'+llano(e); // medio: lo escrito a medias en cada tarea
  // Todas las que hay, con el nombre con que más sale cada una. Cada una es un filtro más
  function usadas(){const m=new Map();for(const t of todas())for(const e of etiquetas(t)){const k=clave(e),x=m.get(k)||m.set(k,{k,n:0,como:{}}).get(k);x.n++;x.como[e]=(x.como[e]||0)+1}
    return[...m.values()].map(x=>({k:x.k,n:x.n,e:Object.entries(x.como).sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>a.e.localeCompare(b.e,'es'))}
  const lleva=(t,k)=>etiquetas(t).some(e=>clave(e)===k),apunta=()=>{for(const x of usadas())FIL[x.k]=['#'+x.e,t=>lleva(t,x.k)]};
  function sugiere(t){const q=llano((medio[t.file]||'').trim().replace(/^#+/,''));return usadas().filter(x=>!lleva(t,x.k)&&llano(x.e).includes(q)).sort((a,b)=>b.n-a.n).slice(0,6).map(x=>`<button data-pon="${esc(x.e)}">${esc(x.e)}</button>`).join('')}
  const html=t=>`<div id="petis" role="group" aria-label="Etiquetas">${etiquetas(t).map(e=>`<span class="eti">${esc(e)}<button data-quita="${esc(e)}" aria-label="Quitar la etiqueta «${esc(e)}»">✕</button></span>`).join('')}<input id="peti" maxlength="${LARGO}" enterkeyhint="done" autocomplete="off" autocapitalize="none" placeholder="+ etiqueta" aria-label="Añadir una etiqueta" value="${esc(medio[t.file]||'')}"><div id="psug">${sugiere(t)}</div></div>`;
  const guarda=(t,l)=>write(t,{etiquetas:l.join(' | ')});
  async function pon(t,v){const e=v.replace(/\|/g,'/').replace(/^[\s#]+/,'').replace(/\s+/g,' ').trim(),f=t.file,l=etiquetas(t);if(!e)return;
    if(l.length>=TOPE&&!lleva(t,clave(e)))return say(`Caben ${TOPE} etiquetas. Quita una antes.`,[],5000);
    delete medio[f];$('#peti').blur();if(!lleva(t,clave(e))&&!await guarda(t,[...l,usadas().find(x=>x.k===clave(e))?.e||e]))medio[f]=v;repinta();$('#peti')?.focus({preventScroll:true})}
  function enlaza(cur){const c=$('#petis'),i=$('#peti');
    c.onmousedown=e=>{if(e.target.closest('#psug'))e.preventDefault()}; // sin esto el campo pierde el foco y la lista se va antes del clic
    c.onclick=e=>{const b=e.target.closest('button'),t=cur();if(!b||!t)return;if(b.dataset.pon)return pon(t,b.dataset.pon);b.blur();guarda(t,etiquetas(t).filter(x=>x!==b.dataset.quita))};
    i.oninput=()=>{const t=cur();if(!t)return;medio[t.file]=i.value;$('#psug').innerHTML=sugiere(t)};
    i.onkeydown=e=>{const t=cur();if(e.isComposing||!t)return;if(e.key==='Enter'){e.preventDefault();pon(t,i.value)}else if(e.key==='Escape'){e.stopPropagation();delete medio[t.file];i.value='';i.blur();repinta()}}}
  vista.suma('mi-etiquetas',{html(){const l=usadas(),n=k=>vistas().filter(FIL[k][1]).length;return'<h3>Etiquetas</h3>'+(l.length?`<div class="etis">${l.map(x=>`<button data-k="${esc(x.k)}" aria-pressed="${filtros().tiene(x.k)}">${esc(x.e)} <b>${n(x.k)}</b></button>`).join('')}</div>`:'<p>Ponlas en una tarea abierta y aquí filtras por ellas.</p>')},clic:b=>filtros().pulsa(b.dataset.k)});
  return{html,enlaza,apunta,usadas,lleva,conTexto:f=>!!medio[f]?.trim(),muda:pasa=>pasa(medio),aMedias:()=>Object.values(medio).some(v=>v?.trim())};
}
