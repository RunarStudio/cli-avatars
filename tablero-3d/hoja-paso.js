// El siguiente paso entero al mantener el dedo en una caja o en una tarjeta: una hoja lejos del dedo, hasta el próximo toque. Si el dedo se mueve, se va.
import {PULSAR,QUIETO} from './movil.js';

export function crearHojaPaso({esc,tarea,lista,recomendada}){
  document.body.insertAdjacentHTML('beforeend','<aside id="hoja-paso" role="status" hidden></aside>');
  const el=document.querySelector('#hoja-paso');let cerro=false,larga=false,reloj=0,p=null;
  const rec=t=>{const s=recomendada(t);return s?`<p class="rec">★ Recomendada: ${esc(s)}</p>`:''};
  const quita=()=>{el.hidden=true};
  function pon(t,y){el.innerHTML=`<b>${esc(t.title)}</b><p>${esc((t.next||'').trim()||'Sin siguiente paso')}</p>${rec(t)}`;el.classList.toggle('arriba',y>innerHeight/2);el.hidden=false;el.scrollTop=0}
  // El toque que la quita no hace nada más en las cajas ni en las tarjetas
  addEventListener('pointerdown',e=>{cerro=!el.hidden&&!el.contains(e.target);if(cerro)quita()},true);
  el.onclick=()=>{if(!getSelection().toString())quita()};
  // En la lista: el desplazamiento, el gesto de lado y lo que se pulsa en la tarjeta van antes
  const suelta=()=>clearTimeout(reloj);
  lista.addEventListener('pointerdown',e=>{suelta();larga=false;const c=e.target.closest('.tar');if(!c||e.pointerType!=='touch'||!e.isPrimary||e.target.closest('button:not(.tit),input,textarea,select,img,.preg'))return;
    p={x:e.clientX,y:e.clientY};reloj=setTimeout(()=>{const t=tarea(c.dataset.f);if(!t)return;larga=true;pon(t,p.y);navigator.vibrate?.(12)},PULSAR)});
  lista.addEventListener('pointermove',e=>{if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>QUIETO){suelta();if(larga)quita()}});
  lista.addEventListener('pointerup',suelta);lista.addEventListener('pointercancel',()=>{suelta();if(larga)quita()});
  lista.addEventListener('click',e=>{if(larga||cerro){e.preventDefault();e.stopPropagation()}},true);
  return{pon,quita,get cerro(){return cerro}};
}
