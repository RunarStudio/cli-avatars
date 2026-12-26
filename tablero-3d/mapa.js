// El minimapa: las zonas, las cajas y lo que ve la cámara, plano y desde arriba. Se vuelve a dibujar solo si algo de eso cambia.
import {enMapa} from './marca-turno.js';
const ANCHO=210,ALTO=150;

// datos(): {lay,skin,libres,cajas:[{x,z,w,d,colores,pide,fuera}]}; vista(): las cuatro esquinas de la pantalla sobre el suelo
export function crearMapa({store,datos,vista,aZona,aPunto}){
  document.querySelector('#cam').insertAdjacentHTML('beforebegin','<button id="con-mapa" class="ancho" title="Mostrar u ocultar el minimapa">Mapa</button>');
  document.querySelector('#ir').insertAdjacentHTML('beforebegin','<canvas id="mapa" role="img" aria-label="Minimapa del tablero"></canvas>');
  const el=document.querySelector('#mapa'),b=document.querySelector('#con-mapa'),g=el.getContext('2d');let si=store.get('mapa',true),clave='',k=1,x0=0,z0=0,toque=null;
  const pon=()=>{el.hidden=!si;b.setAttribute('aria-pressed',si);clave='';pinta()};
  b.onclick=()=>{si=!si;store.set('mapa',si);pon()};
  function pinta(){if(!si||!el.offsetParent)return;const{lay,skin,libres,cajas}=datos(),v=vista(),c=JSON.stringify([lay.key,lay.x1,skin.id,libres,cajas,v.map(p=>p.map(n=>+n.toFixed(1))),el.parentElement.clientHeight,devicePixelRatio]);if(c===clave)return;clave=c;
    x0=-lay.w/2-1;z0=lay.z0-.4;const w=lay.x1+1-x0,d=lay.d/2+1-z0,r=devicePixelRatio;k=Math.min(ANCHO/w,Math.min(ALTO,el.parentElement.clientHeight*(libres.length?.19:.16))/d);el.classList.toggle('alto',!libres.length);el.style.width=w*k+'px';el.style.height=d*k+'px';el.width=w*k*r;el.height=d*k*r;
    g.setTransform(k*r,0,0,k*r,-x0*k*r,-z0*k*r);const caja=(q,e)=>{g.beginPath();g.roundRect(q.x,q.z,q.w,q.d,e)};
    for(const q of lay.zones){const[suelo,borde]=skin.plano(q);caja({...q,z:q.z-lay.d/2},.4);g.fillStyle=suelo;g.fill();if(borde){g.strokeStyle=borde;g.lineWidth=1/k;g.stroke()}}
    libres.forEach((q,i)=>{caja(q,2.4);g.fillStyle=(skin.charcos??['#2f8f9c','#6e3450'])[i];g.fill()});
    for(const q of cajas){g.globalAlpha=q.fuera?.25:1;const n=q.colores.length||1;caja(q,.3);g.save();g.clip();for(let i=0;i<n;i++){g.fillStyle=q.colores[i]||skin.caja;g.fillRect(q.x+q.w/n*i,q.z,q.w/n+.05,q.d)}g.restore();}
    for(const q of cajas)if(q.pide){g.globalAlpha=q.fuera?.25:1;enMapa(g,q.pide,q.x+q.w/2,q.z+q.d/2+(q.pide==='pregunta'?10:8)/2/k,q.pide==='pregunta'?10:8,k)}
    g.globalAlpha=1;const traza=()=>v.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.beginPath();g.rect(x0,z0,w,d);traza();g.closePath();g.fillStyle='#0005';g.fill('evenodd');g.beginPath();traza();g.closePath();g.strokeStyle='#fff';g.lineWidth=1.5/k;g.stroke()}
  const en=e=>{const r=el.getBoundingClientRect();return[(e.clientX-r.left)/k+x0,(e.clientY-r.top)/k+z0]};
  el.onpointerdown=e=>{if(e.button)return;el.setPointerCapture(e.pointerId);toque={x:e.clientX,y:e.clientY}};
  el.onpointermove=e=>{if(!toque||!toque.va&&Math.hypot(e.clientX-toque.x,e.clientY-toque.y)<5)return;toque.va=true;aPunto(...en(e),true)};
  el.onpointercancel=()=>toque=null;
  el.onpointerup=e=>{const t=toque;toque=null;if(!t||t.va)return;const[x,z]=en(e),{lay}=datos(),q=lay.zones.find(q=>x>=q.x-.2&&x<=q.x+q.w+.2&&z>=q.z-lay.d/2-.2&&z<=q.z+q.d-lay.d/2+.2);q?aZona(q):aPunto(x,z)};
  pon();return{pinta};
}
