// «Foto»: el tablero como se ve, en un PNG. No sale de este aparato: lo baja el navegador o, en un iPhone, lo da su hoja de compartir.
import {telefono} from './movil.js';
import {bajar} from './bajar.js';
const MAX=16e6; // píxeles: con más, un iPhone deja el lienzo en blanco

// limpia() quita lo que solo está por el ratón; dibuja() pinta un fotograma ya
export function crearFoto({si,R,vista,say,limpia,dibuja}){
  document.querySelector('#cam').insertAdjacentHTML('beforebegin','<button id="foto" class="ancho" title="Guardar el tablero como imagen">Foto</button>');
  let en=false;
  function lienzo(){const cv=R.domElement,g=R.getContext(),antes=R.getPixelRatio(),w=cv.width/antes,h=cv.height/antes,k=Math.max(antes,Math.min(2,Math.sqrt(MAX/w/h),g.getParameter(g.MAX_RENDERBUFFER_SIZE)/Math.max(w,h))),c=document.createElement('canvas');
    try{R.setPixelRatio(k);dibuja();c.width=cv.width;c.height=cv.height;c.getContext('2d').drawImage(cv,0,0)}finally{R.setPixelRatio(antes);dibuja()}return c}
  async function haz(){if(en)return;en=true;try{limpia();await new Promise(r=>setTimeout(r,400));limpia();
      const b=await new Promise(r=>lienzo().toBlob(r,'image/png')),d=new Date(),n=x=>String(x).padStart(2,'0');if(!b)return say('Este navegador no ha podido hacer la foto.',[],6000);
      const f=new File([b],`tablero-3d-${d.getFullYear()}-${n(d.getMonth()+1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.png`,{type:'image/png'});
      bajar(f,{hecho:()=>say('Foto guardada: '+f.name,[],5000),lista:fn=>say('La foto está lista.',[['Compartir',fn,1]])})}finally{en=false}}
  document.querySelector('#foto').onclick=haz;
  vista.suma('mi-foto',{html:()=>telefono()&&si()?'<h3>Foto</h3><p>El tablero como se ve ahora, sin botones.</p><button>Hacer la foto</button>':'',clic:haz});
}
