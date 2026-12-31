// «Me toca» en papel o en PDF: la columna sola, en blanco y negro, con la ventana de imprimir del propio navegador. La prueba, imprime.test.js.
const $=s=>document.querySelector(s),IOS=/iPhone|iPad/.test(globalThis.navigator?.userAgent||'');
document.head?.insertAdjacentHTML('beforeend',`<style>#hoja{display:none}@media print{html.imprime,html.imprime body{height:auto!important;overflow:visible!important;background:#fff!important;position:static!important}html.imprime body>:not(#hoja){display:none!important}
html.imprime #hoja{display:block!important;color:#000;font:11pt/1.4 system-ui,sans-serif}#hoja h1{all:unset;display:block;font-size:18pt;font-weight:700}#hoja>p{margin:0 0 12pt;color:#444}#hoja article{break-inside:avoid;padding:8pt 0;border-top:1px solid #999}#hoja h2{margin:0;font-size:12.5pt}#hoja article p{margin:3pt 0 0}#hoja .datos{color:#444;font-size:10pt}@page{margin:16mm}}</style>`);
// l: [{ titulo, prioridad, paso, fecha, preguntas }], en el orden de la columna
export const hoja=(l,{esc,dia})=>`<h1>Me toca</h1><p>${esc(dia)} · ${l.length} ${l.length===1?'tarea':'tareas'}</p>${l.map(t=>`<article><h2>${esc(t.titulo)}</h2>${(d=>d&&`<p class="datos">${esc(d)}</p>`)([t.prioridad&&'Prioridad '+t.prioridad.toLowerCase(),t.fecha&&'Fecha límite: '+t.fecha].filter(Boolean).join(' · '))}${t.paso?`<p><b>Siguiente paso:</b> ${esc(t.paso)}</p>`:''}${t.preguntas.map(q=>`<p><b>Pregunta abierta:</b> ${esc(q)}</p>`).join('')}</article>`).join('')}`;
export function crearImprime({esc,tareas,vista,say}){const d=document.documentElement;let mia=false,titulo='';
  document.body.insertAdjacentHTML('beforeend','<section id="hoja" aria-hidden="true"></section>');
  // En un iPhone «afterprint» llega antes de que se haga la hoja: se quita al imprimir otra cosa, no al acabar
  addEventListener('beforeprint',()=>{if(!mia)d.classList.remove('imprime')});addEventListener('afterprint',()=>{if(titulo)document.title=titulo;titulo=''});
  function haz(){const l=tareas(),hoy=new Date();if(!l.length)return say('Ahora no te toca ninguna tarea: no hay nada que imprimir.',[],5000);
    $('#hoja').innerHTML=hoja(l,{esc,dia:hoy.toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long',year:'numeric'})});d.classList.add('imprime');mia=true;titulo||=document.title;document.title='Me toca '+[hoy.getFullYear(),hoy.getMonth()+1,hoy.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
    print();setTimeout(()=>mia=false,3000)}
  $('#foto-que').insertAdjacentHTML('beforeend','<button data-pdf>Me toca, en PDF</button>');$('#foto-que [data-pdf]').onclick=e=>{e.stopPropagation();$('#foto-que').hidePopover();haz()};
  vista.suma('mi-pdf',{html:()=>`<h3>«Me toca» en PDF</h3><p>${IOS?'Se abre la hoja de imprimir: toca Compartir y «Guardar en Archivos».':'Se abre la ventana de imprimir: elige «Guardar como PDF».'} Va la columna entera, sin el tablero.</p><div class="row"><button data-k="pdf">Guardar en PDF</button></div>`,clic:haz})}
