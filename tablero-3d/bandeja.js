// «Por responder»: todas las preguntas abiertas en la columna, la que más espera primero, cada una con sus respuestas y su caja.
// Cuáles están abiertas lo dice preguntas.js; el envío es el de pregunta.js.
import {FREC} from './preguntas-extra.js';
import {marca} from './marca-turno.js';
const $=s=>document.querySelector(s),alFinal=r=>{r.focus({preventScroll:true});r.setSelectionRange(r.value.length,r.value.length)};

export function crearBandeja({esc,fuente,leida,viste,pregunta,tarea,abre}){
  $('#counts').insertAdjacentHTML('beforebegin','<button id="abre-bandeja" aria-expanded="false" aria-controls="bandeja"></button>');
  $('#panel').insertAdjacentHTML('afterend','<aside id="bandeja" aria-label="Preguntas por responder" hidden><div class="arriba"><h2>Por responder</h2><button class="x" aria-label="Cerrar">✕</button></div><p class="m" id="bcuantas" role="status"></p><div id="bofrece"></div><div id="blista"></div><p class="m" id="bviejas"></p></aside>');
  const el=$('#bandeja'),lista=$('#blista'),boton=$('#abre-bandeja'),fijo=$('#preguntan'),{firma,pastillas,caja,para,aviso,quita}=pregunta.partes;
  let cartas=[],pulsa=false; // en el orden en que se ven: no cambia hasta que se cierra la bandeja

  const bajo=()=>el.querySelector('.arriba').getBoundingClientRect().bottom; // lo que tapa la cabecera, que no se desliza
  // Lo que se está escribiendo, o lo primero que se ve, no se mueve de su sitio aunque cambie lo de arriba
  function quieto(fn){const y=e=>e.getBoundingClientRect().top,arriba=bajo(),a=document.activeElement,v=lista.contains(a)?a.closest('.pide'):[...lista.children].find(e=>e.getBoundingClientRect().bottom>arriba+4),antes=v&&y(v);fn();if(v?.isConnected)el.scrollTop+=(y(v)-antes)/(el.currentCSSZoom||1)}
  const escribiendo=v=>v.el.contains(document.activeElement)&&document.activeElement.matches('.presp');
  const linea=v=>pregunta.va(v)?`Enviando… «${v.va}»`:v.hecha||'';
  function html(v){const t=tarea(v.file),l=linea(v),{q}=v,s=pregunta.texto(v),fijo=!t?.suelto;
    if(l)return`<p class="lin"><b>${pregunta.va(v)?'':'✓ '}${esc(v.titulo)}</b> ${esc(l)}</p>`;
    return`<button class="tit" data-ir${t?.suelto?' title="Abre su chat"':''}>${esc(v.titulo)}<small>${t?.suelto?'Chat sin tarea':'Ver la tarea'}</small></button>${q?`${firma(q)}<p class="texto">${esc(q.texto)}</p>${pastillas(v)}`:'<p class="m">Esa pregunta ya no está abierta. Tu texto sigue aquí.</p>'}
${caja(v,s).replace('<button',q?FREC+'<button':'<button')}<p class="m">${esc(q?aviso(v):'Cópialo o bórralo.')}</p>${v.dicho?`<p class="dicho">${esc(v.dicho)}</p>`:''}
${!q||!fijo?'':v.a?`<details${v.mas?' open':''}><summary>Responder a otra IA</summary>${para(v)}${quita(v)}</details>`:para(v)+quita(v)}`}
  function dibuja(v,foco){const h=html(v);v.el.dataset.k=v.k;v.el.dataset.f=v.file;if(h===v.visto)return;v.visto=h;v.el.className='preg pide'+(linea(v)?' hecha':' abierta');v.el.innerHTML=h;pregunta.enlaza(v,v.el);viste(v.el);
    const r=v.el.querySelector('.presp');if(foco&&r)alFinal(r)}
  function nueva(q){const v={file:q.file,k:q.k,ids:q.ids,titulo:q.titulo,el:document.createElement('section'),
      pinta(foco){if(!v.el.isConnected)return;pregunta.ficha(v);v.visto='';quieto(()=>dibuja(v,foco||escribiendo(v)))},
      // Al enviar se pliega en el acto y la siguiente queda a mano
      sale(s,a,escrito){v.va=s;v.dicho='';const i=cartas.indexOf(v),sig=[...cartas.slice(i+1),...cartas.slice(0,i)].find(x=>!linea(x));dibuja(v);if(!sig)return;
        if(sig.el.getBoundingClientRect().top<bajo())sig.el.scrollIntoView({block:'start'});if(escrito){const r=sig.el.querySelector('.presp');alFinal(r);sig.el.scrollIntoView({block:'nearest'})}},
      llega(ok,s,a,guardada){v.hecha=ok?`${guardada?`Guardada para ${a.ia}, sin entregar`:'Contestada'}: «${s}»`:'';v.a_quien=a.l;v.dicho=ok?'':'No salió. Prueba otra vez.';quieto(()=>dibuja(v))}};
    v.el.addEventListener('toggle',e=>{if(e.target.isConnected)v.mas=e.target.open},true);return v}

  function pinta(){const todas=fuente.todas(),n=todas.length;
    boton.innerHTML=`<b>${n}</b>por responder`;fijo.hidden=!n;fijo.classList.toggle('leidas',todas.every(leida));fijo.innerHTML=`${marca('pregunta')}<b>${n}</b><span>${n===1?'pregunta':'preguntas'}</span>`;fijo.setAttribute('aria-label',`${n} por responder`);boton.classList.toggle('hay',!!n);boton.setAttribute('aria-expanded',!el.hidden);if(el.hidden)return;
    $('#bcuantas').textContent=n>1?`${n} preguntas. Primero, la que más espera${todas.some(leida)?'; las leídas, al final':''}.`:n?'Una pregunta.':'Nadie te pregunta nada ahora mismo. Cuando una IA lo haga, saldrá aquí.';
    const w=fuente.atrasadas();$('#bviejas').textContent=w?`Aquí no ${w>1?`salen ${w} chats sin tarea que preguntaron`:'sale un chat sin tarea que preguntó'} hace más de una semana.`:'';
    if(pulsa)return; // repintar bajo el dedo se come el clic
    quieto(()=>{const libres=new Set(todas);
      for(const v of cartas){const q=todas.find(q=>q.ids.some(i=>v.ids.includes(i)));if(q){libres.delete(q);v.ids=q.ids;v.file=q.file;v.k=q.k;v.titulo=q.titulo}
        if(escribiendo(v)&&!pregunta.va(v))continue;pregunta.ficha(v);
        if(q&&v.hecha&&!pregunta.va(v)){v.hecha='';v.dicho=`Enviado a ${v.a_quien}: «${v.va}». Esta pregunta sigue abierta.`}
        if(!q&&!v.hecha&&!pregunta.va(v)&&!pregunta.texto(v).trim()){v.hecha='Ya no espera respuesta.';pregunta.frena()}
        dibuja(v)}
      for(const q of libres){const v=pregunta.ficha(nueva(q));cartas.push(v);lista.append(v.el);dibuja(v)}});
    pregunta.boton()}

  function cierra(){if(el.hidden)return false;el.hidden=true;boton.setAttribute('aria-expanded',false);return true}
  function muestra(){cartas=cartas.filter(v=>pregunta.va(v)||pregunta.texto(v).trim()||pregunta.suelta(v)&&(v.el.remove(),0));
    const orden=new Map(fuente.todas().flatMap((q,i)=>q.ids.map(k=>[k,i])));el.hidden=false;pinta();
    cartas.sort((a,b)=>(orden.get(a.ids[0])??-1)-(orden.get(b.ids[0])??-1));lista.append(...cartas.map(v=>v.el));el.scrollTop=0}
  lista.addEventListener('click',e=>{if(!e.target.closest('[data-ir]'))return;const v=cartas.find(v=>v.el.contains(e.target)),t=tarea(v.file);if(!t)return;if(!t.suelto)pregunta.fija(v);abre(t)});
  el.addEventListener('pointerdown',()=>pulsa=true);for(const t of['pointerup','pointercancel'])addEventListener(t,()=>{if(pulsa){pulsa=false;setTimeout(pinta)}});el.addEventListener('focusout',()=>setTimeout(pinta));
  el.querySelector('.x').onclick=()=>{cierra();boton.focus()};
  return{pinta,cierra,muestra,get abierta(){return!el.hidden},
    // La ficha de esa pregunta, a la vista
    ve(ids){const v=cartas.find(v=>v.ids.some(i=>ids.includes(i)));v?.el.scrollIntoView({block:'start'});return!!v},
    muda(c){for(const v of cartas){v.file=c(v.file);v.ids=v.ids.map(c)}}};
}
