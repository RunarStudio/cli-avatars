// La columna: su lado, su ancho y, con una tarea abierta, en qué zona está, quién la trabaja y la nota sin lo que ya sale en «Avances».
import {SKIN} from './skins.js';
import {MOVIL,llega} from './movil.js';
const $=s=>document.querySelector(s);
// El lado de la columna. index.html lo pone antes de pintar; el resto es CSS
export const LADOS={izq:'Izquierda',der:'Derecha'};
export const lado={get es(){return document.documentElement.dataset.lado},pon(l){document.documentElement.dataset.lado=l;try{localStorage.lado=l}catch{}}};
// Su ancho: se arrastra el borde. index.html lo pone antes de pintar, y --col no lo deja pasar de media pantalla
export function crearBorde(alSoltar){
  const r=document.documentElement,b=document.createElement('div'),MIN=300,mide=()=>$('#tray').getBoundingClientRect().width;let tira=null,movido=false;
  b.id='borde';b.tabIndex=0;b.title='Arrastra para cambiar el ancho. Doble clic: el de fábrica';for(const[k,v]of Object.entries({role:'separator','aria-orientation':'vertical','aria-label':'Ancho de la columna','aria-valuemin':0,'aria-valuemax':50}))b.setAttribute(k,v);
  const dice=()=>b.setAttribute('aria-valuenow',Math.round(mide()/innerWidth*100)),pon=w=>{r.style.setProperty('--ancho',Math.round(Math.max(MIN,Math.min(w,innerWidth/2)))+'px');dice()};
  const guarda=()=>{try{localStorage.ancho=parseInt(r.style.getPropertyValue('--ancho'))}catch{}alSoltar()};
  const suelta=()=>{if(tira===null)return;tira=null;b.classList.remove('tira');if(movido)guarda()},x=e=>lado.es==='der'?innerWidth-e.clientX:e.clientX;
  b.onpointerdown=e=>{if(e.button)return;e.preventDefault();b.setPointerCapture(e.pointerId);tira=mide()-x(e);movido=false;b.classList.add('tira')};
  b.onpointermove=e=>{if(tira!==null){movido=true;pon(x(e)+tira)}};b.onpointerup=b.onpointercancel=b.onlostpointercapture=suelta;
  b.ondblclick=()=>{r.style.removeProperty('--ancho');try{delete localStorage.ancho}catch{}dice();alSoltar()};
  b.onkeydown=e=>{const m=lado.es==='der'?-24:24,w={ArrowRight:mide()+m,ArrowLeft:mide()-m,Home:MIN,End:innerWidth/2}[e.key];if(w===undefined)return;e.preventDefault();pon(w);guarda()};
  document.body.append(b);dice();return{get tira(){return tira!==null}}}
const FECHADA=/^\s*[-*] \d\d\/\d\d \d\d:\d\d: (.+(?:\n  .+)*)/gm; // la misma línea que lee avances() en server.js
const llano=s=>String(s).replace(/\s+/g,' ').trim().slice(0,120);

export function crearColumna({esc,k,lvl,IA,ZONES,PT,zoneOf,iaOf,ias,iaOld,mateOn,open,tok,orq,link,opt,md,write,addMate,linkChat,estado,asignada,camino,cara}){
  let elegido=''; // lo marcado en «Añadir o cambiar», hasta que se dice para qué
  const chatDe=t=>t.chat?.ia===iaOf(t)?t.chat:null,enEquipo=(t,v)=>t.team.some(m=>m.id===v);

  // «Zona» dice también a quién le toca; el nombre solo se escribe cuando la zona no lo dice
  function situacion(t){const z=zoneOf(t),suyas=[...new Set([iaOf(t),...t.team.map(m=>m.ia),t.toca])].filter(a=>IA[a]);
    const zonas=Object.fromEntries(Object.entries(ZONES).flatMap(([a,b])=>a==='claude'?suyas.map(i=>['claude:'+i,suyas.length>1?b.t+' · '+i:b.t]):[[a,b.t]]));
    return`<div class="sitio" id="psitio"><label>Zona<select id="pzone">${opt(zonas,z==='claude'?'claude:'+t.toca:z)}</select></label><label>Prioridad<select id="pprio">${opt(PT,t.priority)}</select></label><label>Fecha<input id="pdue" type="date" value="${esc(t.due)}"${t.due?'':' class="sin"'}></label></div>${z==='mine'||z==='claude'?'':`<label class="toca">Le toca a<input id="ptoca" value="${esc(t.toca)}"></label>`}${z==='done'?`<p class="cierre">${t.aprox?'Cerrada hacia el':'Cerrada el'} ${cuando(t.cierre)}${t.archivada?'. Está archivada: no ocupa sitio en el tablero':''}.</p>`:''}`}

  const cuando=ms=>{const d=new Date(ms);return d.toLocaleDateString('es',{day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()&&{year:'numeric'})})+', '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})};
  // Una fila por IA: quién, papel y estado. Al abrirla, lo demás. c: su chat, o solo { ia }
  const abiertas=new Set();
  function fila(t,c,papel,on,abre,dentro,extra=''){const id=t.file+'|'+(c.id||c.ia),l=c.archived?'':lvl(c.ctx),e=c.missing?'no está':c.archived?'archivado':on?'trabajando':!c.id||c.nochat?'sin despertar':c.asks?'te pregunta':c.orq?'':'en reposo';
    return`<details class="mate" data-k="${esc(id)}" style="--c:${IA[c.ia]}"${abiertas.has(id)?' open':''}><summary>${cara(t,c)}<b class="ia">${c.ia}</b><span class="que"${c.id&&!c.nochat?` title="${esc(c.title)}"`:''}><b>${papel}</b>${c.orq?' → elige el bot':''}${c.ctx!=null&&l?` · <i class="${l}">${k(c.ctx)}</i>`:''}${c.id&&!c.nochat&&!c.orq?` · «${esc(c.title)}»`:''}</span>${e?`<span class="est${on?' on':''}">${e}</span>`:''}${abre}</summary><div class="dentro">${dentro}</div></details>${extra}`}
  const ir=(atr,c)=>MOVIL?'':`<button class="ir" ${atr} aria-label="Abrir «${esc(c.title)}»" title="Abrir su chat">↗</button>`;

  function principal(t){const w=iaOf(t),c=chatDe(t),antes=t.chat&&!c?t.chat:null,vivo=c&&!c.archived,l=vivo?lvl(c.ctx):'',nuevo=!vivo||l==='full';
    return fila(t,c||{ia:w},c?.orq?'Coordinador':'Principal',ias(t).includes(w),c?ir('id="popen"',c):'',`${!c?`<p>${t.missing&&w==='Claude'?'La nota nombra un chat que ya no está en esta app.':w==='Grok'?'Grok decidirá qué bot la lleva.':'Sin chat de '+w+' vinculado.'}</p>`:c.archived?'<p class="m">Para seguir, abre uno nuevo con relevo.</p>':`${w==='Claude'?`<div class="gauge"><i style="width:${Math.min(100,(c.ctx||0)/2e3)}%;background:${SKIN.LV[l]||'#b9a5c0'}"></i></div>`:''}<p class="m">${w!=='Claude'?'':c.ctx==null?'Contexto sin medir. ':l==='full'?'Contexto casi lleno: conviene renovar. ':''}Última actividad: ${cuando(c.last)}</p>`}
${t.ia_desde?`<p class="m">${esc(t.ia+(t.ia_bot?' · '+t.ia_bot:''))} firmó el ${esc(t.ia_desde.replace('T',' a las '))}${iaOld(t)?'. Más de 4 h sin señal':''}.</p>`:''}
${MOVIL?`<p class="m">${w==='Grok'?'El encargo se le pasa':'Un chat nuevo se abre'} desde tu PC.</p>`:`<div class="row"><button id="prelay"${nuevo?' class="main"':''}>${w==='Grok'?'Pasar encargo':w==='Cursor'?'Chat nuevo en Cursor':c?'Chat nuevo con relevo':'Abrir chat nuevo'}</button></div>`}${antes?`<p class="m antes">Antes la llevó ${esc(antes.ia)}: ${MOVIL?esc(antes.title):`<a href="${esc(link(antes.id))}">${esc(antes.title)}</a>`}</p>`:''}`,w==='Grok'?camino(t,{...c,principal:1}):'')}

  function otro(t,m,i){const roto=m.nochat||m.missing,b=(a,l)=>`<button data-m="${a}" data-i="${i}">${l}</button>`;
    return fila(t,m,m.orq?'Coordinador':'Equipo',mateOn(m),roto?'':ir(`data-m="open" data-i="${i}"`,m),`${roto||m.archived?'':`<p class="m">Última actividad: ${cuando(m.last)}</p>`}<div class="row">${(m.missing||m.archived||!llega(m)?'':b('pass',m.nochat?'Abrir chat nuevo':'Pasar encargo'))+(roto||m.archived?'':b('main','Hacer principal'))+b('out','Quitar')}</div>`,m.orq?camino(t,m):'')}

  // Todo lo que puede entrar: chats sueltos o de otras tareas, una IA a secas, o Grok para que reparta
  const chats=()=>[...new Map([...estado().chats,...estado().bots,...estado().tasks.flatMap(open)].map(c=>[c.id,c])).values()];
  function opciones(t){const no=new Set([chatDe(t)?.id,...t.team.map(m=>m.id)]),o=(v,l)=>`<option value="${esc(v)}"${v===elegido?' selected':''}>${esc(l)}</option>`,b=orq(),l=chats().filter(c=>!no.has(c.id));
    return'<option value="">Elegir…</option>'+(b?no.has(b.id)?'':o(b.id,'Grok (él elige el bot)'):t.ia==='Grok'?'':o('Grok','Grok'))+['Claude','Cursor'].map(w=>`<optgroup label="${w}">${(t.ia===w&&enEquipo(t,w)?'':o(w,w+', chat nuevo'))+l.filter(c=>c.ia===w).map(c=>o(c.id,c.title+(c.ctx==null?'':' ('+k(c.ctx)+')'))).join('')}</optgroup>`).join('')+(t.ia?o('auto','Automática: la IA de su chat'):'')}
  function para(t){const v=elegido,w=iaOf(t),c=chatDe(t);if(!v||!IA[v]&&(enEquipo(t,v)||c?.id===v||!chats().some(c=>c.id===v)))return'';
    const suma=v!=='Grok'&&!enEquipo(t,v),lleva=t.ia!==v;
    return(suma?'<button data-mas="suma" class="main">Sumar a la tarea</button>':'')+(lleva?`<button data-mas="lleva">${v===w?'Fijar '+v+' como su IA':c?'En lugar de «'+esc(c.title)+'»':'Que la lleve'}</button>`:'')}
  const quien=t=>(asignada(t)?principal(t):'<p class="m">Ninguna IA la lleva todavía.</p>')+t.team.map((m,i)=>otro(t,m,i)).join(''),mas=t=>`<label class="mas">Añadir o cambiar, sin avisar a nadie<select id="pmas">${opciones(t)}</select></label><div class="row" id="pmasb">${para(t)}</div>`;

  function enlaza(cur){
    $('#pquien').addEventListener('toggle',e=>{const d=e.target;if(d.isConnected&&d.dataset.k)abiertas[d.open?'add':'delete'](d.dataset.k)},true);
    $('#pmas').onchange=e=>{elegido=e.target.value;const t=cur();if(!t)return;if(elegido==='auto'){elegido='';write(t,{ia:''});return}$('#pmasb').innerHTML=para(t)};
    $('#pmasb').onclick=e=>{const a=e.target.closest('button')?.dataset.mas,t=cur(),v=elegido;if(!a||!t)return;
      const c=IA[v]?{id:v,ia:v,title:v,nochat:true}:chats().find(c=>c.id===v);elegido='';$('#pmas').value='';$('#pmasb').innerHTML='';if(!c)return;
      if(a==='suma')addMate(t,c);else if(c.nochat)write(t,{ia:v,...(enEquipo(t,v)&&{equipo:t.team.filter(m=>m.id!==v).map(tok).join(' ')})});else linkChat(t,c)}}

  // Lo último que dijo su chat, salvo que ya esté entre los avances o sea lo que pregunta
  function avances(t,l){const c=t&&chatDe(t),r=c?.recap;if(!r||llano(r)===llano(c.asks||'')||l.some(e=>{const a=llano(e.text),b=llano(r);return a.startsWith(b)||b.startsWith(a)}))return l;
    return[...l,{t:c.last,text:r,ia:c.ia,who:c.title}].sort((a,b)=>b.t-a.t)}
  // Vacía esas líneas sin quitarlas: las casillas de la nota se marcan por su número de línea
  function nota(t,l=[]){let n=0;const ya=new Set(l.filter(e=>e.who==='Nota').map(e=>e.text)),b=(t.body||'').replace(FECHADA,(s,x)=>ya.has(x)?(n++,s.replace(/[^\r\n]/g,'')):s);
    return(n&&!b.replace(/^#.*$/m,'').trim()?'':md(b,t.title))+(n?'<p class="m">Las líneas con fecha están en «Avances».</p>':'')}
  return{situacion,quien,mas,enlaza,avances,nota,olvida:()=>elegido='',muda:pasa=>pasa(abiertas)};
}
