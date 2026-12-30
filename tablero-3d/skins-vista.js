// Las skins en «Vista», solo en el teléfono: una fila que se desliza. Cambia con lo mismo que «Ajustes» y no se cierra.
import {telefono} from './movil.js';
import {SKINS,SKIN} from './skins.js';
const l=Object.values(SKINS);

export function crearSkinsVista({vista,viste}){
  if(!telefono())return;
  // Al repintarse, la fila sigue donde estaba, con la elegida a la vista
  const sitio=x=>{const f=document.querySelector('#mi-skins .fila'),b=f?.querySelector('[aria-pressed=true]');if(b)f.scrollLeft=Math.min(b.offsetLeft-f.offsetLeft-16,Math.max(x,b.offsetLeft-f.offsetLeft+b.offsetWidth+16-f.clientWidth))};
  vista.suma('mi-skins',{html(){const x=document.querySelector('#mi-skins .fila')?.scrollLeft||0;queueMicrotask(()=>sitio(x));
    return`<h3>Skin</h3><div class="fila">${l.map((s,i)=>`<button data-k="${s.id}" aria-pressed="${s.id===SKIN.id}" style="--n:${i/(l.length-1)}"><i style="background-size:${l.length*100}% 100%"></i>${s.nombre}</button>`).join('')}</div>`},
    clic(b){if(b.dataset.k!==SKIN.id)viste(b.dataset.k)}});
}
