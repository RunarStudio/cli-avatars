// «Versiones» de una nota: cómo estaba antes, qué cambia respecto a hoy y volver a una.
const $=s=>document.querySelector(s),NOMBRE={body:'texto',next:'siguiente paso',priority:'prioridad',due:'fecha límite',etiquetas:'etiquetas'},PRIO={high:'alta',medium:'media',low:'baja'};
const junta=l=>l.join(', ').replace(/, ([^,]*)$/,' y $1'),dice=(k,v)=>NOMBRE[k][0].toUpperCase()+NOMBRE[k].slice(1)+': '+(k==='priority'?PRIO[v]||v:k==='etiquetas'?v.replace(/ \| /g,', '):v);

// «hoy a las 16:12», «el 3 de mayo a las 9:05»
export const hora=(ms,s)=>{const d=new Date(ms),h=new Date();return(d.toDateString()===h.toDateString()?'hoy':'el '+d.toLocaleDateString('es',{day:'numeric',month:'long',...(d.getFullYear()!==h.getFullYear()&&{year:'numeric'})}))+' a las '+d.toLocaleTimeString('es',{hour:'numeric',minute:'2-digit',...(s&&{second:'2-digit'})})};

// De «hoy» a «antes», línea a línea: «+» vuelve, «-» se va, «=» está en las dos. Las iguales que no rodean nada se resumen en «…»
export function lineas(hoy,antes){
  const a=hoy.replace(/\n$/,'').split('\n'),b=antes.replace(/\n$/,'').split('\n');let i=0,fa=a.length,fb=b.length;while(i<fa&&i<fb&&a[i]===b[i])i++;while(fa>i&&fb>i&&a[fa-1]===b[fb-1]){fa--;fb--}
  const n=fa-i,m=fb-i,out=a.slice(0,i).map(l=>['=',l]);
  if(n*m>4e6)out.push(...a.slice(i,fa).map(l=>['-',l]),...b.slice(i,fb).map(l=>['+',l]));
  else{const L=Array.from({length:n+1},()=>new Uint32Array(m+1));for(let x=n-1;x>=0;x--)for(let y=m-1;y>=0;y--)L[x][y]=a[i+x]===b[i+y]?L[x+1][y+1]+1:Math.max(L[x+1][y],L[x][y+1]);
    let x=0,y=0;while(x<n||y<m)if(x<n&&y<m&&a[i+x]===b[i+y]){out.push(['=',a[i+x]]);x++;y++}else if(y>=m||x<n&&L[x+1][y]>=L[x][y+1])out.push(['-',a[i+x++]]);else out.push(['+',b[i+y++]])}
  out.push(...a.slice(fa).map(l=>['=',l]));
  const cerca=out.map((_,k)=>out.slice(Math.max(0,k-2),k+3).some(([q])=>q!=='='));return out.flatMap((l,k)=>cerca[k]?[l]:!k||cerca[k-1]?[['…','']]:[]);
}

export function crearAnteriores({esc,dueño,tarea,post,aparte,apila,repinta,say,deshace}){
  document.head.insertAdjacentHTML('beforeend',`<style>
#versiones{width:min(620px,calc(100% - 24px));max-height:min(760px,calc(100% - 24px));padding:20px 22px;overflow-y:auto}#versiones .x{float:right;background:none;font-size:18px;margin:-7px -8px 0 0}#versiones h2{overflow-wrap:anywhere}
#versiones p{margin:0 0 12px;color:var(--mute);font-size:14px}#versiones details{border-top:1px solid var(--line)}#versiones summary{padding:11px 0;cursor:pointer}#versiones summary small{display:block;padding-left:17px;color:var(--mute);font-size:13px}
#versiones pre{margin:0 0 12px;padding:8px 0;max-height:320px;overflow:auto;border-radius:8px;background:var(--bg);font:13px/1.5 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}#versiones pre span{display:block;padding:0 12px 0 27px;text-indent:-15px;color:var(--mute)}#versiones pre :is(.va,.ven){color:var(--ink)}#versiones .ven{background:color-mix(in srgb,var(--ok) 24%,transparent)}#versiones .va{background:color-mix(in srgb,var(--full) 24%,transparent)}
#versiones details .main{margin-bottom:14px}</style>`);
  document.body.insertAdjacentHTML('beforeend','<dialog id="versiones" aria-labelledby="versiones-t"></dialog>');const d=$('#versiones');let file='',ahora='',l=[];
  const quien=q=>!q?'cambiada fuera del tablero':q===dueño()?'la dejaste tú':'la dejó '+q,pide=async q=>{const r=await fetch('/api/versiones?'+new URLSearchParams(q)),j=await r.json();if(!r.ok)throw new Error(j.error);return j};
  const di=t=>{const p=d.querySelector('[role=status]');p.textContent=t;p.scrollIntoView({block:'nearest'})},falla=e=>di(e instanceof TypeError?'El tablero no responde.':e.message+'.');
  async function pinta(aviso=''){
    d.innerHTML=`<button class="x" aria-label="Cerrar">✕</button><h2 id="versiones-t">Versiones de «${esc(tarea(file)?.title||file.slice(0,-3))}»</h2><p role="status"></p><div></div>`;di(aviso);
    try{const r=await pide({file});l=r.l;ahora=r.ahora.firma;d.querySelector('div').innerHTML=`<p>Ahora: ${esc(quien(r.ahora.quien))}, ${hora(r.ahora.t,1)}. ${l.length?'Abre una para ver qué cambiaría si vuelves a ella.':'Aún no hay otra guardada: sale aquí en cuanto cambie el texto, el siguiente paso, la prioridad, la fecha o las etiquetas.'}</p>`+
      l.map((v,i)=>`<details name="version" data-i="${i}"><summary>${hora(v.t,1)}<small>${esc(quien(v.quien))} · cambia ${junta(v.cambia.map(k=>NOMBRE[k]))}</small></summary><div></div></details>`).join('')}catch(e){falla(e)}}
  async function ensena(e){const v=l[e.dataset.i],caja=e.querySelector('div');
    try{const{antes,ahora:hoy,firma}=await pide({file,id:v.v});if(firma!==ahora)return pinta('La nota ha cambiado mientras mirabas. Esta es la lista al día');
      const fila=([q,t])=>`<span${q==='+'?' class="ven"':q==='-'?' class="va"':''}>${q==='='?'&nbsp;':q==='-'?'−':q} ${esc(t)}</span>`,campos=v.cambia.filter(k=>k!=='body').flatMap(k=>[hoy[k]&&['-',dice(k,hoy[k])],antes[k]&&['+',dice(k,antes[k])]].filter(Boolean));
      caja.innerHTML=`<p>Si vuelves a ella: <b>+</b> vuelve, <b>−</b> se va.</p><pre tabindex="0" aria-label="Qué cambiaría">${[...campos,...v.cambia.includes('body')?lineas(hoy.body,antes.body):[]].map(fila).join('')}</pre><button class="main" data-v="${e.dataset.i}">Volver a esta versión</button>`}catch(x){falla(x)}}
  async function vuelve(b){const v=l[b.dataset.v],f=file;b.disabled=true;
    try{const r=await aparte(()=>post('/api/volver',{file:f,v:v.v,ahora}));apila({file:f,vuelta:{pon:r.prev,ahora:r.firma}});d.close();repinta();
      say(`La nota vuelve a estar como ${hora(v.t,1)}. Lo que había también queda en «Versiones».${r.sin.length?` No he podido traer: ${junta(r.sin.map(k=>NOMBRE[k]))}.`:''}`,[['Deshacer',deshace]],1e4)}
    catch(e){if(e.status===409)return pinta('No he cambiado nada: la nota ha cambiado mientras mirabas. Esta es la lista al día');b.disabled=false;falla(e)}}
  d.addEventListener('toggle',e=>{if(e.target.matches('details')&&e.target.open&&!e.target.querySelector('pre'))ensena(e.target)},true);
  d.onclick=e=>{if(e.target===d||e.target.closest('.x'))return d.close();const b=e.target.closest('[data-v]');if(b)vuelve(b)};
  return{abre(t){file=t.file;d.showModal();pinta()},cierra:()=>d.close()};
}
