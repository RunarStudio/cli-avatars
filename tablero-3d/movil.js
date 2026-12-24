// El tablero en un móvil o una tableta: qué aparato es, los dedos sobre el suelo 3D y el teclado en pantalla. El aspecto, en movil.css.
// La clase la pone index.html antes de pintar. Es por aparato, no por ancho: una ventana estrecha en el PC sí abre Cursor
export const MOVIL=document.documentElement.classList.contains('movil');
export const telefono=()=>MOVIL&&Math.min(innerWidth,innerHeight)<=500;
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

export const PULSAR=380,QUIETO=9; // ms para levantar algo y píxeles que un dedo quieto puede moverse
// Uno mueve la vista, dos la acercan, y una caja se levanta si se mantiene pulsada. press() y drag() son los de index.html
export function crearDedos(cv,{press,drag,coge,mueve,pan,zoomBy}){
  const l=new Map();let reloj=0,orilla=0;const P=e=>({x:e.clientX,y:e.clientY}),dedo=e=>e.pointerType==='touch';
  // Con una caja en la mano, el borde de la pantalla mueve el tablero
  function bordea(){const e=[...l.values()][0];if(!drag()||!e)return clearInterval(orilla);const r=cv.getBoundingClientRect(),v=(p,a,b)=>p<a+40?1:p>b-40?-1:0,x=v(e.x,r.left,r.right)*7,y=v(e.y,r.top+40,r.bottom)*7;if(x||y){pan(e.x,e.y,e.x+x,e.y+y);mueve({clientX:e.x,clientY:e.y,pointerType:'touch'})}}
  cv.addEventListener('pointerdown',e=>{if(!dedo(e))return;l.set(e.pointerId,P(e));clearTimeout(reloj);const p=press();if(!p)return;if(l.size>1)return p.corre=1;
    p.pan=true;if(p.b)reloj=setTimeout(()=>{if(press()!==p||p.corre)return;p.pan=false;coge();const q=l.get(e.pointerId);mueve({clientX:q.x,clientY:q.y,pointerType:'touch'});navigator.vibrate?.(12);clearInterval(orilla);orilla=setInterval(bordea,30)},PULSAR)});
  cv.addEventListener('pointermove',e=>{const a=l.get(e.pointerId),p=press();if(!a)return;if(!p||drag()){l.set(e.pointerId,P(e));return}
    if(l.size===1){if(!p.corre&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<QUIETO)return;p.corre=1;clearTimeout(reloj);l.set(e.pointerId,P(e));return pan(a.x,a.y,e.clientX,e.clientY)}
    const [m,n]=[...l.values()];l.set(e.pointerId,P(e));const [o,q]=[...l.values()],d=(a,b)=>Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),x=(o.x+q.x)/2,y=(o.y+q.y)/2;pan((m.x+n.x)/2,(m.y+n.y)/2,x,y);zoomBy(d(o,q)/d(m,n),{clientX:x,clientY:y})});
  for(const t of['pointerup','pointercancel'])cv.addEventListener(t,e=>{l.delete(e.pointerId);clearTimeout(reloj)});
}
