// Lo que se hace con una tarea entera, en los botones bajo su título: reabrirla, cambiarle el nombre y duplicarla.
import {crearMedio} from './medio.js';
const $=s=>document.querySelector(s);

// Cambia de «a» a «b» lo que la página guarda por archivo: las claves de un objeto, un Map o un Set, o un valor suelto
export function mudanza(a,b){
  const c=k=>typeof k!=='string'?k:k===a?b:k==='r:'+a?'r:'+b:k==='a:'+a?'a:'+b:k.startsWith(a+'|')?b+k.slice(a.length):/^(Claude|Cursor|Grok)@/.test(k)&&k.endsWith('@'+a)?k.slice(0,-a.length)+b:k;
  function pasa(x){const l=x instanceof Set?[...x].map(k=>[k]):x instanceof Map?[...x]:Object.entries(x);if(l.every(([k])=>c(k)===k))return false;
    const hay=new Set(l.map(([k])=>k)),n=l.filter(([k])=>c(k)===k||!hay.has(c(k))).map(([k,...v])=>[c(k),...v]);
    if(x.clear){x.clear();for(const[k,v]of n)x instanceof Set?x.add(k):x.set(k,v)}else{for(const k in x)delete x[k];Object.assign(x,Object.fromEntries(n))}return true}
  return{c,pasa}}

export function crearAcciones({IA,esc,dueño,write,say,no,post,aparte,apila,repinta,select,tarea,archiva,desarchiva,fija,subeBaja,mueve,enlace,compara,confirma}){
  let edita=null; // el nombre a medio escribir: { file, v, antes, m }
  const html=t=>edita?.file===t.file?`<div class="edita" id="pacc"><input id="pnombre" maxlength="110" enterkeyhint="done" autocomplete="off" aria-label="Nombre de la tarea" value="${esc(edita.v)}"><div class="row"><button id="pguarda" class="main">Guardar</button><button id="pdeja">Cancelar</button></div><div id="pnombref" class="fuera" role="status"></div></div>`
    :`<div class="row" id="pacc">${t.status==='done'?'<button id="preabre" class="main">Reabrir</button>'+(t.archivada?'<button id="pdesarchiva">Desarchivar</button>':'<button id="parchiva">Archivar</button>'):''}<button id="pfija" aria-pressed="${!!t.fijada}">${t.fijada?'Desfijar':'Fijar'}</button>${subeBaja(t)}<button id="prenombra">Renombrar</button><button id="pduplica">Duplicar</button><button id="penlace">Copiar enlace</button><button id="pcompara">Comparar con…</button></div>`;
  // Vuelve a quien la tenía. Las firmas de antes se quitan: nadie trabaja en ella hasta que alguien firme otra vez
  async function reabre(t){const toca=t.toca||dueño(),sin=t.equipo.replace(/@\S+/g,'');
    if(await write(t,{status:'active',...(!t.toca&&{toca}),...(t.ia_desde&&{ia_desde:''}),...(t.puente&&{puente:''}),...(sin!==t.equipo&&{equipo:sin})}))
      say(toca===dueño()?'Reabierta. Te toca.':IA[toca]?`Reabierta. Le toca a ${toca}, que no lo sabe hasta que la invoques.`:`Reabierta. Le toca a ${toca}.`,[],7000)}
  const renombra=(file,title,expect)=>aparte(()=>post('/api/renombrar',{file,title,expect}));
  function abre(t){edita={file:t.file,v:t.title,antes:t.title,m:crearMedio(t.title)};repinta();const e=$('#pnombre');e?.focus();e?.select()}
  function cierra(){edita=null;$('#pnombre')?.blur();repinta();$('#prenombra')?.focus({preventScroll:true})}
  // Otro se lo ha cambiado mientras se escribía: se dice y se elige
  function mira(){const e=$('#pnombref'),t=edita&&tarea(edita.file);if(!e||!t)return;const{m}=edita;m.mira(t.title);if(m.fuera)m.pregunta();const h=m.fuera?`<p>Lo han cambiado fuera. Ahora se llama <b>${esc(t.title)}</b></p><div class="row"><button data-n="nuevo">Quedarme con lo nuevo</button><button data-n="igual">Guardar igual</button></div>`:'';if(h!==e.visto){e.visto=h;e.innerHTML=h}}
  async function guarda(t,igual){const{v,m}=edita,e=$('#pnombre'),antes=t.title;if(!v.trim())return e.focus();if(v.trim()===antes)return cierra();const era=igual?m.encima():m.sobre();if(era===null){no();return mira()}
    e.readOnly=$('#pguarda').disabled=true;
    try{const r=await renombra(t.file,v,era);confirma?.(r.file||t.file,$('#pguarda'));cierra();if(r.file===antes+'.md')return;apila({file:r.file,titulo:antes});
      say(`Ahora se llama «${r.file.slice(0,-3)}». Las IAs la encuentran con los dos nombres.${r.enlaces?` Enlaces al día en ${r.enlaces===1?'otra nota':r.enlaces+' notas'}.`:''}${r.sin?` En ${r.sin===1?'una no se pudo':r.sin+' no se pudo'}.`:''}`,[],7000)}
    catch(x){say('No se cambió: '+x.message+'.');mira();const e=$('#pnombre');if(e){e.readOnly=$('#pguarda').disabled=false;e.focus()}}}
  // La copia es tuya hasta que se la des a alguien, y su nombre queda listo para cambiarlo
  async function duplica(t){let f;try{f=(await aparte(()=>post('/api/duplicar',{file:t.file}))).file}catch(x){return say('No se duplicó: '+x.message+'.')}
    apila({file:f,copia:1});select(f);const n=tarea(f);if(n)abre(n);say('Copia creada. Te toca a ti y ninguna IA la lleva. Su nombre se puede cambiar ya.',[],8000)}
  async function descopia(file){try{await aparte(()=>post('/api/descopiar',{file}));edita=null;say('Copia quitada.',[],4000)}
    catch(x){say(`No se quitó: ${x.message}.`,[['Aparcarla',()=>{const t=tarea(file);if(t)write(t,{status:'parked'})},1]])}}
  function enlaza(cur){const on=(s,fn)=>{const e=$(s);if(e)e.onclick=()=>{const t=cur();e.blur();if(t)fn(t)}},e=$('#pnombre');
    on('#preabre',reabre);on('#parchiva',archiva);on('#pdesarchiva',desarchiva);on('#pfija',fija);on('#psube',t=>mueve(t,-1));on('#pbaja',t=>mueve(t,1));on('#prenombra',abre);on('#pduplica',duplica);on('#penlace',enlace);on('#pcompara',compara);on('#pguarda',guarda);on('#pdeja',cierra);mira();const f=$('#pnombref');if(f)f.onclick=x=>{const n=x.target.closest('button')?.dataset.n,t=cur();if(n==='nuevo')cierra();if(n==='igual'&&t)guarda(t,true)};
    if(e){e.oninput=()=>edita.v=e.value;e.onkeydown=x=>{if(x.isComposing||!['Enter','Escape'].includes(x.key))return;x.preventDefault();x.stopPropagation();if(e.readOnly)return;const t=cur();if(x.key==='Escape')cierra();else if(t)guarda(t)}}}
  return{html,enlaza,mira,reabre,renombra,descopia,olvida(){if(!this.aMedias())edita=null},muda:c=>{if(edita)edita.file=c(edita.file)},aMedias:()=>!!edita&&edita.v!==edita.antes};
}
