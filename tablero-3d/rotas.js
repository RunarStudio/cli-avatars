// Las notas que parecen una tarea y no se leen bien: cuántas son, junto a «Vista», y en ella cuáles y qué les pasa. Aquí no se arregla ninguna.
import {telefono} from './movil.js';

export function crearRotas({esc,estado,tarea,select,vista}){
  let muestra=false;const EJEMPLO=[{file:'Ejemplo.md',linea:4,que:'Las comillas de «next» no se cierran.'}];
  const l=()=>{const r=estado().rotas||[];return r.length||!muestra?r:EJEMPLO},donde=r=>r.linea?`Línea ${r.linea}. `:'',de=t=>(estado().rotas||[]).find(r=>r.file===t.file);
  vista.suma('mi-rotas',{html:()=>l().length?`<h3>Notas que no se leen bien · ${l().length}</h3><p>Corrígelas en su archivo, y su aviso se va solo. El tablero no las cambia: hasta entonces no guarda nada en ellas.</p><ul>${l().map(r=>{const n=esc(r.file),q=`<small>${esc(donde(r)+r.que)}</small>`;return tarea(r.file)?`<li><button class="nom" data-k="rota ${n}" data-ver="${n}">${n}${q}</button></li>`:`<li><span class="nom">${n}${q}</span></li>`}).join('')}</ul>`:'',
    clic(b){if(telefono())vista.cierra();select(b.dataset.ver)}});
  return{de,ensena(si){const c=si!==muestra;muestra=si;return c},abre:()=>vista.abre(true,'mi-rotas'),
    boton:()=>l().length?`<button id="norotas" title="Ver cuáles y qué les pasa">⚠ ${l().length}<span> ${l().length===1?'nota no se lee':'notas no se leen'} bien</span></button>`:'',
    html(t){const r=de(t);return r?`<p class="rota" role="note"><b>Su nota no se lee bien.</b> ${esc(donde(r)+r.que)} Hasta que lo corrijas en el archivo, aquí no se guarda nada en ella.</p>`:''}};
}
