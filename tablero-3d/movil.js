// El tablero en un móvil o una tableta: qué aparato es, los dedos sobre el suelo 3D y el teclado en pantalla. El aspecto, en movil.css.
// La clase la pone index.html antes de pintar. Es por aparato, no por ancho: una ventana estrecha en el PC sí abre Cursor
import {marca} from './marca-turno.js';
import {frase} from './presencia.js';
export const MOVIL=document.documentElement.classList.contains('movil');
// Instalado en la pantalla de inicio: sin barra del navegador, ni atrás ni recargar
export const APP=MOVIL&&(navigator.standalone===true||matchMedia('(display-mode:standalone)').matches);
export const telefono=()=>MOVIL&&Math.min(innerWidth,innerHeight)<=500;
// La pantalla estrecha de movil.css, donde sale la barra de abajo
export const barra=matchMedia('(max-width:860px),(max-height:500px)'),conBarra=()=>MOVIL&&barra.matches;
export const tumbado=()=>telefono()&&innerHeight<=500;
export const CAIDO=MOVIL?'No llego a tu PC. Mira que esté encendido, con el tablero abierto, y que Tailscale esté conectado aquí. Sigo probando.':'El servidor local no responde. Vuelve a abrir «Abrir Tablero.cmd».';
// Botones que abren una app del PC: en el móvil no se ofrecen
export const enPC=l=>MOVIL?[]:l;
// Lo que el tablero puede hacer llegar a una IA sin abrir su app: un mensaje a un chat de Claude
export const llega=c=>!MOVIL||c.ia==='Claude'&&!c.nochat;
// La caja crece con el texto donde CSS aún no sabe hacerlo solo
export const crece=e=>{if(!e||CSS.supports('field-sizing','content'))return;e.style.height='auto';if(e.value)e.style.height=e.scrollHeight+2+'px'};

// --kb: lo que tapa el teclado. Con zoom en la página no se sabe, y se deja como estaba
const vv=window.visualViewport;
if(MOVIL&&vv){let antes=0;const mide=()=>{if(vv.scale>1.05)return;const kb=Math.max(0,Math.round(document.documentElement.clientHeight-vv.height-vv.offsetTop));if(kb===antes)return;antes=kb;document.documentElement.style.setProperty('--kb',kb+'px');
  if(kb)requestAnimationFrame(()=>document.activeElement?.scrollIntoView?.({block:'nearest'}))};vv.addEventListener('resize',mide);vv.addEventListener('scroll',mide)}

export const PULSAR=420,QUIETO=9,CERCA=26; // ms para levantar algo; píxeles que un dedo quieto puede moverse; y los que puede fallar
// Uno mueve la vista, dos la acercan, y una caja se levanta si se mantiene pulsada. press(), drag() y pan() son los de index.html; agarra() para la cámara donde está; pellizca() la mueve sin retraso; larga(t,y) al mantener una caja, y sin nada si después se mueve
export function crearDedos(cv,{quieto,press,drag,coge,mueve,pan,agarra,pellizca,calma,recto,larga}){
  // Un dedo que va hacia arriba o hacia abajo no se lleva la columna de lado
  const lleva=(p,a,b)=>{if(!p?.recto)return pan(a.x,a.y,b.x,b.y);const r=cv.getBoundingClientRect(),x=r.left+r.width/2;pan(x,a.y,x,b.y)};
  const l=new Map();let reloj=0,orilla=0,rastro=[],inercia=0,prisa=0;const P=e=>({x:e.clientX,y:e.clientY}),dedo=e=>e.pointerType==='touch',lejos=(e,p)=>Math.hypot(e.clientX-p.x,e.clientY-p.y);
  // Con una caja en la mano, el borde de la pantalla mueve el tablero
  function bordea(){const e=[...l.values()][0];if(!drag()||!e)return clearInterval(orilla);if(press().toque)return;const r=cv.getBoundingClientRect(),v=(p,a,b)=>p<a+40?1:p>b-40?-1:0,x=v(e.x,r.left,r.right)*7,y=v(e.y,r.top+40,r.bottom)*7;if(x||y){pan(e.x,e.y,e.x+x,e.y+y);mueve({clientX:e.x,clientY:e.y,pointerType:'touch'})}}
  const para=()=>{cancelAnimationFrame(inercia);const v=prisa;prisa=0;return v};
  // Al soltar, el tablero sigue un poco
  function suelta(p){const a=rastro[0],b=rastro.at(-1),t=b&&b.t-a.t;if(calma()||!(t>15)||performance.now()-b.t>60)return;let vx=(b.x-a.x)/t,vy=(b.y-a.y)/t,antes=performance.now();if(Math.hypot(vx,vy)<.15)return;
    const paso=n=>{const dt=Math.min(32,Math.max(0,n-antes)),k=Math.exp(-dt/300);antes=n;lleva(p,b,{x:b.x+vx*dt,y:b.y+vy*dt});vx*=k;vy*=k;prisa=Math.hypot(vx,vy);if(prisa>.02)inercia=requestAnimationFrame(paso);else prisa=0};inercia=requestAnimationFrame(paso)}
  addEventListener('pointerdown',e=>{if(e.target!==cv)para()},true); // una pestaña pulsada con el tablero aún lanzado manda ella
  cv.addEventListener('pointerdown',e=>{if(!dedo(e))return;if(e.isPrimary)l.clear();const v=para();l.set(e.pointerId,P(e));rastro=[];clearTimeout(reloj);const p=press();if(l.size>1){if(p){p.corre=1;p.varios=1}return agarra()}if(!p)return;
    p.pan=true;p.t=e.timeStamp;if(v>.6)p.corre=p.varios=1; // un toque que frena un tablero lanzado solo lo frena
    else if(p.b)reloj=setTimeout(()=>{if(press()!==p||p.corre)return;p.larga=1;larga(p.b.t,e.clientY);if(quieto())return void navigator.vibrate?.(12);p.pan=false;p.toque=1;coge();const q=l.get(e.pointerId);mueve({clientX:q.x,clientY:q.y,pointerType:'touch'});navigator.vibrate?.(12);clearInterval(orilla);orilla=setInterval(bordea,30)},PULSAR)});
  cv.addEventListener('pointermove',e=>{const a=l.get(e.pointerId),p=press();if(!a)return;if(p?.larga&&lejos(e,p)>QUIETO+3)larga();if(drag()){if(lejos(e,p)>QUIETO+3)p.toque=0;l.set(e.pointerId,P(e));return}
    if(l.size===1){if(p&&!p.corre){if(lejos(e,a)<QUIETO)return;p.corre=1;p.recto=recto()&&Math.abs(e.clientY-a.y)>1.5*Math.abs(e.clientX-a.x);clearTimeout(reloj);agarra()}l.set(e.pointerId,P(e));rastro=[...rastro.filter(r=>e.timeStamp-r.at<90),{...P(e),at:e.timeStamp,t:performance.now()}];return lleva(p,a,P(e))}
    const [m,n]=[...l.values()];l.set(e.pointerId,P(e));const [o,q]=[...l.values()],d=(a,b)=>Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),x=(o.x+q.x)/2,y=(o.y+q.y)/2;pan((m.x+n.x)/2,(m.y+n.y)/2,x,y);pellizca(d(o,q)/d(m,n),{clientX:x,clientY:y})});
  // Sin esto, el clic que el navegador inventa tras el toque cae en la columna recién abierta: abre un desplegable o manda una respuesta
  cv.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();document.activeElement?.blur()},{passive:false});
  // Un dedo que rueda un poco al tocar también es un toque. Corre antes que el pointerup de index.html
  for(const t of['pointerup','pointercancel'])cv.addEventListener(t,e=>{if(!l.delete(e.pointerId))return;clearTimeout(reloj);const p=press();if(t==='pointercancel')return;
    if(p?.corre&&!p.varios&&!p.larga&&e.timeStamp-p.t<600&&lejos(e,p)<20)p.toque=1;else if(!l.size&&!drag()&&(!p||p.corre))suelta(p);rastro=[]});
}

// Qué tarea quiere un dedo: su avatar o su aviso, la caja que toca o, si no hay otra cosa debajo, la más cercana
export function crearPunteria({cv,cam,boxes,pick,otro,T}){
  const v=new T.Vector3();
  return e=>{const r=cv.getBoundingClientRect(),X=q=>{q.project(cam);return[r.left+(q.x+1)/2*r.width,r.top+(1-q.y)/2*r.height]},x=e.clientX,y=e.clientY,caja=pick(e);let b=null,m=1/0;
    for(const c of boxes.values())for(const a of c.avs){if(!a.acc)continue;const k=a.raiz.getWorldScale(v).x,o=a.raiz.getWorldPosition(new T.Vector3()),[px,py]=X(o.clone()),[,cy]=X(o.clone().setY(o.y+(a.aviso.visible?2.1:1.5)*k)),[qx]=X(o.clone().setX(o.x+(a.aviso.visible?.75:.5)*k)),d=Math.abs(x-px);
      if(y<=py&&y>=cy&&d<=qx-px&&d<m&&!(caja&&caja!==c&&caja.p.z>c.p.z+.5)){m=d;b=c}}
    if(b||caja||otro())return b||caja;m=CERCA;
    for(const c of boxes.values()){const l=[0,1,2,3,4,5,6,7].map(i=>X(v.set(c.p.x+(i&1?1.5:-1.5),i&2?c.v.h:0,c.p.z+(i&4?.95:-.95)))),xs=l.map(p=>p[0]),ys=l.map(p=>p[1]),d=Math.hypot(Math.max(Math.min(...xs)-x,0,x-Math.max(...xs)),Math.max(Math.min(...ys)-y,0,y-Math.max(...ys)));if(d<m){m=d;b=c}}
    return b}
}

// La barra de abajo: una pestaña por columna, con su cuenta, y «+». Arriba, «te tocan» lleva a la siguiente que espera al dueño, las preguntas primero
const PESTANAS={mine:'Me toca',claude:'IAs',wait:'Otros',parked:'Aparcado',done:'Hecho'};
export function crearAtajos({zona,mias,tapada,abre,preguntan,leida,tocan,tareas,zonaDe,fuera,columna,trabajan}){
  const $=s=>document.querySelector(s),ir=$('#ir'),nueva=$('#new'),pop=$('#cuentas-pop');let i=-1,ult='',puesta='';
  ir.insertAdjacentHTML('afterbegin',Object.keys(PESTANAS).map(z=>`<button data-z="${z}"></button>`).join(''));
  if(MOVIL){const sitio=()=>barra.matches?ir.append(nueva):$('#undo').after(nueva);sitio();barra.addEventListener('change',sitio);pop.prepend($('#verchats'))}
  // Por turno: la que va detrás de «desde» si está en la lista, o de la última visitada; si esa ya no está, la que ocupa su sitio
  function siguiente(desde,todas){const l=todas?tocan():preguntan();if(!l.length)return;const de=l.some(t=>t.file===desde)?desde:ult,j=l.findIndex(t=>t.file===de);i=(j<0?Math.max(i,0):j+1)%l.length;ult=l[i].file;return l[i]}
  ir.addEventListener('click',e=>{const z=e.target.closest('[data-z]')?.dataset.z;if(z)(z===puesta?abre:zona)(z)});
  $('#tocan').addEventListener('click',e=>{if(!conBarra())return;e.stopPropagation();if(tapada())return mias();const t=siguiente(null,1);if(t)zona(null,t)});
  return{siguiente,cuenta(){const l=tareas(),p=preguntan().filter(t=>!leida(t)),b=trabajan();$('#tocan').classList.toggle('preguntan',p.length>0);
      for(const e of ir.querySelectorAll('[data-z]')){const z=e.dataset.z,suyas=l.filter(t=>zonaDe(t)===z),n=suyas.filter(t=>!fuera(t)).length,q=p.some(t=>zonaDe(t)===z),h=`<b>${n}</b>${PESTANAS[z]}${q?marca('pregunta'):''}${z==='claude'&&b?'<i class="luz"></i>':''}`;
        if(e.innerHTML!==h)e.innerHTML=h;e.setAttribute('aria-label',`${PESTANAS[z]}: ${n===suyas.length?n:n+' de '+suyas.length}${q?', te preguntan':''}${z==='claude'&&b?', '+frase(b):''}`)}},
    marca(){const c=columna();if(c===puesta)return;puesta=c;ir.dataset.columna=c;ir.querySelectorAll('[data-z]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.z===c);b.title=b.dataset.z===c?'Púlsala otra vez para verla a pantalla completa':''})}};
}
