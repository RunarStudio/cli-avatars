// «Foto»: el tablero como se ve, en un PNG. No sale de este aparato: lo baja el navegador o, en un iPhone, lo da su hoja de compartir.
import {telefono} from './movil.js';
import {bajar} from './bajar.js';
const MAX=16e6; // píxeles: con más, un iPhone deja el lienzo en blanco

// limpia() quita lo que solo está por el ratón; dibuja() pinta un fotograma ya
export function crearFoto({si,R,vista,say,limpia,dibuja,columna}){
  document.querySelector('#cam').insertAdjacentHTML('beforebegin','<button id="foto" class="ancho" popovertarget="foto-que" title="Guardar el tablero como imagen">Foto</button><div id="foto-que" popover role="group" aria-label="Foto de"><button data-foto="">Todo</button><button data-foto="mine">Me toca</button></div>');
  const que=document.querySelector('#foto-que');que.onclick=e=>{const b=e.target.closest('button');if(b){que.hidePopover();haz(b.dataset.foto)}};
  que.addEventListener('toggle',e=>{if(e.newState==='open'){const r=document.querySelector('#foto').getBoundingClientRect();que.style.left=Math.min(r.left,innerWidth-que.offsetWidth-12)+'px';que.style.top=r.top-que.offsetHeight-8+'px'}});
  let en=false;
  function lienzo(){const cv=R.domElement,g=R.getContext(),antes=R.getPixelRatio(),w=cv.width/antes,h=cv.height/antes,k=Math.max(antes,Math.min(2,Math.sqrt(MAX/w/h),g.getParameter(g.MAX_RENDERBUFFER_SIZE)/Math.max(w,h))),c=document.createElement('canvas');
    try{R.setPixelRatio(k);dibuja();c.width=cv.width;c.height=cv.height;c.getContext('2d').drawImage(cv,0,0)}finally{R.setPixelRatio(antes);dibuja()}return c}
  async function haz(z){if(en)return;en=true;try{limpia();await new Promise(r=>setTimeout(r,400));limpia();
      const b=await new Promise(r=>(z?columna(z):lienzo()).toBlob(r,'image/png')),d=new Date(),n=x=>String(x).padStart(2,'0');if(!b)return say('Este navegador no ha podido hacer la foto.',[],6000);
      const f=new File([b],`tablero-3d-${z?'me-toca-':''}${d.getFullYear()}-${n(d.getMonth()+1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.png`,{type:'image/png'});
      bajar(f,{hecho:()=>say('Foto guardada: '+f.name,[],5000),lista:fn=>say('La foto está lista.',[['Compartir',fn,1]])})}finally{en=false}}
  vista.suma('mi-foto',{html:()=>telefono()&&si()?'<h3>Foto</h3><p>El tablero como se ve ahora, o tu columna entera.</p><div class="row"><button data-foto="">Todo</button><button data-foto="mine">Me toca</button></div>':'',clic:b=>haz(b.dataset.foto)});
}
