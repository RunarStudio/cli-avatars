// «Recordar»: una tarea vuelve a una hora. Al pasar, cuenta como «te toca» hasta que el dueño dice «Visto». Lo que no toca la página lo prueba recordar.test.js.
import {horaCorta,sello,parseHasta,presetsPosponer} from './preguntas-extra.js';
import {cuando} from './firma.js';
const $=s=>document.querySelector(s);
// En la nota, la hora; con «~» delante, ya ha llegado y se ha dicho
const dada=t=>t.recordar[0]==='~',hora=t=>parseHasta(t.recordar.replace('~',''));
export const llego=(t,ahora=Date.now())=>!!t.recordar&&t.status!=='done'&&(dada(t)||hora(t)<=ahora);
// Lo que se escribe al llegar. Aparcada o en espera vuelve a «Me toca»; la que tiene firmada una IA se queda con ella
export const alLlegar=(t,dueño)=>({recordar:'~'+t.recordar.replace('~',''),...(/^(parked|waiting)$/.test(t.status)&&!t.firmas.some(r=>r.viva)&&{status:'active',toca:dueño,...(t.aparque&&{aparque:''})})});
export const dice=(t,ahora=new Date())=>{const h=hora(t);return new Date(h).toDateString()===ahora.toDateString()?horaCorta(h):cuando(h)};

export function crearRecordar({esc,solo,todas,tarea,dueño,write,aparte,say,abre,refresca,suena,avisa}){
  const pasadas=new Set(),futuras=new Set();let calladas=[]; // futuras: las que esta pestaña vio llegar; calladas: sin que nadie mirase
  const clave=t=>t.file+t.recordar.replace('~','');
  // Con dos pestañas escribe una: a la otra ya no le cuadra la hora vieja
  const escribe=t=>fetch('/api/task',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file:t.file,set:alLlegar(t,dueño()),expect:{recordar:t.recordar,status:t.status}})}).catch(()=>{});
  function mira(){const nuevas=[];for(const t of todas()){if(!t.recordar)continue;const k=clave(t);if(!llego(t)){futuras.add(k);continue}if(pasadas.has(k))continue;pasadas.add(k);if(!dada(t)||futuras.has(k))nuevas.push(t)}
    if(nuevas.length){const l=nuevas.filter(t=>!dada(t));if(l.length&&!solo.si)aparte(()=>Promise.all(l.map(escribe)));refresca();if(document.hidden)avisa(nuevas);else suena();calladas.push(...nuevas)}
    if(document.hidden||!calladas.length)return;const l=calladas.map(t=>tarea(t.file)).filter(t=>t&&llego(t)),[t]=l;calladas=[];if(!t)return;
    say(l.length>1?`${l.length} recordatorios: ${l.map(t=>`«${t.title}»`).join(', ')}.`:`Recordatorio (${dice(t)}): «${t.title}».`,[['Abrirla',()=>{const x=tarea(t.file);if(x)abre(x)},1],...(solo.si||l.length>1?[]:[['Visto',()=>{const x=tarea(t.file);if(x)quita(x)}]])],20000)}
  const quita=t=>write(t,{recordar:''}),pon=(t,ms)=>{if(!ms||ms<=Date.now())return say('Elige una hora futura.',[],4000);write(t,{recordar:sello(ms)})};
  const horas=()=>presetsPosponer().map(p=>`<button data-rec="${p.id}">${p.l}</button>`).join('');
  // En el resumen: la que ha llegado, con «Visto», o a qué hora volverá
  const html=t=>!t.recordar||t.status==='done'?'':llego(t)?`<div class="prec llego"><p>Recordatorio: ${esc(dice(t))}</p>${solo.si?'':`<div class="row"><button class="main" data-rec="">Visto</button>${horas()}</div>`}</div>`:`<p class="prec">Te la recuerdo: ${esc(dice(t))}</p>`;
  const campo=t=>`<div id="precordar" class="prec"><p>Recordar${t.recordar?': '+esc(dice(t)):''}</p><div class="row">${horas()}<label class="pos-custom">Otra hora<input type="datetime-local" aria-label="Recordar a otra hora"></label><button data-rec="otra">Poner</button>${t.recordar?'<button data-rec="">Quitar</button>':''}</div></div>`;
  function enlaza(cur){for(const c of document.querySelectorAll('#panel .prec')){c.onclick=e=>{const b=e.target.closest('[data-rec]'),t=cur();if(!b||!t)return;const que=b.dataset.rec;b.blur();if(!que)return quita(t);pon(t,que==='otra'?parseHasta(c.querySelector('input').value):presetsPosponer().find(p=>p.id===que).hasta)}}}
  return{html,campo,enlaza,mira};
}
