// Una columna a pantalla completa en el móvil: las tarjetas de la lista por encima de todo. Se cierra tirando hacia abajo, con ✕, con Esc o con el «atrás» del teléfono.
export const BAJA=110; // píxeles que hay que tirar; un tirón rápido vale antes
export const cierra=(dy,ms)=>dy>=BAJA||dy>40&&dy/Math.max(1,ms)>.6;
// Solo tira si se baja, y desde las tarjetas solo si ya están arriba del todo: si no, el dedo las desplaza
export const tira=(dx,dy,arriba)=>arriba&&dy>0&&dy>Math.abs(dx);

export function crearPlena({lista,barra,ve,calma,atras}){
  const el=document.querySelector('#lista'),d=document.documentElement;let si=false,previa=false,de='',ya=false,p=null;
  function abre(z){if(si)return;previa=lista.si;de=z;si=true;d.classList.add('plena');d.classList.toggle('sobre-3d',!previa);lista.elige(z);lista.pon(true);el.scrollTop=0;history.pushState({plena:1},'');el.querySelector('#cima button:last-child').focus({preventScroll:true})}
  function quita(){const z=lista.zona();si=false;d.classList.remove('plena','sobre-3d');el.classList.remove('vuelve','baja');el.style.translate='';lista.pon(previa);if(!previa&&z&&z!==de)ve(z)}
  const fuera=()=>{if(!si)return false;if(history.state?.plena){ya=true;history.back()}else quita();return true};
  // «Atrás» cierra antes lo que haya abierto encima
  addEventListener('popstate',()=>{if(!si)return;const f=ya;ya=false;if(!f&&atras())return history.pushState({plena:1},'');quita()});
  barra.addEventListener('change',()=>{if(!barra.matches)fuera()});
  el.querySelector('#cima button:last-child').onclick=fuera;
  const baja=()=>{if(calma())return fuera();el.classList.add('vuelve');el.style.translate='0 100%';setTimeout(fuera,190)};
  el.addEventListener('touchstart',e=>{const t=e.touches[0];p=si&&e.touches.length===1&&!e.target.closest('input,textarea,select')?{x:t.clientX,y:t.clientY,t:e.timeStamp,arriba:el.scrollTop<=0||!!e.target.closest('#cima')}:null;el.classList.remove('vuelve')},{passive:true});
  // El primer movimiento decide: después, el navegador ya no deja quitarle el desplazamiento
  el.addEventListener('touchmove',e=>{if(!p)return;const t=e.touches[0],dy=t.clientY-p.y;p.va??=tira(t.clientX-p.x,dy,p.arriba);if(!p.va)return p=null;if(e.cancelable)e.preventDefault();p.dy=Math.max(0,dy);p.fin=e.timeStamp;el.classList.add('baja');el.style.translate=`0 ${p.dy}px`},{passive:false});
  for(const n of['touchend','touchcancel'])el.addEventListener(n,()=>{const q=p;p=null;if(!q?.va)return;el.classList.remove('baja');if(n==='touchend'&&cierra(q.dy,q.fin-q.t))return baja();el.classList.toggle('vuelve',!calma());el.style.translate=''});
  return{abre,cierra:fuera};
}
