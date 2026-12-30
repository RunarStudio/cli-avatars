// Los gestos sobre las tarjetas del móvil: deslizar una a la izquierda la aparca y a la derecha la devuelve a «Me toca». Aquí se decide el gesto; qué cambia en la tarea, en index.html.
export const ORILLA=24,FIRME=12; // píxeles del borde que son del teléfono, para su «atrás»; y los que hacen falta para saber hacia dónde va el dedo
// '' mientras no está claro. Manda el desplazamiento vertical: para ser de lado tiene que serlo casi del todo
export const eje=(dx,dy)=>Math.hypot(dx,dy)<FIRME?'':Math.abs(dx)>1.8*Math.abs(dy)?'x':'y';
export const empieza=(x,ancho)=>x>=ORILLA&&x<=ancho-ORILLA;
export const cumple=(dx,ancho)=>Math.abs(dx)>=ancho/3;
// A qué zona la lleva cada lado, o nada si ahí no se mueve
export const destino=(zona,dx)=>dx>0?zona==='mine'?'':'mine':zona==='parked'||zona==='done'?'':'parked';

const TIRA={mine:'Me toca',parked:'Aparcar'};
export function crearDeslizar({el,quieto,calma,zonaDe,mueve,vibra}){
  let g=null;
  const suelta=()=>{const c=g?.c;g=null;if(!c)return;c.classList.remove('desliza','listo');c.style.removeProperty('--dx')};
  el.addEventListener('pointerdown',e=>{suelta();const c=e.target.closest('.tar');if(!c||e.pointerType==='mouse'||!e.isPrimary||quieto()||!empieza(e.clientX,innerWidth)||e.target.closest('input,textarea,select'))return;g={c,f:c.dataset.f,id:e.pointerId,x:e.clientX,y:e.clientY,ancho:c.offsetWidth,z:zonaDe(c.dataset.f)}});
  el.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x;
    if(!g.va){const a=eje(dx,e.clientY-g.y);if(!a)return;if(a==='y'||!destino(g.z,dx))return void(g=null);g.va=1;g.c.classList.add('desliza');g.c.setPointerCapture(e.pointerId)}
    const a=destino(g.z,dx),listo=!!a&&cumple(dx,g.ancho);g.dx=a?dx:0;if(a)g.c.dataset.tira=TIRA[a];g.c.style.setProperty('--dx',g.dx+'px');if(listo!==!!g.listo){g.listo=listo;g.c.classList.toggle('listo',listo);if(listo)vibra()}});
  el.addEventListener('pointercancel',suelta);
  el.addEventListener('pointerup',async e=>{if(!g?.va||e.pointerId!==g.id)return void(g=null);const{c,f,dx,listo,z}=g;
    addEventListener('click',para,true);setTimeout(()=>removeEventListener('click',para,true),60);
    if(!listo||calma())return suelta(),listo&&mueve(f,destino(z,dx));
    g=null;c.classList.remove('desliza');c.classList.add('sale');c.style.setProperty('--dx',Math.sign(dx)*110+'%');await new Promise(r=>setTimeout(r,170));mueve(f,destino(z,dx));c.classList.remove('sale','listo');c.style.removeProperty('--dx')});
  const para=e=>{e.preventDefault();e.stopPropagation()}; // soltar la tarjeta no la abre
}
