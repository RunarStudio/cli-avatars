// «Respuestas desde el móvil»: las que esperan a su IA, cómo acabó cada una y el clic que las abre en el PC. Quién las tiene lo dice la nota (entregas.js); el envío es el deliver() de index.html.
import {MOVIL} from './movil.js';
const $=s=>document.querySelector(s),DIA=864e5;

export function crearPorEntregar({esc,IA,estado,tarea,open,orq,when,carta,deliver,post,load,say,quieto,abre,espera}){
  $('#abre-bandeja').insertAdjacentHTML('afterend','<button id="abre-entregas" hidden></button>');$('#blista').insertAdjacentHTML(MOVIL?'afterend':'beforebegin','<div id="bentrega"></div>'); // en el móvil no hay nada que pulsar: antes van las preguntas
  let ocupada='',pulsa=false; // ocupada: la que está saliendo
  const vivas=t=>(t.entregas||[]).filter(e=>!e.fin),hechas=t=>(t.entregas||[]).filter(e=>e.fin&&Date.now()-e.fin.t<DIA).sort((a,b)=>b.fin.t-a.fin.t);
  // Varias a la misma IA salen juntas, en un clic
  const grupos=t=>vivas(t).reduce((g,e)=>{const l=g.find(l=>l[0].para===e.para);l?l.push(e):g.push([e]);return g},[]),de=v=>v.ia==='Grok'&&v.l===v.ia&&v.bot?v.ia+' · '+v.bot:v.l;
  const fin=e=>e.fin.via==='ia'?`La recogió ${e.fin.por}`:e.para.startsWith('local_')?'Entregada desde tu PC':'Abierta en tu PC';
  // Su chat; si ya no está, uno nuevo de esa IA o el coordinador
  function destino(t,e){const S=estado(),c=e.ia!=='Cursor'&&[...open(t),...S.bots,...S.chats].find(c=>c.id===e.para||e.para===e.ia&&e.ia==='Claude'&&t.chat===c);return c||(e.ia==='Grok'?orq():{id:e.ia,ia:e.ia,title:e.ia,nochat:true})}

  const cabeza=(e,t)=>`<span class="de"><i style="background:${IA[e.ia]}"></i>${esc(de(e))} · ${when(e.t).toLowerCase()}</span>${t?`<button class="tit" data-va="${esc(t.file)}">${esc(t.title)}<small>Ver la tarea</small></button>`:''}`;
  function viva(t,g,con){const[e]=g,a=!MOVIL&&destino(t,e),va=ocupada===e.id,ids=esc(g.map(e=>e.id).join(' '));
    return`<div class="ent" data-f="${esc(t.file)}" data-ids="${ids}">${cabeza(e,con&&t)}${g.map(e=>`${e.q?`<p class="q">${esc(e.q)}</p>`:''}<p class="s">${esc(e.s)}</p>`).join('')}
<p class="m">${MOVIL?`${g.length>1?'Guardadas':'Guardada'}, sin entregar. ${e.ia} la${g.length>1?'s':''} recoge al volver a la tarea, o la${g.length>1?'s':''} abres tú en tu PC.`:`Sin entregar. Si ${e.ia} vuelve antes a la tarea, la${g.length>1?'s':''} recoge por su cuenta.`}</p>
<div class="acc">${MOVIL?'':`<button class="penv" data-en="abrir"${ocupada||!a?' disabled':''}>${va?'Enviando…':!a?'No encuentro su chat':a.nochat?'Abrir en '+a.ia:a.ia==='Grok'?'Abrir en Grok':'Enviar a su chat'}</button>`}<button class="quita" data-en="quitar"${va?' disabled':''}>Quitar</button></div></div>`}
  const hecha=(t,e,con)=>`<div class="ent ya" data-f="${esc(t.file)}" data-ids="${esc(e.id)}"><p class="lin">✓ ${con?`<b>${esc(t.title)}.</b> `:''}${esc(fin(e))}, ${when(e.fin.t).toLowerCase()}: «${esc(e.s)}»</p>${e.fin.via==='pc'?'<button class="quita" data-en="soltar">No se envió: dejarla en espera</button>':''}</div>`;
  const html=t=>{const g=grupos(t),h=hechas(t);return g.length+h.length?`<section id="pentrega"><div class="cab"><h3>Respuestas desde el móvil</h3></div>${g.map(l=>viva(t,l)).join('')}${h.map(e=>hecha(t,e)).join('')}</section>`:''};

  function pinta(){const S=estado(),l=S.tasks.flatMap(t=>grupos(t).map(g=>[t,g])).sort((a,b)=>a[1][0].t-b[1][0].t),h=S.tasks.flatMap(t=>hechas(t).map(e=>[t,e])).sort((a,b)=>b[1].fin.t-a[1].fin.t),b=$('#abre-entregas'),n=l.reduce((n,[,g])=>n+g.length,0);
    b.hidden=!n;b.innerHTML=`<b>${n}</b>por entregar`;if(pulsa)return;
    const x=l.length+h.length?`<h3>Respuestas desde el móvil</h3>${l.map(([t,g])=>viva(t,g,1)).join('')}${h.map(([t,e])=>hecha(t,e,1)).join('')}`:'',c=$('#bentrega');if(c.visto!==x){c.visto=x;c.innerHTML=x}}
  const repinta=async()=>{await load();pinta()};
  const cambia=(file,ids,que)=>post('/api/entrega',{file,ids,que});
  async function quita(file,ids){if(quieto())return;try{const r=await cambia(file,ids,'quitar');say(r.vuelve?'Quitada. Nadie la ha recibido, y la pregunta vuelve a estar abierta.':'Quitada. Nadie la ha recibido.',[],7000)}catch(e){say('No se quitó: '+e.message+'.')}await repinta()}
  // Primero se apunta y luego sale: así no la recoge la IA mientras tanto. Si no sale, vuelve a esperar
  async function entrega(file,ids){if(quieto()||ocupada)return;const t=tarea(file),l=t&&vivas(t).filter(e=>ids.includes(e.id)),a=l?.length&&destino(t,l[0]);if(!a)return;
    ocupada=l[0].id;pinta();const directo=a.ia==='Claude'&&!a.nochat,parte=directo?{}:undefined;
    try{await cambia(file,ids,'abrir');if(directo)say(`Enviando a «${a.title}»…`,[],95000);const ok=await deliver(a,carta(t,l,a),[],parte);
      if(ok){if(directo)say(`Entregado en «${a.title}».`);if(a.nochat&&!open(t).some(c=>c.ia===a.ia))espera(t,a.ia)}
      else if(parte?.duda)say(`Se cortó la conexión y no sé si llegó a «${a.title}». Míralo; si no está, déjala otra vez en espera.`,[],20000);
      else{await cambia(file,ids,'soltar');if(directo)say(`No se entregó: ${parte.por}. Sigue esperando.`)}}
    catch(e){say('No se abrió: '+e.message+'.')}finally{ocupada='';await repinta()}}

  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-en],[data-va]');if(!b)return;if(b.dataset.va){const t=tarea(b.dataset.va);return t&&abre(t)}
    const v=b.closest('.ent'),ids=v.dataset.ids.split(' '),f=v.dataset.f,que=b.dataset.en;b.blur();if(que==='abrir')entrega(f,ids);else if(que==='quitar')quita(f,ids);else if(!quieto())cambia(f,ids,'soltar').catch(e=>say('No se pudo: '+e.message+'.')).then(repinta)});
  $('#bentrega').addEventListener('pointerdown',()=>pulsa=true);for(const t of['pointerup','pointercancel'])addEventListener(t,()=>{if(pulsa){pulsa=false;setTimeout(pinta)}}); // repintar bajo el dedo se come el clic
  return{html,pinta,quita,ve:()=>$('#bentrega').scrollIntoView({block:'start'}),
    // Una línea para la tarjeta de la lista: la más reciente
    corto(t){const v=vivas(t).at(-1),h=hechas(t)[0];return v?`Guardada para ${de(v)}, sin entregar: «${v.s}»`:h?`${fin(h)}, ${when(h.fin.t).toLowerCase()}: «${h.s}»`:''}};
}
