// Llamar a una IA a propósito. Asignar solo escribe en la nota; esto es lo que la despierta.
import {MOVIL,llega} from './movil.js';
export const COORDINADOR='Grok (Coordinador)';
export function crearInvocar({esc,IA,store,iaOf,open,orq,toOrq,mateOn,without,write,tarea,say,deliver,openOne,relay,passTo,joinText,relayText,fit,repinta}){
  const asignada=t=>!!(t.ia||t.chat||t.missing||IA[t.toca]);
  let yendo=false;
  // Cuándo se abrió aquí el encargo para el coordinador: la nota no lo sabe
  const invocada=t=>store.get('invocadas',{})[t.file]||0,anota=t=>{store.set('invocadas',{...store.get('invocadas',{}),[t.file]:Date.now()});repinta()};

  // En el móvil, solo la que recibe el mensaje sin abrir su app; de las demás se dice dónde
  const barra=t=>{const l=['Claude','Cursor','Grok'],si=MOVIL?l.filter(w=>open(t).some(c=>c.ia===w&&llega(c)&&!mateOn(c))):l,no=l.filter(w=>!si.includes(w)).map(w=>w==='Claude'&&open(t).some(c=>c.ia===w)?'':w).filter(Boolean);
    return`<div class="invoca" id="pinvoca">${si.length?'<span>+ Invocar IA</span>':''}${si.map(w=>`<button data-inv="${w}" style="--c:${IA[w]}">${w==='Grok'?COORDINADOR:w}</button>`).join('')}${no.length?`<span>${no.join(no.length>2?', ':' y ').replace(/, (\w+)$/,' y $1')} se ${no.length>1?'invocan':'invoca'} desde tu PC.</span>`:''}</div>`};
  // Asignado, invocado y bot elegido: solo lo que dicen la nota o este tablero
  function camino(t,c){const m=invocada(t),bot=c.orq||!c.id?c.principal&&t.ia_bot:c.principal&&m&&t.ia_bot;if(!(c.orq||!c.id||bot))return'';
    const h=m&&new Date(m).toLocaleString('es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),p=(si,l)=>`<li class="${si?'si':''}">${l}</li>`;
    return`<ol class="camino">${p(1,'Asignado')}${p(m||bot,m?'Invocado, '+h:'Invocado')}${p(bot,bot?'Bot: '+esc(bot):'Bot por elegir')}</ol>`}

  const sigue=t=>[`Sigue con la tarea «${t.title}».`,`1. Lee la nota: ${t.path.replace(/\\/g,'/')}`,t.next&&`2. Siguiente paso anotado: ${t.next.slice(0,350)}`].filter(Boolean).join('\n');
  async function invoca(t,w){if(yendo)return;const f=t.file,b=w==='Grok'&&orq();
    if(w==='Grok'&&!b)return say('No encuentro al coordinador en Grok Bot. Abre la aplicación y vuelve a intentarlo. Si no se llama «Grok Bot» ni «Grok», pon su nombre en `coordinator`, en config.json.');
    yendo=true;try{
      if(!(asignada(t)&&iaOf(t)===w)&&!t.team.some(m=>m.ia===w)){ // no está en la tarea: entra, y luego se la llama
        const id=b?b.id:w;if(!await write(t,asignada(t)?{equipo:[...without(t,{id,ia:w}),id].join(' ')}:b?toOrq():{ia:w}))return;t=tarea(f);if(!t)return}
      const lleva=asignada(t)&&iaOf(t)===w,c=open(t).find(m=>m.ia===w);
      if(b){const reparte=lleva&&!(c&&!c.orq);if(await deliver(b,fit(b,t,x=>reparte?relayText({...x,ia:'Grok',chat:b}):joinText(x,b))))anota(t);return}
      const nuevo=()=>lleva?relay(t):passTo(t,{id:w,ia:w,title:w,nochat:true});
      if(!c)return await nuevo();
      if(mateOn(c)){openOne(c);return say(`«${c.title}» ya está trabajando: abro su chat sin enviarle nada.`,[],8000)}
      const q=c.id===t.chat?.id?sigue(t):joinText(t,c);
      if(w==='Claude')return await deliver(c,q);
      let ok=false;try{await navigator.clipboard.writeText(q);ok=true}catch{}openOne(c);
      say(`Busca «${c.title}» en el historial de Cursor${ok?' y pega el encargo: está copiado':''}.`,[['Mejor un chat nuevo',nuevo,1]],16000);
    }finally{yendo=false}}
  return{barra,camino,invoca,anota,asignada};
}
