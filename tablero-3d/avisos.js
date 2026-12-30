// Lo que el tablero dice sin que lo mires: el número y la marca de la pestaña, el aviso del sistema y, al volver, qué ha llegado.
import {crearNuevas} from './preguntas.js';
import {MOVIL} from './movil.js';
const $=s=>document.querySelector(s),corta=(s,n)=>(s=s.replace(/\s+/g,' ').trim()).length>n?s.slice(0,n-1)+'…':s;

// Un bloque del tablero; con marca, un punto encima
function icono(marca,lado=32){const c=document.createElement('canvas'),x=c.getContext('2d');c.width=c.height=lado;x.scale(lado/32,lado/32);
  for(const[color,...p]of[['#c8e069',2,10,16,3,30,10,16,17],['#6f9a3c',2,10,16,17,16,31,2,23],['#4d6f2b',30,10,16,17,16,31,30,23]]){x.fillStyle=color;x.beginPath();for(let i=0;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.fill()}
  if(marca){x.fillStyle='#fff';x.beginPath();x.arc(23,9,9,0,7);x.fill();x.fillStyle='#e0243f';x.beginPath();x.arc(23,9,7,0,7);x.fill()}return c.toDataURL()}

// calla(q): de una tarea silenciada; su pregunta se cuenta y sale en la bandeja, pero no avisa. ve(ids) abre la bandeja por esa pregunta. suena() la da si estás mirando
export function crearAvisos({fuente,estado,store,say,ve,llegan,suena,calla,presenta}){
  const nuevas=crearNuevas(),pegado=document.head.appendChild(Object.assign(document.createElement('link'),{rel:'icon',href:icono()}));
  let puede=!MOVIL&&isSecureContext&&'Notification'in window,vuelta=false,llegadas=[],vivos=[]; // llegadas: sin que nadie mirase
  const permiso=()=>puede?Notification.permission:'denied',si=()=>permiso()==='granted'&&store.get('avisos',false),abiertas=ids=>fuente.todas().some(q=>q.ids.some(i=>ids.includes(i)));

  function mira(){const l=fuente.todas(),n=nuevas.mira(l).filter(q=>!calla(q));document.title=(l.length?`(${l.length}) `:'')+(estado().test?'PRUEBA · ':'')+'Tablero 3D';ofrece();if(n.length)llegan(new Set(n.flatMap(q=>q.ids)));
    for(const v of vivos)if(!abiertas(v.ids))v.n.close();vivos=vivos.filter(v=>abiertas(v.ids));
    if(!n.length)return;if(!document.hidden&&!vuelta){const ya=store.get('avisadas',{});if(n.some(q=>!q.ids.some(i=>ya[i])))suena();return}llegadas.push(...n);if(!document.hidden)return;pegado.href=icono(1);if(si())avisa(n)}
  // Con dos pestañas avisa una, y ninguna si en la otra se está mirando
  const turno=fn=>presenta()?0:navigator.locks?navigator.locks.request('avisos',fn):fn();
  const avisa=l=>turno(()=>{if(Date.now()-store.get('mirando',0)<9000)return;const ahora=Date.now(),ya=Object.fromEntries(Object.entries(store.get('avisadas',{})).filter(([,t])=>ahora-t<6e5)),n=l.filter(q=>!q.ids.some(i=>ya[i]));
    for(const q of l){for(const i of q.ids)ya[i]=ahora;q.avisada=1}store.set('avisadas',ya);if(!n.length)return;const ids=n.flatMap(q=>q.ids),[q]=n,quien=q.ia?q.ia+' pregunta: ':'';
    try{const a=new Notification(n.length>1?`${n.length} preguntas nuevas`:corta(q.titulo,60),{body:n.length>1?n.slice(0,3).map(q=>`${corta(q.titulo,28)}: ${corta(q.texto,50)}`).join('\n')+(n.length>3?`\ny ${n.length-3} más`:''):quien+corta(q.texto,140),tag:ids[0],icon:icono(0,128),silent:true,lang:'es'});vivos.push({n:a,ids});
      a.onclick=()=>{window.focus();a.close();abre(ids)}}catch{puede=false;for(const q of l)delete q.avisada}});
  const abre=ids=>{if(!ve(ids))say('Esa pregunta ya no espera respuesta.',[],5000)};

  // Hay datos recién leídos. Si acabas de volver, qué ha llegado, menos lo que ya te dijo un aviso
  function alDia(){if(document.hidden)return;store.set('mirando',Date.now());vuelta=false;if(!llegadas.length)return;const l=llegadas.filter(q=>!q.avisada&&abiertas(q.ids)),[q]=l;llegadas=[];
    if(q)say(l.length>1?`Mientras no mirabas han llegado ${l.length} preguntas.`:`Mientras no mirabas, ${q.ia||'alguien'} ha preguntado en «${q.titulo}»: ${corta(q.texto,90)}`,[['Responder',()=>abre(q.ids),1]],15000)}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return store.set('mirando',0);vuelta=true;pegado.href=icono();for(const v of vivos)v.n.close();vivos=[]});

  // Un recordatorio del dueño: avisa aunque su tarea esté silenciada. El mismo, una vez entre todas las pestañas
  function recuerda(l,abre){pegado.href=icono(1);if(si())turno(()=>{if(Date.now()-store.get('mirando',0)<9000)return;const ya=store.get('recordadas',[]),n=l.filter(t=>!ya.includes(t.file+t.recordar));store.set('recordadas',[...ya,...n.map(t=>t.file+t.recordar)].slice(-50));
    for(const t of n)try{const a=new Notification('Recordatorio',{body:corta(t.title,140),tag:'recordar:'+t.file,icon:icono(0,128),silent:true,lang:'es'});a.onclick=()=>{window.focus();a.close();abre(t.file)}}catch{puede=false}})}
  // El permiso se pide solo desde un clic
  async function pon(v){if(v&&permiso()==='default')await Notification.requestPermission();store.set('avisos',v&&permiso()==='granted');ofrece()}
  function ofrece(){const e=$('#bofrece'),h=permiso()==='default'&&!store.get('avisos-no',false);if(h===!!e.firstChild)return;e.innerHTML=h?'<p>¿Te aviso cuando llegue una pregunta y no estés mirando?</p><div class="row"><button data-si>Avisarme</button><button>Ahora no</button></div>':''}
  $('#bofrece').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('si'in b.dataset)return pon(true).then(()=>say(si()?'Te avisaré, sin sonido. Se apaga en «Ajustes».':'El navegador no ha dado permiso. Puedes cambiarlo en «Ajustes».',[],7000));store.set('avisos-no',true);ofrece()};
  return{mira,alDia,recuerda,pon,olvida:ids=>nuevas.olvida(ids),
    get puede(){return puede},get si(){return si()},get texto(){return!puede?'Este navegador no puede avisarte con el tablero detrás. Al volver, una línea te dice qué ha llegado.':permiso()==='denied'?'El navegador tiene bloqueados los avisos de esta página: permítelos en el icono junto a la dirección.':si()?'Sin sonido y solo si no estás mirando. El tablero tiene que seguir abierto; si lleva rato detrás, pueden tardar un minuto.':'Con el tablero abierto pero detrás. El navegador te pedirá permiso.'},
    muda(c,pasa){nuevas.muda(pasa);for(const q of[...llegadas,...vivos])q.ids=q.ids.map(c)}};
}
