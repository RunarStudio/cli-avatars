// El minimapa: las zonas, las cajas y lo que ve la cámara, plano y desde arriba. Se vuelve a dibujar solo si algo de eso cambia.
import {enMapa} from './marca-turno.js';
const ANCHO=210,ALTO=150;

// datos(): {lay,skin,trabajan:{zona:cuántos},libres,cajas:[{x,z,w,d,trabajan,pide,fuera}]}; vista(): las cuatro esquinas de la pantalla sobre el suelo
export function crearMapa({store,datos,vista,aZona,aPunto}){
  document.querySelector('#cam').insertAdjacentHTML('beforebegin','<button id="con-mapa" class="ancho" title="Mostrar u ocultar el minimapa">Mapa</button>');
  document.querySelector('#ir').insertAdjacentHTML('beforebegin','<canvas id="mapa" role="img" aria-label="Minimapa del tablero"></canvas>');
  const el=document.querySelector('#mapa'),b=document.querySelector('#con-mapa'),g=el.getContext('2d');let si=store.get('mapa',true),clave='',k=1,x0=0,z0=0,toque=null;
  const pon=()=>{el.hidden=!si;b.setAttribute('aria-pressed',si);clave='';pinta()};
  b.onclick=()=>{si=!si;store.set('mapa',si);pon()};
  function pinta(){if(!si||!el.offsetParent)return;const{lay,skin,trabajan,libres,cajas}=datos(),v=vista(),c=JSON.stringify([lay.key,lay.x1,skin.id,trabajan,libres,cajas,v.map(p=>p.map(n=>+n.toFixed(1))),el.parentElement.clientHeight,devicePixelRatio]);if(c===clave)return;clave=c;
    x0=-lay.w/2-1;z0=lay.z0-.4;const w=lay.x1+1-x0,d=lay.d/2+1-z0,r=devicePixelRatio;k=Math.min(ANCHO/w,Math.min(ALTO,el.parentElement.clientHeight*(libres.length?.19:.16))/d);el.classList.toggle('alto',!libres.length);el.style.width=w*k+'px';el.style.height=d*k+'px';el.width=w*k*r;el.height=d*k*r;
    g.setTransform(k*r,0,0,k*r,-x0*k*r,-z0*k*r);const caja=(q,e)=>{g.beginPath();g.roundRect(q.x,q.z,q.w,q.d,e)};
    for(const q of lay.zones){const[suelo,borde]=skin.plano(q);caja({...q,z:q.z-lay.d/2},.4);g.fillStyle=suelo;g.fill();if(borde){g.strokeStyle=borde;g.lineWidth=1/k;g.stroke()}}
    libres.forEach((q,i)=>{caja(q,2.4);g.fillStyle=(skin.charcos??['#2f8f9c','#6e3450'])[i];g.fill()});
    // Un punto por cada uno que trabaja en la caja, hasta tres, del color de su IA. Si además pregunta, van a la derecha del «?»
    for(const q of cajas){g.globalAlpha=q.fuera?.25:1;caja(q,.3);g.fillStyle=skin.caja;g.fill();const l=q.trabajan.slice(0,3),r=3.3/k,pide=q.pide==='pregunta';
      l.forEach((c,i)=>{const j=i-(l.length-1)/2;g.beginPath();g.arc(q.x+q.w/2+(pide?q.w*.22+j*1.1*r:j*1.7*r),q.z+q.d/2,r,0,7);g.fillStyle=c;g.fill();g.strokeStyle='#17120b';g.lineWidth=1/k;g.stroke()});
      if(pide)enMapa(g,'pregunta',q.x+q.w*(l.length?.2:.5),q.z+q.d/2+10/2/k,10,k)}
    g.globalAlpha=1;g.font=`700 ${11/k}px "Segoe UI",sans-serif`;g.textAlign='center';g.textBaseline='middle';
    // Cuántos trabajan en cada zona, en la esquina de arriba de su primera losa
    for(const[n,c]of Object.entries(trabajan)){const q=lay.zones.filter(q=>q.n===n).sort((a,b)=>a.z-b.z)[0];if(!q)continue;const an=Math.max(15/k,g.measureText(c).width+8/k),x=q.x+q.w-an/2+3/k,z=q.z-lay.d/2-5/k;
      caja({x:x-an/2,z:z-7/k,w:an,d:14/k},7/k);g.fillStyle='#101418';g.fill();g.strokeStyle='#ffffffb0';g.lineWidth=1/k;g.stroke();g.fillStyle='#fff';g.fillText(c,x,z+.5/k)}
    const traza=()=>v.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.beginPath();g.rect(x0,z0,w,d);traza();g.closePath();g.fillStyle='#0005';g.fill('evenodd');g.beginPath();traza();g.closePath();g.strokeStyle='#fff';g.lineWidth=1.5/k;g.stroke()}
  const en=e=>{const r=el.getBoundingClientRect();return[(e.clientX-r.left)/k+x0,(e.clientY-r.top)/k+z0]};
  el.onpointerdown=e=>{if(e.button)return;el.setPointerCapture(e.pointerId);toque={x:e.clientX,y:e.clientY}};
  el.onpointermove=e=>{if(!toque||!toque.va&&Math.hypot(e.clientX-toque.x,e.clientY-toque.y)<5)return;toque.va=true;aPunto(...en(e),true)};
  el.onpointercancel=()=>toque=null;
  el.onpointerup=e=>{const t=toque;toque=null;if(!t||t.va)return;const[x,z]=en(e),{lay}=datos(),q=lay.zones.find(q=>x>=q.x-.2&&x<=q.x+q.w+.2&&z>=q.z-lay.d/2-.2&&z<=q.z+q.d-lay.d/2+.2);q?aZona(q):aPunto(x,z)};
  pon();return{pinta};
}
