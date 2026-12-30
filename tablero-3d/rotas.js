// Las notas que parecen una tarea y no se leen bien: cuántas son, junto a «Vista», y en ella cuáles y qué les pasa.
// Un arreglo sencillo se enseña antes. No se escribe nada hasta que se confirma, y se puede deshacer.
import {telefono} from './movil.js';

export function crearRotas({esc,estado,tarea,select,vista,post,load}){
  let muestra=false;const EJEMPLO=[{file:'Ejemplo.md',linea:4,que:'Las comillas de «next» no se cierran.'}];
  const l=()=>{const r=estado().rotas||[];return r.length||!muestra?r:EJEMPLO},donde=r=>r.linea?`Línea ${r.linea}. `:'',de=t=>(estado().rotas||[]).find(r=>r.file===t.file);
  async function miraArreglo(file){
    const r=await fetch('/api/rota-arreglo?file='+encodeURIComponent(file)),j=await r.json();
    if(!r.ok)throw new Error(j.error||'No se ha podido mirar');
    return j;
  }
  vista.suma('mi-rotas',{html:()=>l().length?`<h3>Notas que no se leen bien · ${l().length}</h3><p>Corrígelas en su archivo, o mira si hay un arreglo sencillo. El tablero no las cambia solo.</p><ul>${l().map(r=>{const n=esc(r.file),q=`<small>${esc(donde(r)+r.que)}</small>`;return `<li>${tarea(r.file)?`<button class="nom" data-k="rota ${n}" data-ver="${n}">${n}${q}</button>`:`<span class="nom">${n}${q}</span>`}<button type="button" data-arreglo="${n}">Ver un arreglo</button></li>`}).join('')}</ul><div id="rota-previa" hidden></div>`:'',
    async clic(b){
      if(b.dataset.arreglo){
        const caja=document.querySelector('#rota-previa');
        try{
          const j=await miraArreglo(b.dataset.arreglo);
          if(!j.arreglo){caja.hidden=false;caja.textContent='Esta nota no tiene un arreglo sencillo. Cámbiala en el archivo.';return}
          caja.hidden=false;
          caja.innerHTML=`<p>${esc(j.arreglo.cambio)}</p><pre>${esc(j.arreglo.despues)}</pre><button type="button" class="main" data-confirma="${esc(j.file)}">Aplicar este arreglo</button>`;
        }catch(e){caja.hidden=false;caja.textContent=e.message}
        return;
      }
      if(b.dataset.confirma){
        if(!confirm('¿Aplicar este arreglo? Antes se guarda la nota como estaba.'))return;
        try{await post('/api/rota-arreglo',{file:b.dataset.confirma});await load?.();vista.abre(true,'mi-rotas')}catch(e){document.querySelector('#rota-previa').textContent=e.message}
        return;
      }
      if(telefono())vista.cierra();select(b.dataset.ver);
    }});
  return{de,ensena(si){const c=si!==muestra;muestra=si;return c},abre:()=>vista.abre(true,'mi-rotas'),
    boton:()=>l().length?`<button id="norotas" title="Ver cuáles y qué les pasa">⚠ ${l().length}<span> ${l().length===1?'nota no se lee':'notas no se leen'} bien</span></button>`:'',
    html(t){const r=de(t);return r?`<p class="rota" role="note"><b>Su nota no se lee bien.</b> ${esc(donde(r)+r.que)} Hasta que lo corrijas, aquí no se guarda nada en ella. <button type="button" id="rota-deshace" data-file="${esc(t.file)}">Deshacer el último arreglo</button></p>`:''}};
}
