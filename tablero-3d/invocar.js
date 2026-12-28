// Llamar a una IA a propósito. Asignar solo escribe en la nota; esto es lo que la despierta.
import {MOVIL,llega} from './movil.js';
import {crearVarias} from './varias.js';
export const COORDINADOR='Grok (Coordinador)';
export function crearInvocar({esc,IA,store,iaOf,ias,open,orq,toOrq,mateOn,without,write,tarea,say,deliver,sel,openOne,relay,passTo,joinText,relayText,fit,repinta,alInvocar}){
  const nombre=w=>w==='Grok'?COORDINADOR:w,chatDe=(t,w)=>open(t).find(m=>m.ia===w),equipo=t=>t.team.length?`También trabajan en ella: ${t.team.map(m=>m.ia).join(', ')}. No repitas su parte.`:'';
  const asignada=t=>!!(t.ia||t.chat||t.missing||IA[t.toca]);
  let yendo=false;
  // Cuándo se abrió aquí el encargo para el coordinador: la nota no lo sabe
  const invocada=t=>store.get('invocadas',{})[t.file]||0,anota=t=>{store.set('invocadas',{...store.get('invocadas',{}),[t.file]:Date.now()});repinta()};

  // En el móvil, solo la que recibe el mensaje sin abrir su app; de las demás se dice dónde
  const barra=t=>{const l=['Claude','Cursor','Grok'],si=MOVIL?l.filter(w=>open(t).some(c=>c.ia===w&&llega(c)&&!mateOn(c))):l,no=l.filter(w=>!si.includes(w)).map(w=>w==='Claude'&&open(t).some(c=>c.ia===w)?'':w).filter(Boolean),tanda=varias.html(t,si);
    return`<div class="invoca" id="pinvoca">${tanda||`${si.length?'<span>+ Invocar IA</span>':''}${si.map(w=>`<button data-inv="${w}" style="--c:${IA[w]}">${nombre(w)}</button>`).join('')}${si.length>1?`<button data-varias="${si.filter(w=>(asignada(t)&&iaOf(t)===w||t.team.some(m=>m.ia===w))&&!ocupada(t,w)).join(' ')}">Varias…</button>`:''}${no.length?`<span>${no.join(no.length>2?', ':' y ').replace(/, (\w+)$/,' y $1')} se ${no.length>1?'invocan':'invoca'} desde tu PC.</span>`:''}`}</div>`};
  // Asignado, invocado y bot elegido: solo lo que dicen la nota o este tablero
  function camino(t,c){const m=invocada(t),bot=c.orq||!c.id?c.principal&&t.ia_bot:c.principal&&m&&t.ia_bot;if(!(c.orq||!c.id||bot))return'';
    const h=m&&new Date(m).toLocaleString('es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),p=(si,l)=>`<li class="${si?'si':''}">${l}</li>`;
    return`<ol class="camino">${p(1,'Asignado')}${p(m||bot,m?'Invocado, '+h:'Invocado')}${p(bot,bot?'Bot: '+esc(bot):'Bot por elegir')}</ol>`}

  const sigue=t=>[`Sigue con la tarea «${t.title}».`,`1. Lee la nota: ${t.path.replace(/\\/g,'/')}`,t.next&&`2. Siguiente paso anotado: ${t.next.slice(0,350)}`,equipo(t)].filter(Boolean).join('\n');
  // Llama a una y dice cómo quedó. parte: va en una tanda, que es quien lo enseña
  async function una(t,w,parte){const f=t.file,b=w==='Grok'&&orq();
    if(w==='Grok'&&!b){const no='No encuentro al coordinador en Grok Bot. Abre la aplicación y vuelve a intentarlo. Si no se llama «Grok Bot» ni «Grok», pon su nombre en `coordinator`, en config.json.';if(parte)parte.por='no encuentro al coordinador en Grok Bot';else say(no);return'fallo'}
    if(!(asignada(t)&&iaOf(t)===w)&&!t.team.some(m=>m.ia===w)){ // no está en la tarea: entra, y luego se la llama
      const id=b?b.id:w;if(!await write(t,asignada(t)?{equipo:[...without(t,{id,ia:w}),id].join(' ')}:b?toOrq():{ia:w}))return'fallo';t=tarea(f);if(!t)return'fallo'}
    const lleva=asignada(t)&&iaOf(t)===w,c=chatDe(t,w);
    if(b){const reparte=lleva&&!(c&&!c.orq);if(await deliver(b,fit(b,t,x=>reparte?relayText({...x,ia:'Grok',chat:b}):joinText(x,b))))anota(t);return'abierto'}
    const nuevo=()=>lleva?relay(t):passTo(t,{id:w,ia:w,title:w,nochat:true});
    if(!c){await nuevo();return'abierto'}
    if(mateOn(c)){if(!parte){openOne(c);say(`«${c.title}» ya está trabajando: abro su chat sin enviarle nada.`,[],8000)}return'trabaja'}
    const q=c.id===t.chat?.id?sigue(t):joinText(t,c);
    if(w==='Claude'){if(parte)parte.en=c.title;return await deliver(c,q,[],parte)?'entregado':parte?.duda?'duda':'fallo'}
    let ok=false;try{await navigator.clipboard.writeText(q);ok=true}catch{}openOne(c,1);
    say(`Busca «${c.title}» en el historial de Cursor${ok?' y pega el encargo: está copiado':''}.`,[['Mejor un chat nuevo',nuevo,1]],16000);return'abierto'}
  async function invoca(t,w){if(yendo)return;yendo=true;try{const r=await una(t,w);if(r&&r!=='fallo')alInvocar?.(t,w,r);return r}finally{yendo=false}}

  const ocupada=(t,w)=>ias(t).includes(w);
  // Entran todas en la nota con una sola escritura. Si nadie la lleva, la primera
  function entra(t,l){const b=orq(),n=l.filter(w=>(w!=='Grok'||b)&&!(asignada(t)&&iaOf(t)===w)&&!t.team.some(m=>m.ia===w));if(!n.length)return true;
    const p=!asignada(t)&&n.shift();return write(t,{...(p&&(p==='Grok'?toOrq():{ia:p})),...(n.length&&{equipo:[...without(t,{}),...n.map(w=>w==='Grok'?b.id:w)].join(' ')})})}
  const varias=crearVarias({esc,IA,nombre,tarea,entra,una,ocupada,alcanza:(t,w)=>w==='Claude'&&!!chatDe(t,w),
    pinta(f){const e=document.querySelector('#pinvoca'),t=sel()===f&&tarea(f);if(!e||!t)return;const con=e.contains(document.activeElement);const d=document.createElement('div');d.innerHTML=barra(t);e.replaceChildren(...d.firstChild.childNodes);if(con)document.querySelector('#pvsig,#pvlanza:enabled')?.focus({preventScroll:true})},
    abre(t,w){const c=chatDe(t,w);if(c)openOne(c)},async copia(t,x){try{await navigator.clipboard.writeText(x.texto);say('Encargo copiado: pégalo en su chat.',[],8000)}catch{prompt('Copia el texto y pégalo en su chat:',x.texto.replace(/\n/g,' '))}const c=chatDe(t,x.w);if(c)openOne(c)}});
  const pulsa=(t,b,veces)=>b.dataset.inv?invoca(t,b.dataset.inv):varias.pulsa(t,b,veces);
  return{barra,camino,invoca,pulsa,muda:varias.muda,anota,asignada};
}
