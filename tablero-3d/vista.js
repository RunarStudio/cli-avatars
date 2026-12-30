// «Vista»: la hoja que dice qué se ve en el tablero. Cada parte (archivadas.js…) suma su sección con suma().
import {telefono} from './movil.js';
const $=s=>document.querySelector(s);

export function crearVista(){
  $('#ias').insertAdjacentHTML('afterend','<aside id="mirador" aria-label="Vista" hidden><div class="alto"><button class="x" aria-label="Cerrar">✕</button></div></aside>');
  const el=$('#mirador'),partes=[];let pulsa=false;
  // Al soltar el botón o salir de un campo se pinta lo que esperaba
  el.addEventListener('pointerdown',()=>pulsa=true);for(const e of['pointerup','pointercancel'])addEventListener(e,()=>{if(pulsa){pulsa=false;setTimeout(pinta)}});el.addEventListener('focusout',()=>setTimeout(pinta));
  // html() da la sección; clic() y escribe() reciben lo que se pulsa y lo que se escribe en ella
  function suma(id,{html,clic,escribe}){const s=document.createElement('section');s.id=id;s.onclick=e=>{const b=e.target.closest('button');if(b)clic(b)};if(escribe)s.oninput=e=>escribe(e.target,s);el.append(s);partes.push({s,html,visto:''})}
  // Lo que se está pulsando o escribiendo no se repinta debajo
  function pinta(){$('#abre-vista')?.setAttribute('aria-expanded',!el.hidden);if(el.hidden)return;coloca();const a=document.activeElement;
    for(const p of partes){if(pulsa||p.s.contains(a)&&a.matches('input:not([type=checkbox]),select'))continue;const h=p.html();if(h===p.visto)continue;const k=p.s.contains(a)&&a.dataset.k;p.visto=h;p.s.innerHTML=h;if(k)[...p.s.querySelectorAll('[data-k]')].find(x=>x.dataset.k===k)?.focus({preventScroll:true})}}
  // Bajo la tira de las IAs, y bajo el aviso de los filtros si está ahí
  function coloca(){if(el.hidden)return;const a=$('#ias'),f=$('#filtrado'),y=Math.max(a.offsetTop+a.offsetHeight,f.hidden?0:f.offsetTop+f.offsetHeight)+6;el.style.top=y+'px';el.style.left=a.offsetLeft+'px';el.style.maxHeight=$('#stage').clientHeight-y-(telefono()&&innerHeight>innerWidth?70:12)+'px'}
  function abre(si,id){el.hidden=!si;for(const p of partes)p.visto=null;pinta();if(si&&id)$('#'+id)?.scrollIntoView({block:'nearest'})}
  el.querySelector('.x').onclick=()=>{abre(false);$('#abre-vista')?.focus()};
  return{suma,pinta,coloca,abre,alterna:()=>abre(el.hidden),cierra(){if(el.hidden)return false;abre(false);return true}};
}
