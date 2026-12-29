// Las plantillas de «Nueva tarea»: cómo empieza el título y un siguiente paso que una IA entienda leyendo solo eso.
const $=s=>document.querySelector(s);
const PLANTILLAS=[
  {titulo:'Revisar PR ',paso:'Lee la descripción de la PR y todos sus cambios, pasa sus pruebas y mira si rompe algo fuera de lo que toca. No la cambies ni la fusiones: apunta en esta nota cada fallo, del más grave al más leve, con su archivo y su línea, y di si la aprobarías.'},
  {titulo:'Arreglar bug ',paso:'Reproduce el fallo y apunta en esta nota los pasos, qué debería pasar y qué pasa. Busca la causa antes de cambiar nada, arréglala con el cambio más pequeño que sirva y añade una prueba que falle sin él. Al acabar, apunta cuál era la causa y cómo lo has comprobado.'}];

export function crearPlantillas(){
  const t=$('#ntitle'),p=$('#nnext');
  t.parentElement.insertAdjacentHTML('beforebegin',`<div class="row" id="plantillas" role="group" aria-label="Empezar con una plantilla">${PLANTILLAS.map((x,i)=>`<button type="button" data-i="${i}">${x.titulo.trim()}</button>`).join('')}</div>`);
  // Solo rellena lo vacío o lo que puso otra plantilla: lo escrito a mano no se toca
  const libre=(e,k)=>PLANTILLAS.some(x=>x[k].trim()===e.value.trim())||!e.value.trim();
  $('#plantillas').onclick=e=>{const x=PLANTILLAS[e.target.dataset.i];if(!x)return;if(libre(t,'titulo'))t.value=x.titulo;if(libre(p,'paso'))p.value=x.paso;t.focus();t.setSelectionRange(t.value.length,t.value.length)};
  p.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();p.form.requestSubmit($('#dlg .main'))}};
}
