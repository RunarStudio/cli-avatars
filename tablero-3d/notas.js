// Las notas aparte de una tarea: crear una, volver a escribir en ella y su enlace en la nota. Las guarda el servidor en «adjuntos/» (adjuntos.js); el editor es el de la nota, bigNote() en index.html.
import {icono} from './franja.js';
const $=s=>document.querySelector(s),pon=r=>{try{return decodeURI(r)}catch{return r}};
export const esNota=x=>/^adjuntos\/[^/\\]+\.md$/i.test(x.cita||'')&&x.estado==='ok';
// Las fotos de una nota aparte están a su lado: aquí se llaman como en la nota de la tarea
export const conCarpeta=s=>s.replace(/(!\[[^\]\n]*\]\()(?=[^\s)/\\:]+\))/g,'$1adjuntos/'),sinCarpeta=s=>s.replaceAll('](adjuntos/','](');

// edita(t,n): abre el editor. n: { titulo, nombre, base, guarda(old,body), lee(), tras() }. ve(ruta): la abre en el visor
export function crearNotas({esc,post,tarea,tareas,edita,ve,apila}){
  function nueva(t){let ruta;edita(t,{titulo:'Nota nueva',nombre:'Nota del '+new Date().toLocaleDateString('es',{day:'numeric',month:'long'}),base:'',
    async guarda(_,body){const r=await post('/api/notanueva',{file:t.file,nombre:$('#bnombre').value,body});ruta=r.ruta;apila({file:t.file,text:r})},tras:()=>ve(ruta)})}
  // j: lo que ya leyó el visor. Se vuelve a leer solo si el archivo ha cambiado
  function abre(t,x,j){let m=j.m,texto=j.texto;const id=x.id;edita(t,{titulo:x.l,base:texto,guarda:(old,body)=>post('/api/nota',{file:t.file,id,old,body}),tras:()=>ve(x.cita),
    async lee(){const y=tarea(t.file)?.archivos.find(y=>y.id===id);if(y?.estado!=='ok')return null;if(y.m!==m)try{const r=await fetch(`/api/archivo?file=${encodeURIComponent(t.file)}&id=${id}`);if(r.ok){const j=await r.json();m=j.m;texto=j.texto}}catch{}return{body:texto}}})}
  function html(r,l){const c=pon(r);return tareas().some(t=>t.archivos.some(x=>x.cita===c&&x.estado==='ok'))?`<button class="anota" data-nota="${esc(c)}">${icono('md')}${esc(l)}</button>`:`<span class="nofoto">${esc(l)} (no está)</span>`}
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-nota]');if(b)ve(b.dataset.nota)});
  return{nueva,abre,html};
}
