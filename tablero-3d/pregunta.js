// «Última pregunta»: lo que una IA necesita de ti, sus respuestas y la única caja de la columna para escribir a las IAs.
import {MOVIL,llega,crece} from './movil.js';
import {htmlSugeridas,conComentario} from './sugeridas.js';
import {puedeGuardar,payloadPaso,frasePaso,opcionesBot,botElegido} from './compositor.js';
import {marcaElegida} from './tactil.js';
const $=s=>document.querySelector(s);
const hace=ms=>{if(!ms)return'';const m=Math.round((Date.now()-ms)/6e4);return m<1?'ahora mismo':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:m<2880?'hace 1 día':`hace ${Math.round(m/1440)} días`};

export function crearPregunta({esc,IA,open,iaOf,orq,estado,fuente,drafts,sending,deliver,post,write,say,load,openOne,tarea,raiz,espera,apila,apunta,contestada,quitaGuardada,repinta,pliega,alHecho,alContestar}){
  // Una vista es una pregunta con su caja: la de la columna o una ficha de la bandeja. fijo: a qué pregunta y a quién responde el texto a medias de cada tarea
  const fijo={},yendo=new Map(),fichas=new Set(); // yendo: lo que se está enviando, por pregunta
  const clave=t=>'r:'+t.file,borrador=t=>drafts[clave(t)]||'',id=v=>v.file+'|'+(v.k??v.q?.k??'');
  const comentarios=new Map(); // el que va detrás de la opción que se pulse, por pregunta. No es el texto a medias de la caja
  const dicha=(v,op)=>conComentario(op?.t,comentarios.get(id(v)));
  const perdidas=new Map(); // la respuesta que no se guardó, por pregunta: se queda dicha hasta que entre
  let enComent='',vista=null,listo=0; // listo: hasta cuándo no cuenta otro clic, por si era doble

  // Cada chat abierto de la tarea, y las IAs que aún no tienen uno. Cursor no deja escribir en un chat suyo: siempre es uno nuevo
  function destinos(t,q){if(t.suelto)return[{...t.suelto,l:t.suelto.ia}];const l=open(t),varios=ia=>l.filter(c=>c.ia===ia).length>1,nuevo=ia=>({id:ia,ia,title:ia,nochat:true,l:ia==='Cursor'?ia:ia+' (chat nuevo)'}),jefe=orq(),bot=q&&estado().bots.find(b=>b.id===q.de);
    const d=[...l.filter(c=>c.ia!=='Cursor'),...(bot&&!l.some(c=>c.id===bot.id)?[bot]:[])].map(c=>({...c,l:c.orq?'Grok (Coordinador)':c.ia==='Grok'||varios(c.ia)?c.ia+' · '+c.title:c.ia}));
    if(!l.some(c=>c.ia==='Claude'))d.push(nuevo('Claude'));d.push(nuevo('Cursor'));if(jefe&&!d.some(c=>c.id===jefe.id))d.push({...jefe,l:'Grok (Coordinador)'});
    return d.sort((a,b)=>(b.id===q?.de)-(a.id===q?.de))}
  // La de clave k. Si ahora está en la nota y en su chat, tiene otra clave y es la misma: su texto la sigue
  function busca(t,k,l=fuente.de(t)){const q=l.find(x=>x.k===k||x.ids.includes(k)),p=t.file+'|';if(q&&q.k!==k){if(fijo[t.file]?.k===k)fijo[t.file].k=q.k;if(drafts[p+k]){drafts[p+q.k]=drafts[p+k];delete drafts[p+k]}}return q||null}
  function mira(t){const l=fuente.de(t),f=fijo[t.file]||{},texto=borrador(t).trim(),suya=f.k!=null&&busca(t,f.k,l),q=f.k!=null&&(texto||suya)?suya:l[0]||null;
    const d=destinos(t,q),c=t.chat&&!t.chat.archived&&t.chat.ia===iaOf(t)?t.chat:null,de=q?q.de:c&&(c.ia==='Cursor'?'Cursor':c.id);
    return{file:t.file,q,ida:!!(f.k&&texto&&!q),otras:l.filter(x=>x!==q),d,a:d.find(x=>x.id===(f.a!=null&&(texto||d.some(x=>x.id===f.a))?f.a:de)),pinta}}
  // Una ficha tiene siempre la misma pregunta, k. a: a quién se eligió responder en ella
  function ficha(v){const t=tarea(v.file);v.q=t?busca(t,v.k):null;if(v.q)v.k=v.q.k;v.d=t?destinos(t,v.q):[];const f=fijo[v.file],de=v.elegido??(f?.k===v.k?f.a:null);v.a=v.d.find(x=>x.id===de)||v.d.find(x=>x.id===v.q?.de);fichas.add(v);return v}

  // El texto a medias va con su pregunta. En «r:» está el de la última en la que se escribió, que es el que sigue en la columna; los demás esperan en su clave
  const texto=v=>v.k==null||fijo[v.file]?.k===v.k?drafts['r:'+v.file]||'':drafts[v.file+'|'+v.k]||'';
  function elige(file,k,a){const r='r:'+file,f=fijo[file],p=file+'|';if(f?.k!==k){const s=drafts[r];delete drafts[r];if(f&&s?.trim())drafts[p+f.k]=s;if(drafts[p+k]){drafts[r]=drafts[p+k];delete drafts[p+k]}}fijo[file]={k,a}}
  function escribe(v,s){elige(v.file,v.k??v.q?.k??fijo[v.file]?.k??'',v.a?.id);drafts['r:'+v.file]=s}
  // Sin texto en «r:», sube el primero de los que esperan
  function sube(file){const r='r:'+file,p=file+'|';if(drafts[r]?.trim())return;delete fijo[file];const otra=Object.keys(drafts).find(x=>x.startsWith(p)&&drafts[x].trim());if(otra){drafts[r]=drafts[otra];fijo[file]={k:otra.slice(p.length)};delete drafts[otra]}}
  function borra(v){if(v.k==null||fijo[v.file]?.k===v.k){delete drafts['r:'+v.file];sube(v.file)}else delete drafts[v.file+'|'+v.k]}
  // Un chat suelto que entra en una tarea se lleva su texto
  function asienta(){for(const r of Object.keys(drafts)){if(!r.startsWith('r:chat|'))continue;const f=r.slice(2),t=estado().tasks.find(t=>open(t).some(c=>'chat|'+c.id===f));if(!t)continue;const s=drafts[r],x=fijo[f];delete drafts[r];delete fijo[f];if(borrador(t).trim())drafts[t.file+'|'+x.k]=s;else{drafts[clave(t)]=s;fijo[t.file]=x}}}

  const enSuChat=v=>v.a&&v.q?.dialogo&&v.q.de===v.a.id;
  const lejos=v=>MOVIL&&v.a&&(enSuChat(v)||!llega(v.a)); // desde el móvil no se le puede hacer llegar: se deja en la nota
  const sinNota=v=>lejos(v)&&!!tarea(v.file)?.suelto; // un chat sin tarea no tiene nota donde dejarla
  const guarda=v=>lejos(v)&&!enSuChat(v); // queda en su tarea hasta que la IA la recoge o se abre en el PC
  const alPulsar=v=>!v.a||sinNota(v)?'':guarda(v)?`Al pulsarla se guarda para ${v.a.ia}`:lejos(v)?'Al pulsarla se apunta en la nota':enSuChat(v)?'Al pulsarla se abre su chat':v.a.nochat?'Al pulsarla se abre un chat nuevo con ella escrita':v.a.ia==='Grok'?'Al pulsarla se abre Grok con ella escrita':'Se envía al pulsarla';
  const rotulo=v=>!v.a?'Elige a quién':sending.has(v.a.id)||yendo.has(id(v))?'Enviando…':sinNota(v)?'En tu PC':guarda(v)?'Guardar para '+v.a.ia:lejos(v)?'Apuntar en la nota':enSuChat(v)?'Abrir su chat':v.a.nochat?'Abrir chat nuevo':v.a.ia==='Grok'?'Escribir en Grok':'Enviar';
  const aviso=v=>{const{a,q}=v;return!a?q?.ops.length?'Elige a quién y luego pulsa una respuesta.':'':sinNota(v)?'Es una ventana de opciones: solo se contesta en su chat, en tu PC.':guarda(v)?`Desde aquí no puedo ${a.ia==='Claude'?'abrir un chat de Claude':'escribir a '+a.ia}. Se guarda en la tarea${q?' y la pregunta se cierra':''}: ${a.ia} la recoge al volver a ella, o la abres tú en tu PC.`:lejos(v)?`Es una ventana de opciones: solo se contesta en su chat, en tu PC. Aquí queda apuntado en la nota${q?' y la pregunta sigue abierta':''}.`:enSuChat(v)?`Es una ventana de opciones${q.dialogo.mas?` con ${q.dialogo.mas+1} preguntas`:''}: solo se contesta en su chat.${q.dialogo.varias?' Allí puedes marcar varias.':''}`
    :a.nochat?`${a.ia==='Cursor'?'Cursor no deja contestar en un chat suyo: se':'Se'} abre uno nuevo con el texto escrito y tú pulsas Intro allí.`
    :a.ia==='Grok'?`Abre ${a.orq?'Grok':`«${a.title}» en Grok`} con el texto escrito y tú pulsas Intro allí.`:`Le llega a «${a.title}» en 10-30 s, si está en marcha. Tiene un coste pequeño.`};
  const firma=q=>`<span class="de"><i style="background:${IA[q.ia]||'var(--mute)'}"></i>${esc(q.ia||'Nota')}<span data-hace="${q.t}">${q.t?' · '+hace(q.t):''}</span></span>`;
  const perdida=v=>perdidas.has(id(v))?`<p class="perdida" role="alert"><span>Tu respuesta «${esc(perdidas.get(id(v)).s)}» no se ha guardado.</span><button type="button" data-repite>Reintentar</button></p>`:'';
  const pastillas=v=>perdida(v)+htmlSugeridas(v.q?.ops,{esc,alPulsar:alPulsar(v)})+(v.q?.ops.length&&!enSuChat(v)?'<div class="coment"><button type="button" data-coment>Añadir comentario</button><input maxlength="1000" autocomplete="off" aria-label="Comentario para la opción que pulses" placeholder="Comentario, y pulsa una opción" hidden></div>':'');
  const caja=(v,s='',ids='')=>`<div class="caja"><textarea class="presp"${ids&&' id="presp"'} rows="1" maxlength="3000" aria-label="${v.q?'Tu respuesta':'Siguiente paso'}" placeholder="${v.q?.ops.length?'O escribe tu respuesta':'Escribe'} ${v.q&&!v.q.ops.length?'tu respuesta':'el siguiente paso'}…">${esc(s)}</textarea><button type="button" class="penv main"${ids&&' id="penv"'}>${v.q||v.a?'Enviar':'Guardar paso'}</button></div>`;
  const para=({q,a,d})=>`<div class="para" role="group" aria-label="${q?'Responder a':'Escribir a'}"><span>${q?'Responder a':'Escribir a'}</span>${d.map(x=>`<button data-a="${esc(x.id)}" aria-pressed="${x===a}" style="--c:${IA[x.ia]}">${esc(x.l)}${q&&q.de===x.id?' · quien preguntó':''}</button>`).join('')}</div>`;
  const quita=v=>v.q?.nota?'<button class="quita" data-quita>Quitar sin contestar</button>':'';

  function html(t){const v=vista=mira(t),{q,otras,ida}=v,s=borrador(t);
    if(t.status==='done'&&!open(t).length&&!s)return'<section id="ppreg" hidden></section>';
    return`<section id="ppreg" class="preg${q?' abierta':''}">${q?`<div class="cab"><h3>Última pregunta</h3>${firma(q)}</div><p class="texto">${esc(q.texto)}</p>
${pastillas(v)}`:ida?'<p class="m">Esa pregunta ya no está abierta. Tu texto sigue aquí.</p>':''}
${caja(v,s,1)}
${para(v)}
<p class="m">${esc(aviso(v))}</p>
<p class="sug-estado" role="status" hidden></p>
${otras.length?`<div class="otras"><p class="m">${otras.length>1?`Otras ${otras.length} preguntas abiertas`:'Otra pregunta abierta'}</p>${otras.map((x,i)=>`<button data-q="${i}">${firma(x)}<span class="corta">${esc(x.texto)}</span></button>`).join('')}</div>`:''}
${quita(v)}</section>`}

  // Lo que cambia al escribir o al enviar, sin tocar el foco
  function boton(){for(const v of[vista,...fichas]){if(!v?.el?.isConnected)continue;const b=v.el.querySelector('.penv'),texto=(v.el.querySelector('.presp')?.value||'').trim(),soloGuarda=!v.q&&!v.a;
    const no=soloGuarda?!puedeGuardar({texto,bot:v.a,enviando:yendo.has(id(v))}):!v.a||yendo.has(id(v))||sending.has(v.a.id)||sinNota(v)||(!v.q&&!texto);
    if(b){b.textContent=yendo.has(id(v))?(soloGuarda?'Guardando…':'Enviando…'):soloGuarda?'Guardar paso':rotulo(v);b.disabled=no}
    v.el.querySelectorAll('[data-op]').forEach(p=>{const on=!!v.q&&yendo.has(id(v))&&yendo.get(id(v))===dicha(v,v.q.ops[p.dataset.op]);p.disabled=no||!v.q;p.classList.toggle('va',on);if(on)marcaElegida(p)})}}
  function pinta(foco){const t=tarea(vista.file),e=$('#ppreg');if(!t||!e)return;e.outerHTML=html(t);enlaza();const r=$('#presp');if(foco&&r){r.focus({preventScroll:true});r.setSelectionRange(r.value.length,r.value.length)}}

  // op: la respuesta de una pastilla. Sale sola: lo que haya a medias en la caja ni se envía ni se pierde
  async function asigna(v){const t=tarea(v.file),r=v.el.querySelector('.presp'),s=(r?.value||'').trim(),bot=v.a,y=id(v);if(!t||yendo.has(y)||!puedeGuardar({texto:s,bot}))return r?.focus();
    const ops=opcionesBot(estado().bots),elegido=bot?.id&&ops.some(o=>o.id===bot.id)?bot:botElegido(ops,bot?.ia||'');
    const set=payloadPaso({texto:s,bot:bot?.ia?{id:bot.id,ia:bot.ia,title:bot.title||bot.ia,l:bot.l||bot.title||bot.ia}:elegido});
    if(!Object.keys(set).length)return;
    yendo.set(y,s||bot?.l||'');boton();let ok=false;
    try{ok=await write(t,set);if(ok){if(r)r.value='';borra(v);say(frasePaso(set,bot?.ia?bot:elegido),[],5000);await load()}}
    finally{yendo.delete(y);if(ok)repinta();else boton()}}
  async function envia(v,op){let{q}=v;const{a,file}=v,t=tarea(file),r=v.el.querySelector('.presp'),s=op||r.value.trim(),y=id(v);if(!t)return;
    if(!q&&!op&&!a)return asigna(v);
    if(!a||yendo.has(y)||sending.has(a.id)||sinNota(v))return;
    const viva=q&&fuente.de(t).find(x=>x.ids.some(i=>q.ids.includes(i)));if(q&&!viva||v.k!=null&&!q){say('Esa pregunta ya no está abierta. Mira qué ha cambiado antes de enviar.');return v.pinta(!op)}
    q=viva;if(lejos(v)&&s)return(enSuChat(v)?anota:deja)(v,t,q,a,s,!op);
    if(enSuChat(v)){let ok=!s;if(s)try{await navigator.clipboard.writeText(s);ok=true}catch{}openOne(a);if(ok&&!op)borra(v);v.pinta();return say(s?`Elige allí «${s}»${ok?', o pégalo: está copiado':''}. La pregunta sigue aquí hasta que la contestes.`:'Elige allí tu respuesta. La pregunta sigue aquí hasta que la contestes.')}
    if(!s)return r.focus();
    if(!q){const bot=a.ia?{id:a.id,ia:a.ia,title:a.title||a.ia,l:a.l||a.title||a.ia}:null,set=payloadPaso({texto:s,bot});if(Object.keys(set).length)try{await write(t,set);t=tarea(file)||t}catch{}}
    if(v.k==null)fijo[file]={k:q?.k||'',a:a.id};yendo.set(y,s);boton();if(v.sale){listo=Date.now()+700;v.sale(s,a,!op)}let ok=false,porPlegar=op&&!v.sale; // la bandeja ya la ha plegado en sale()
    const dobla=async()=>{if(porPlegar){porPlegar=false;await pliega(v.el)}};
    try{ok=await deliver(a,carta(t,q,a,s),t.suelto?[]:[['Guardarla para '+a.ia,()=>deja(v,tarea(v.file),q,a,s,!op),1]]);if(!ok)return;
      if(['',s].includes(texto(v).trim()))borra(v);
      if(q)contestada(q);if(q&&q.de===a.id&&!a.nochat)fuente.contesta(a.id);
      if(a.nochat&&!open(t).some(c=>c.ia===a.ia))espera(t,a.ia);
      if(q)alContestar?.({file:v.file,pregunta:q.texto,respuesta:s,ia:q.ia||a.ia,cuando:Date.now(),nota:!!q.nota});
      if(q?.nota)try{const r=await post('/api/contestada',{file:v.file,pregunta:q.nota,linea:`${q.ia?q.ia+' preguntó':'Pregunta'}: «${q.texto}» Respuesta, a ${a.l}: ${s}`});if(r.prev.pregunta)apila({file:v.file,set:r.prev});await dobla();await load()}catch(e){say('El mensaje salió, pero la nota no se pudo actualizar: '+e.message+'.')}
    }finally{yendo.delete(y);if(ok)comentarios.delete(y);v.llega?.(ok,s,a);if(ok&&v.k==null)listo=Date.now()+700;if(ok){alHecho?.(file,a?.ia);await dobla();repinta()}else{v.el?.querySelectorAll('.elegida').forEach(p=>{p.classList.remove('elegida','va');p.setAttribute('aria-pressed','false')});boton()}}}
  // La respuesta espera en su tarea y la pregunta se cierra. nro: el mismo si se repite porque se cortó la conexión
  const nro=new Map();
  async function deja(v,t,q,a,s,caja){const y=id(v),k=y+'|'+a.id+'|'+s;if(!t||yendo.has(y))return;if(!nro.has(k))nro.set(k,Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8));const n=nro.get(k);yendo.set(y,s);boton();let ok=false;
    try{await post('/api/guardada',{file:t.file,id:n,...(q?.nota&&{pregunta:q.nota}),q:q?.texto,de:q?.ia,propia:q?.de===a.id,para:a.id,ia:a.ia,l:a.l,bot:a.ia==='Grok'?a.title:'',s});ok=true;nro.delete(k);perdidas.delete(y);if(caja)borra(v);if(q)contestada(q);if(q)alContestar?.({file:t.file,pregunta:q.texto,respuesta:s,ia:q.ia||a.ia,cuando:Date.now(),nota:!!q.nota});
      say(`Guardada. ${a.ia} aún no la ha recibido: la recoge al volver a la tarea, o la abres tú en tu PC.`,[['Deshacer',()=>quitaGuardada(t.file,[n])]],12000);if(!caja)await pliega(v.el);await load()}
    catch(e){perdidas.set(y,{s,va:v=>deja(v,tarea(v.file),v.q,a,s,caja)});say('No se guardó: '+e.message+'.')}finally{yendo.delete(y);if(ok)comentarios.delete(y);v.llega?.(ok,s,a,1);listo=Date.now()+700;repinta();if(!ok&&v.k!=null)v.pinta()}}
  // Deja la respuesta escrita en la nota, sin quitar la pregunta: la IA aún no la ha recibido
  async function anota(v,t,q,a,s,caja){const y=id(v);if(!t||yendo.has(y))return;yendo.set(y,s);boton();
    try{await apunta(t.file,`Para ${a.l}, desde el móvil y sin enviar${q?`. A «${q.texto}»`:''}: ${s}`);perdidas.delete(y);if(caja)borra(v);v.dicho=`Apuntado en la nota para ${a.l}: «${s}». La pregunta sigue abierta.`;say(`Apuntado en la nota. ${a.ia} no lo ha recibido: envíaselo desde tu PC.`)}
    catch(e){perdidas.set(y,{s,va:v=>anota(v,tarea(v.file),v.q,a,s,caja)});say('No se apuntó: '+e.message+'.')}finally{yendo.delete(y);listo=Date.now()+700;repinta();if(v.k!=null)v.pinta()}}
  // Quien preguntó en su chat recibe solo la respuesta; a los demás les hace falta saber de qué se habla
  function carta(t,q,a,s,l){if(!l&&!a.nochat&&(q?q.de===a.id&&!q.nota:!a.orq))return s;
    l??=[{q:q?.texto,de:q?.ia,s,propia:q?.de===a.id}];
    return[`Tarea «${t.title}». Nota: ${t.path.replace(/\\/g,'/')}`,...l.flatMap(e=>e.q?[`${e.de?'Pregunta de '+e.de:'Pregunta abierta'}: «${e.q}»`,'Respuesta: '+e.s]:[e.s]),l.length>1&&'Si dos se contradicen, vale la última.',a.orq&&!l.some(e=>e.propia)&&'Pásaselo al bot que la lleva; si no hay ninguno, elige tú.',a.nochat&&`Lee antes la nota y ${raiz()}/AGENTS.md. Firma al empezar: node "${raiz()}/tarea.js" empezar ${a.ia} "${t.title}"`].filter(Boolean).join('\n')}

  // Abierto mientras tenga algo o se esté en él; el repintado no se lo lleva
  function comenta(v,el){const c=el.querySelector('.coment'),i=c?.lastChild,y=id(v);if(!c)return;const abre=comentarios.has(y);c.firstChild.hidden=abre;i.hidden=!abre;i.value=comentarios.get(y)||'';
    i.oninput=()=>comentarios.set(y,i.value);i.onclick=e=>e.stopPropagation();i.onfocus=()=>enComent=y;i.onblur=()=>setTimeout(()=>{if(!i.isConnected)return;enComent='';if(!i.value.trim()){comentarios.delete(y);comenta(v,el)}});
    if(abre&&enComent===y&&document.activeElement===document.body){i.focus({preventScroll:true});i.setSelectionRange(i.value.length,i.value.length)}}
  function enlaza(v=vista,el=$('#ppreg')){const r=el?.querySelector('.presp');v.el=el;if(!el)return;comenta(v,el);boton();
    if(r){crece(r);r.oninput=()=>{crece(r);escribe(v,r.value);boton()};
    r.onkeydown=x=>{if(x.key==='Enter'&&!x.shiftKey&&!x.isComposing){x.preventDefault();envia(v)}};
    el.querySelector('.penv').onclick=()=>Date.now()>listo&&envia(v)}
    el.onclick=x=>{const b=x.target.closest('button')?.dataset,t=tarea(v.file);if(!b||!t||Date.now()<listo)return;
      if(b.op){listo=Date.now()+700;const chip=x.target.closest('[data-op]');marcaElegida(chip);const est=el.querySelector('.sug-estado');if(est){est.hidden=false;est.textContent='Enviando «'+dicha(v,v.q.ops[b.op])+'»…'}envia(v,dicha(v,v.q.ops[b.op]))}
      if('repite'in b)return perdidas.get(id(v))?.va(v);
      if('coment'in b){comentarios.set(id(v),'');comenta(v,el);el.querySelector('.coment input').focus()}
      if(b.a){if(v.k==null)fijo[t.file]={k:v.q?.k||'',a:b.a};else{v.elegido=b.a;if(fijo[t.file]?.k===v.k)fijo[t.file].a=b.a}v.pinta(1)}
      if(b.q){const k=v.otras[b.q].k;if(drafts[t.file+'|'+k])elige(t.file,k);else fijo[t.file]={k};v.pinta(1)}
      if('quita'in b)write(t,{pregunta:'',respuestas:'',pregunta_de:''}).then(ok=>ok&&say('Pregunta quitada de la nota. Nadie ha recibido respuesta.',[],6000))}}
  setInterval(()=>document.querySelectorAll('.preg [data-hace]').forEach(e=>{if(+e.dataset.hace)e.textContent=' · '+hace(+e.dataset.hace)}),3e4);
  function muda(c,pasa){pasa(fijo);pasa(yendo);for(const[k,x]of[...perdidas]){const f=k.slice(0,k.indexOf('.md|')+3);if(c(f)!==f){perdidas.delete(k);perdidas.set(c(f)+k.slice(f.length),x)}}for(const v of[vista,...fichas])if(v)v.file=c(v.file)}
  return{muda,html,enlaza,boton,asienta,cartas:(t,l,a)=>carta(t,null,a,'',l),olvida:f=>{if(!drafts['r:'+f]?.trim())sube(f)},
    // Para la bandeja y la lista. fija: que la columna de esa tarea se abra por esta pregunta; frena: que no cuente un clic si algo se acaba de mover
    ficha,texto,partes:{firma,pastillas,caja,para,aviso,quita},va:v=>yendo.get(id(v)),suelta:v=>fichas.delete(v),fija:v=>elige(v.file,v.k,v.a?.id),frena(){listo=Date.now()+500}};
}
