// «Última pregunta»: lo que una IA necesita de ti, sus respuestas y la única caja de la columna para escribir a las IAs.
import {MOVIL,llega,crece} from './movil.js';
const $=s=>document.querySelector(s);
const hace=ms=>{if(!ms)return'';const m=Math.round((Date.now()-ms)/6e4);return m<1?'ahora mismo':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:m<2880?'hace 1 día':`hace ${Math.round(m/1440)} días`};

export function crearPregunta({esc,IA,open,iaOf,orq,estado,drafts,sending,deliver,post,write,say,load,openOne,tarea,raiz,espera,apila,apunta,repinta}){
  const fijo={},contestadas={}; // fijo: a qué pregunta y a quién se responde en cada tarea, para que no cambien con texto a medias
  const clave=t=>'r:'+t.file,borrador=t=>drafts[clave(t)]||'';
  let vista=null,yendo=null,listo=0; // yendo: lo que se está enviando; listo: hasta cuándo no cuenta otro clic, por si era doble

  // Quien dejó la pregunta en la nota: su chat si solo puede ser uno
  function autor(t,{de,ia}){if(!ia||de!==ia)return ia==='Cursor'?ia:de;const l=open(t).filter(c=>c.ia===ia);return ia==='Cursor'?ia:l.length===1?l[0].id:l.length||ia==='Grok'?'':ia}
  // Todas las abiertas, la más nueva primero
  function preguntas(t){if(t.status==='done')return[];
    const l=open(t).filter(c=>c.asks&&!(contestadas[c.id]&&(c.working||(c.dialogo?.t||c.last)<=contestadas[c.id]))).map(c=>({k:c.id+'|'+c.asks,de:c.id,ia:c.ia,t:c.dialogo?.t||c.last,texto:c.asks,ops:c.dialogo?.ops||[],dialogo:c.dialogo}));
    if(t.duda){const de=autor(t,t.duda),suya=l.find(q=>q.de===de); // al acabar, el mismo chat suele repetirla sin opciones: va antes la de la nota
      l.push({k:'nota|'+t.pregunta_de+'|'+t.duda.texto,de,ia:t.duda.ia,t:t.duda.t,texto:t.duda.texto,ops:t.duda.ops,nota:1,orden:Math.max(t.duda.t,suya&&!suya.dialogo?suya.t+1:0)})}
    return l.sort((a,b)=>(b.orden||b.t)-(a.orden||a.t))}
  // Cada chat abierto de la tarea, y las IAs que aún no tienen uno. Cursor no deja escribir en un chat suyo: siempre es uno nuevo
  function destinos(t,q){const l=open(t),varios=ia=>l.filter(c=>c.ia===ia).length>1,nuevo=ia=>({id:ia,ia,title:ia,nochat:true,l:ia==='Cursor'?ia:ia+' (chat nuevo)'}),jefe=orq(),bot=q&&estado().bots.find(b=>b.id===q.de);
    const d=[...l.filter(c=>c.ia!=='Cursor'),...(bot&&!l.some(c=>c.id===bot.id)?[bot]:[])].map(c=>({...c,l:c.orq?'Grok (Coordinador)':c.ia==='Grok'||varios(c.ia)?c.ia+' · '+c.title:c.ia}));
    if(!l.some(c=>c.ia==='Claude'))d.push(nuevo('Claude'));d.push(nuevo('Cursor'));if(jefe&&!d.some(c=>c.id===jefe.id))d.push({...jefe,l:'Grok (Coordinador)'});
    return d.sort((a,b)=>(b.id===q?.de)-(a.id===q?.de))}
  function mira(t){const l=preguntas(t),f=fijo[t.file]||{},texto=borrador(t).trim(),q=f.k!=null&&(texto||l.some(x=>x.k===f.k))?l.find(x=>x.k===f.k)||null:l[0]||null;
    const d=destinos(t,q),c=t.chat&&!t.chat.archived&&t.chat.ia===iaOf(t)?t.chat:null,de=q?q.de:c&&(c.ia==='Cursor'?'Cursor':c.id);
    return{file:t.file,q,ida:!!(f.k&&texto&&!q),otras:l.filter(x=>x!==q),d,a:d.find(x=>x.id===(f.a!=null&&(texto||d.some(x=>x.id===f.a))?f.a:de))}}
  const fija=()=>fijo[vista.file]={k:vista.q?.k||'',a:vista.a?.id};

  const enSuChat=v=>v.a&&v.q?.dialogo&&v.q.de===v.a.id;
  const lejos=v=>MOVIL&&v.a&&(enSuChat(v)||!llega(v.a)); // desde el móvil no se le puede hacer llegar: se deja en la nota
  const alPulsar=v=>!v.a?'':lejos(v)?'Al pulsarla se apunta en la nota':enSuChat(v)?'Al pulsarla se abre su chat':v.a.nochat?'Al pulsarla se abre un chat nuevo con ella escrita':v.a.ia==='Grok'?'Al pulsarla se abre Grok con ella escrita':'Se envía al pulsarla';
  const rotulo=v=>!v.a?'Elige a quién':sending.has(v.a.id)||yendo?'Enviando…':lejos(v)?'Apuntar en la nota':enSuChat(v)?'Abrir su chat':v.a.nochat?'Abrir chat nuevo':v.a.ia==='Grok'?'Escribir en Grok':'Enviar';
  const aviso=({a,q},v)=>!a?q?.ops.length?'Elige a quién y luego pulsa una respuesta.':'':lejos(v)?`${enSuChat(v)?'Es una ventana de opciones: solo se contesta en su chat, en tu PC.':`A ${a.ia} solo se le escribe desde tu PC.`} Aquí queda apuntado en la nota${q?' y la pregunta sigue abierta':''}.`:enSuChat(v)?`Es una ventana de opciones${q.dialogo.mas?` con ${q.dialogo.mas+1} preguntas`:''}: solo se contesta en su chat.${q.dialogo.varias?' Allí puedes marcar varias.':''}`
    :a.nochat?`${a.ia==='Cursor'?'Cursor no deja contestar en un chat suyo: se':'Se'} abre uno nuevo con el texto escrito y tú pulsas Intro allí.`
    :a.ia==='Grok'?`Abre ${a.orq?'Grok':`«${a.title}» en Grok`} con el texto escrito y tú pulsas Intro allí.`:`Le llega a «${a.title}» en 10-30 s, si está en marcha. Tiene un coste pequeño.`;
  const firma=q=>`<span class="de"><i style="background:${IA[q.ia]||'var(--mute)'}"></i>${esc(q.ia||'Nota')}<span data-hace="${q.t}">${q.t?' · '+hace(q.t):''}</span></span>`;

  function html(t){const v=vista=mira(t),{q,a,d,otras,ida}=v,texto=borrador(t);
    if(t.status==='done'&&!open(t).length&&!texto)return'<section id="ppreg" hidden></section>';
    return`<section id="ppreg" class="preg${q?' abierta':''}">${q?`<div class="cab"><h3>Última pregunta</h3>${firma(q)}</div><p class="texto">${esc(q.texto)}</p>
${q.ops.length?`<div class="pills">${q.ops.map((o,i)=>`<button data-op="${i}" class="${o.rec?'rec':''}" title="${esc([o.rec&&'Recomendada',o.d,alPulsar(v)].filter(Boolean).join('. '))}"><b>${i+1}</b> ${esc(o.t)}</button>`).join('')}</div>`:''}`:ida?'<p class="m">Esa pregunta ya no está abierta. Tu texto sigue aquí.</p>':''}
<div class="caja"><textarea id="presp" rows="1" maxlength="3000" aria-label="${q?'Tu respuesta':'Mensaje para una IA'}" placeholder="${q?.ops.length?'O escribe':'Escribe'} ${q&&!q.ops.length?'tu respuesta':'el siguiente paso'}…">${esc(texto)}</textarea><button id="penv"></button></div>
<div class="para" role="group" aria-label="${q?'Responder a':'Escribir a'}"><span>${q?'Responder a':'Escribir a'}</span>${d.map(x=>`<button data-a="${esc(x.id)}" aria-pressed="${x===a}" style="--c:${IA[x.ia]}">${esc(x.l)}${q&&q.de===x.id?' · quien preguntó':''}</button>`).join('')}</div>
<p class="m">${esc(aviso(v,v))}</p>
${otras.length?`<div class="otras"><p class="m">${otras.length>1?`Otras ${otras.length} preguntas abiertas`:'Otra pregunta abierta'}</p>${otras.map((x,i)=>`<button data-q="${i}">${firma(x)}<span class="corta">${esc(x.texto)}</span></button>`).join('')}</div>`:''}
${q?.nota?'<button class="quita" data-quita>Quitar sin contestar</button>':''}</section>`}

  // Lo que cambia al escribir o al enviar, sin tocar el foco
  function boton(){const b=$('#penv');if(!b||!vista)return;b.textContent=rotulo(vista);b.disabled=!vista.a||!!yendo||sending.has(vista.a.id);
    document.querySelectorAll('#ppreg [data-op]').forEach(p=>{p.disabled=b.disabled;p.classList.toggle('va',yendo?.k===vista.q.k&&yendo.s===vista.q.ops[p.dataset.op].t)})}
  function pinta(foco){const t=tarea(vista.file),e=$('#ppreg');if(!t||!e)return;e.outerHTML=html(t);enlaza();const r=$('#presp');if(foco&&r){r.focus({preventScroll:true});r.setSelectionRange(r.value.length,r.value.length)}}

  // op: la respuesta de una pastilla. Sale sola: lo que haya a medias en la caja ni se envía ni se pierde
  async function envia(op){const v=vista,{q,a,file}=v,t=tarea(file),caja=$('#presp'),s=op||caja.value.trim();if(!t||!a||yendo||sending.has(a.id))return;
    if(q&&!preguntas(t).some(x=>x.k===q.k)){say('Esa pregunta ya no está abierta. Mira qué ha cambiado antes de enviar.');return pinta(!op)}
    if(lejos(v)&&s)return anota(t,q,a,s,!op);
    if(enSuChat(v)){let ok=!s;if(s)try{await navigator.clipboard.writeText(s);ok=true}catch{}openOne(a);if(ok&&!op){delete drafts[clave(t)];delete fijo[file]}pinta();return say(s?`Elige allí «${s}»${ok?', o pégalo: está copiado':''}. La pregunta sigue aquí hasta que la contestes.`:'Elige allí tu respuesta. La pregunta sigue aquí hasta que la contestes.')}
    if(!s)return caja.focus();
    fija();yendo={k:q?.k,s};boton();let ok=false;
    try{ok=await deliver(a,carta(t,q,a,s),[['Apuntar en la nota',()=>anota(tarea(file),q,a,s,!op),1]]);if(!ok)return;
      if(['',s].includes(borrador(t).trim())){delete drafts[clave(t)];delete fijo[file]}
      if(q&&q.de===a.id&&!a.nochat)contestadas[a.id]=Date.now();
      if(a.nochat&&!open(t).some(c=>c.ia===a.ia))espera(t,a.ia);
      if(q?.nota)try{const r=await post('/api/contestada',{file,pregunta:q.texto,linea:`${q.ia?q.ia+' preguntó':'Pregunta'}: «${q.texto}» Respuesta, a ${a.l}: ${s}`});if(r.prev.pregunta)apila({file,set:r.prev});await load()}catch(e){say('El mensaje salió, pero la nota no se pudo actualizar: '+e.message+'.')}
    }finally{yendo=null;if(ok){listo=Date.now()+700;repinta()}else boton()}}
  // Deja la respuesta escrita en la nota, sin quitar la pregunta: la IA aún no la ha recibido
  async function anota(t,q,a,s,caja){if(!t||yendo)return;yendo={k:q?.k,s};boton();
    try{await apunta(t.file,`Para ${a.l}, desde el móvil y sin enviar${q?`. A «${q.texto}»`:''}: ${s}`);if(caja){delete drafts[clave(t)];delete fijo[t.file]}say(`Apuntado en la nota. ${a.ia} no lo ha recibido: envíaselo desde tu PC.`)}
    catch(e){say('No se apuntó: '+e.message+'.')}finally{yendo=null;listo=Date.now()+700;repinta()}}
  // Quien preguntó en su chat recibe solo la respuesta; a los demás les hace falta saber de qué se habla
  function carta(t,q,a,s){if(!a.nochat&&(q?q.de===a.id&&!q.nota:!a.orq))return s;
    return[`Tarea «${t.title}». Nota: ${t.path.replace(/\\/g,'/')}`,q&&`${q.ia?'Pregunta de '+q.ia:'Pregunta abierta'}: «${q.texto}»`,q?'Respuesta: '+s:s,a.orq&&q?.de!==a.id&&'Pásaselo al bot que la lleva; si no hay ninguno, elige tú.',a.nochat&&`Lee antes la nota y ${raiz()}/AGENTS.md. Firma al empezar: node "${raiz()}/tarea.js" empezar ${a.ia} "${t.title}"`].filter(Boolean).join('\n')}

  function enlaza(){const e=$('#ppreg'),r=$('#presp');if(!r)return;boton();crece(r);
    r.oninput=()=>{crece(r);drafts['r:'+vista.file]=r.value;fija();boton()};
    r.onkeydown=x=>{if(x.key==='Enter'&&!x.shiftKey&&!x.isComposing){x.preventDefault();envia()}};
    $('#penv').onclick=()=>Date.now()>listo&&envia();
    e.onclick=x=>{const b=x.target.closest('button')?.dataset,t=tarea(vista.file);if(!b||!t||Date.now()<listo)return;
      if(b.op){listo=Date.now()+700;envia(vista.q.ops[b.op].t)}
      if(b.a){fija();fijo[t.file].a=b.a;pinta(1)}
      if(b.q){fijo[t.file]={k:vista.otras[b.q].k};pinta(1)}
      if('quita'in b)write(t,{pregunta:'',respuestas:'',pregunta_de:''}).then(ok=>ok&&say('Pregunta quitada de la nota. Nadie ha recibido respuesta.',[],6000))}}
  setInterval(()=>document.querySelectorAll('#ppreg [data-hace]').forEach(e=>{if(+e.dataset.hace)e.textContent=' · '+hace(+e.dataset.hace)}),3e4);
  function muda(c,pasa){pasa(fijo);if(vista)vista.file=c(vista.file)}
  return{muda,html,enlaza,boton,olvida:f=>{if(!drafts['r:'+f]?.trim())delete fijo[f]}};
}
