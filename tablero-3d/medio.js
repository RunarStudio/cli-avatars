// Un texto a medias sobre algo que otro programa puede cambiar: la nota entera, el siguiente paso o el nombre. crearMedio() no toca la página: la prueba medio.test.js.
const $=s=>document.querySelector(s),lf=x=>x.replace(/\r\n?/g,'\n');

// base: sobre qué se empezó a escribir. hoy: lo que hay en la nota. visto: lo nuevo que ya se enseñó al preguntar
export function crearMedio(base){
  let antes=null,visto=null,hoy=base=lf(base);
  return{mira(x){hoy=lf(x);if(visto!==hoy)visto=null},get base(){return base},get hoy(){return hoy},get fuera(){return hoy!==base},get pide(){return hoy!==base&&visto!==null},
    pregunta(){visto=hoy},sobre:()=>hoy===base?base:null,encima(){return this.pide?visto:null},
    toma(){antes=base;base=hoy;visto=null},vuelve(){base=antes;visto=null}};
}

// Bajo el texto de la nota que se está editando
export function crearAviso({m,ta,esc,guarda,cambia}){
  const el=$('#bfuera');let ve=false,mio=null,otra=false,falta=false,visto='';
  function pinta(){const b=(a,l,c='')=>`<button data-a="${a}"${c}>${l}</button>`,ya=new Set(m.base.split('\n')),L=m.hoy.split('\n').map(l=>l.trim()&&!ya.has(l)?`<mark>${esc(l)}</mark>`:esc(l));
    const h=falta?'<p>Esta nota ya no está en la carpeta. Copia tu texto antes de cerrar.</p>':mio!==null&&!m.fuera?`<p>Esto es lo nuevo. Tu texto sigue guardado aquí aparte.</p><div class="row">${b('vuelve','Volver a mi texto')}</div>`
      :!m.fuera?'':`<p>${m.pide?`No se ha guardado: la nota ha cambiado fuera${otra?' otra vez':''}. Si guardas igual, tu texto sustituye al nuevo.`:'La nota ha cambiado fuera mientras escribes. Tu texto sigue aquí.'}</p><div class="row">${b('ve',ve?'Ocultar lo nuevo':'Ver lo nuevo',` aria-expanded="${ve}"`)}${ve?b('toma','Quedarme con lo nuevo'):''}${m.pide?b('igual','Guardar igual'):''}${mio!==null?b('vuelve','Volver a mi texto'):''}</div>${ve?`<pre tabindex="0" aria-label="Lo que hay ahora en la nota">${L.join('\n')}</pre>${L.some(l=>l.startsWith('<mark>'))?'':'<p>Solo han quitado texto.</p>'}`:''}`;
    if(h===visto)return;const f=el.contains(document.activeElement)&&document.activeElement.dataset.a;visto=h;el.innerHTML=h;if(f)el.querySelector(`[data-a=${f}]`)?.focus();cambia()}
  el.onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(!a)return;if(a==='igual')return guarda(true);
    if(a==='ve')ve=!ve;if(a==='toma'){mio=ta.value;m.toma();ta.value=m.base;ve=false}if(a==='vuelve'){if(ta.value!==m.base&&!confirm('Hay cambios sin guardar. ¿Descartarlos?'))return;ta.value=mio;mio=null;m.vuelve()}
    pinta();if(a==='ve'&&ve){const p=el.querySelector('pre'),k=p.querySelector('mark');if(k)p.scrollTop=k.offsetTop-p.offsetTop-20;p.scrollIntoView({block:'nearest'})}else if(a!=='ve')ta.focus()};
  return{get aparte(){return mio!==null},mira(t){falta=!t;if(t)m.mira(t.body);pinta()},pregunta(){otra=m.preguntado;m.preguntado=true;m.pregunta();pinta();el.querySelector('[data-a=ve]')?.focus();el.scrollIntoView({block:'nearest'})}};
}

// «Siguiente paso»: lo escrito se queda hasta que se guarda o se descarta, también al cambiar de tarea o si falla
export function crearPaso({esc,tarea,write,say,no}){
  const p={},escribiendo=f=>document.activeElement?.id==='pnext'&&$('#panel').dataset.f===f;
  const linea=(f,x=p[f])=>!x||x.va?'':x.m.fuera?`<p>Lo han cambiado fuera. Ahora pone: ${x.m.hoy?`<b>${esc(x.m.hoy)}</b>`:'nada'}</p><div class="row"><button data-p="toma">Quedarme con lo nuevo</button><button data-p="igual">Guardar igual</button></div>`
    :escribiendo(f)?'':'<p>Sin guardar.</p><div class="row"><button data-p="igual">Guardar</button><button data-p="toma">Descartar</button></div>';
  function pinta(){const e=$('#pnfuera'),f=$('#panel').dataset.f;if(!e)return;if(p[f]?.m.fuera)p[f].m.pregunta();const h=linea(f);if(h!==e.visto){const sale=!e.visto&&h;e.visto=h;e.innerHTML=h;if(sale&&escribiendo(f))e.scrollIntoView({block:'nearest'})}}
  // Sin elegir no se escribe sobre lo que otro ha puesto
  async function guarda(f,elige){const x=p[f],t=tarea(f);if(!x||x.va||!t)return;const v=x.v.trim();if(v===t.next.trim()){delete p[f];return pinta()}
    if((elige&&x.m.fuera?x.m.encima():x.m.sobre())===null){no();return pinta()}
    x.va=true;pinta();const bien=await write(t,{next:v}),n=tarea(f);x.va=false;if(bien&&x.v.trim()===v)delete p[f];else if(bien)x.m=crearMedio(v);else if(n)x.m.mira(n.next);pinta()}
  function mira(){for(const f in p){const t=tarea(f);if(t){if(!p[f].va)p[f].m.mira(t.next)}else{const v=p[f].v;delete p[f];say(`La nota de «${f.slice(0,-3)}» ya no está. Escribías: «${v}»`,[],6e4)}}pinta()}
  return{mira,texto:t=>p[t.file]?.v??t.next,conTexto:f=>!!p[f],aMedias:()=>Object.keys(p).length>0,muda:pasa=>pasa(p),
    enlaza(t){const f=t.file,base=t.next,e=$('#pnext');
      e.addEventListener('input',()=>{const f=$('#panel').dataset.f;(p[f]??={m:crearMedio(base)}).v=e.value;if(e.value===p[f].m.base&&!p[f].m.fuera)delete p[f];mira()});
      e.onfocus=pinta;e.onblur=()=>setTimeout(pinta);e.onchange=()=>guarda($('#panel').dataset.f);
      $('#pnfuera').onclick=x=>{const a=x.target.closest('button')?.dataset.p,f=$('#panel').dataset.f;if(a==='igual')guarda(f,true);if(a==='toma'){delete p[f];e.value=tarea(f)?.next??'';$('#pcopia').disabled=!e.value;pinta()}};pinta()}};
}
