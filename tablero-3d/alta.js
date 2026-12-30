// «Nueva tarea» en el móvil: el título y el siguiente paso a la vista, y lo demás plegado en «Más opciones». En el PC no cambia nada.
import {MOVIL} from './movil.js';
export function crearAlta(){
  if(!MOVIL)return;
  const $=s=>document.querySelector(s),d=$('#dlg'),mas=document.createElement('details'),titulo=$('#ntitle'),paso=$('#nnext');
  mas.id='nmas';mas.innerHTML='<summary>Más opciones<small>IA, permanente y plantillas</small></summary>';
  $('#nchat').before(mas);mas.append(...['#plantillas','#nia','#nbot','#npermanente','#nprog'].map(s=>$(s).closest('label')||$(s)));
  titulo.enterKeyHint='next';paso.enterKeyHint='done';paso.rows=3;
  titulo.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();paso.focus()}});
  d.addEventListener('close',()=>mas.open=false);
  mas.addEventListener('invalid',()=>mas.open=true,true); // un campo plegado no puede decir qué le falta
}
