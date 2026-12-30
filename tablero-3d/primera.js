// Lo primero que se ve si el tablero tarda en abrirse: una lista sencilla, pintada desde /api/state sin esperar al 3D. No importa three. Se va sola cuando el tablero está (quita(), en index.html).
const $=s=>document.querySelector(s),d=globalThis.document?.documentElement,esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt()};`);
const TARDA=1000,MINIMO=600,IAS=['Claude','Cursor','Grok'],COLS={permanentes:'Permanentes',mine:'Me toca',claude:'IAs',wait:'Otros / espera',parked:'Aparcado',done:'Hecho'};
const lee=(k,v)=>{try{return JSON.parse(localStorage[k])??v}catch{return v}},store={get:lee,set(){}};
let el,reloj,listo=false,desde=0,elegida='',dedo=false;

// Lo que sale en cada columna: quien pregunta, luego por prioridad. De «Hecho», solo cuántas
export function columnas(tasks,{zona,turno,antes='mine'}){const PR=['high','medium','low'],col=t=>t.permanente==='1'&&!/^(done|parked)$/.test(t.status)?'permanentes':zona(t),pide=t=>turno.de(t)?.por==='pregunta';
  return Object.keys(COLS).sort((a,b)=>(b===antes)-(a===antes)).map(z=>{const l=tasks.filter(t=>!t.archivada&&col(t)===z);return{z,t:COLS[z],n:l.length,l:z==='done'?[]:l.sort((a,b)=>pide(b)-pide(a)||PR.indexOf(a.priority)-PR.indexOf(b.priority))}}).filter(c=>c.n)}

async function pinta(estado){
  // Los mismos módulos que dicen en el tablero quién espera al dueño
  const[S,{crearTurno},{crearPreguntas},{filtraPospuestas},{llego}]=await Promise.all([estado||fetch('/api/state',{signal:AbortSignal.timeout(15e3)}).then(r=>r.json()),import('./turno.js'),import('./preguntas.js'),import('./preguntas-extra.js'),import('./recordar.js')]);
  if(listo||el||!S.tasks?.length)return;
  const dueño=S.owner||'Me',zona=t=>/^(done|parked)$/.test(t.status)?t.status:t.status==='waiting'?'wait':t.toca===dueño?'mine':IAS.includes(t.toca)?'claude':'wait';
  const preg=crearPreguntas({open:t=>[t.chat,...t.team].filter(c=>c&&!c.archived&&!c.nochat&&!c.missing),estado:()=>S,store}),turno=crearTurno({zona,preguntas:t=>filtraPospuestas(preg.de(t),t,store),recuerdo:t=>llego(t)});
  if(lee('pausa',{}).si)S.tasks=S.tasks.filter(t=>t.status!=='parked'||turno.de(t)?.por==='pregunta'); // «Ocultar en pausa»
  el=document.createElement('section');el.id='primera';el.setAttribute('aria-label','Tareas, mientras se abre el tablero');
  el.innerHTML=`<p role="status">Preparando el tablero… Mientras, tus tareas de las ${new Date().toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})}.</p>`+columnas(S.tasks,{zona,turno,antes:d.classList.contains('movil')?lee('pestana','mine'):'mine'}).map(c=>`<h2>${c.t} <b>${c.n}</b></h2><div class="tars">${c.l.map(t=>{const x=turno.de(t);return`<button class="tar${x?' te-toca':''}" data-f="${esc(t.file)}" data-z="${zona(t)}"><b>${esc(t.title)}</b>${t.next?`<span class="sig">${esc(t.next)}</span>`:''}<span class="datos">${esc(turno.dice(t,dueño))}</span></button>`}).join('')}</div>`).join('');
  el.onclick=e=>{const b=e.target.closest('.tar');if(!b)return;elegida=b.dataset.f;for(const x of el.querySelectorAll('.tar'))x.toggleAttribute('data-abre',x===b);el.querySelector('p').textContent='Se abre en cuanto esté el tablero…'};
  el.onpointerdown=()=>dedo=true;for(const t of['pointerup','pointercancel'])addEventListener(t,()=>setTimeout(()=>dedo=false));
  $('#stage').append(el);desde=performance.now();
}
// Montar el 3D ocupa la página entera y el reloj de arriba no llegaría a sonar. Con el estado en la mano, y si la última vez tardó (la primera, con cien tareas o más), se pinta antes de empezar
export const tardara=(ultima,tareas)=>(ultima??tareas*15)>=TARDA*1.5;
export async function antes(txt){if(el||document.hidden||d.classList.contains('lista'))return;const S=JSON.parse(txt);if(!tardara(lee('apertura',null),S.tasks.length))return;
  clearTimeout(reloj);try{await pinta(S)}catch{}await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)))}
// El tablero ya está, a los ms de abrir. toca(f): abrir la que se tocó; sigue(f,z,y): dejar a la vista la que se leía, con y = su borde de arriba
export async function quita({ms,toca,sigue}){listo=true;clearTimeout(reloj);if(ms&&!d.classList.contains('lista'))try{localStorage.apertura=Math.round(ms)}catch{}if(!el)return;
  while(dedo||performance.now()-desde<MINIMO&&!elegida)await new Promise(r=>setTimeout(r,60));
  const a=el.getBoundingClientRect().top+60,b=el.scrollTop>0&&[...el.querySelectorAll('.tar')].find(e=>e.getBoundingClientRect().top>=a);
  if(b)sigue(b.dataset.f,b.dataset.z,b.getBoundingClientRect().top);if(elegida)toca(elegida);
  el.inert=true;if(!d.classList.contains('quieto'))await el.animate({opacity:[1,0]},180).finished.catch(()=>{});el.remove();el=null}

if(d){document.head.insertAdjacentHTML('beforeend',`<style>#primera{position:absolute;inset:0;z-index:9;padding:12px calc(10px + var(--sr,0px)) calc(20px + var(--sb,0px)) calc(10px + var(--sl,0px));overflow-y:auto;overscroll-behavior:contain;background:var(--bg)}
#primera>p{margin:0;padding:10px 2px;color:var(--mute);font-size:14px}#primera h2{margin:0;padding:8px 2px;font:600 18px/1.2 var(--disp)}#primera h2 b{margin-left:3px;color:var(--mute)}#primera .tars{margin-bottom:18px}
#primera .tar{display:block;width:100%;padding:10px 12px 11px;text-align:left}#primera .tar>*{display:block}#primera .tar b{font:600 17px/1.25 var(--disp);overflow-wrap:anywhere}#primera .te-toca .datos{color:var(--ink)}#primera .te-toca .datos::before{content:'';display:inline-block;width:9px;height:9px;margin-right:7px;border-radius:50%;background:var(--rose)}#primera [data-abre]{box-shadow:inset 0 0 0 2px var(--rose)}</style>`);
reloj=setTimeout(()=>pinta().catch(()=>{}),Math.max(0,TARDA-performance.now()))}
