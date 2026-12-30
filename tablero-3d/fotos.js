// Fotos en una tarea: pegarlas, soltarlas o elegirlas. Se achican aquí, las guarda el servidor en «adjuntos/» y la nota lleva su enlace.
import {solo} from './solo.js';
const $=s=>document.querySelector(s),LADO=2200,PESO=3<<20,TOPE=12<<20,cuantas=n=>n===1?'la foto':`las ${n} fotos`;
const esFoto=f=>/^image\//.test(f.type)||/\.(heic|heif|png|jpe?g|gif|webp|avif)$/i.test(f.name||'');
const fotoMovil=f=>esFoto(f)&&(!f.size||f.size<=12<<20);
const esHeic=f=>/hei[cf]/i.test(f.type+(f.name||''));
export const enlaceFoto=r=>`![Foto](${r})`;

// Una captura PNG o un GIF que caben van tal cual. Lo demás se vuelve a dibujar: pesa menos y pierde el sitio donde se hizo
async function achica(f){
  if(f.type==='image/gif'&&f.size<=TOPE)return f;
  const u=URL.createObjectURL(f),i=new Image();
  try{i.src=u;await i.decode();const k=Math.min(1,LADO/Math.max(i.naturalWidth,i.naturalHeight));if(f.type==='image/png'&&k===1&&f.size<=PESO)return f;
    const c=document.createElement('canvas'),g=c.getContext('2d');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(i,0,0,c.width,c.height);
    const b=await new Promise(si=>c.toBlob(si,'image/jpeg',.86));c.width=0;if(!b)throw 0;return b}
  catch{throw Error(esHeic(f)?'este navegador no sabe leer una foto HEIC. Guárdala como JPG o hazle una captura':'el navegador no sabe leer esa imagen')}
  finally{URL.revokeObjectURL(u)}
}

// alFinal(file,texto): lo añade al final de la nota. editor(): el texto que se está escribiendo, si lo hay. ve(ruta): la abre en el visor. tareas(): dónde buscar una foto
export function crearFotos({esc,say,no,corta,tareas,sel,alFinal,editor,ve}){
  let va=0;
  async function miniatura(b){const u=URL.createObjectURL(b),i=new Image();try{i.src=u;await i.decode();const k=Math.min(1,320/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas'),g=c.getContext('2d');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);return await new Promise(si=>c.toBlob(si,'image/jpeg',.72))}catch{return null}finally{URL.revokeObjectURL(u)}}
  async function sube(f){const b=await achica(f);let r,j;try{r=await fetch('/api/foto',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:b});j=await r.json()}catch{corta();throw Error('no hay conexión con el tablero')}if(!r.ok)throw Error(j.error);const m=await miniatura(b);if(m)try{await fetch('/api/foto-mini?ruta='+encodeURIComponent(j.ruta),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:m})}catch{}return j.ruta}
  // ed: el editor donde se pegó. Si al acabar ya se ha cerrado, van al final de la nota
  async function pon(files,file,ed=null){
    const l=[...files].filter(fotoMovil),otros=files.length-l.length;if(solo.si)return say('Solo lectura: aquí no se cambia nada.',[],4000);
    const di=(t,acts=[],ms)=>ed?.vive()?ed.dice(t,acts):say(t,acts,ms);
    if(!l.length)return di('Aquí solo se pueden añadir fotos.',[],5000);
    const previa=l[0]&&typeof URL!=='undefined'&&URL.createObjectURL?URL.createObjectURL(l[0]):'';
    if(previa){document.querySelector('#pfoto-previa')?.remove();document.querySelector('#pmano')?.insertAdjacentHTML('afterend',`<div id="pfoto-previa" class="foto-previa"><img src="${previa}" alt="Foto"><span>Subiendo la foto…</span></div>`)}
    va++;di(`Subiendo ${cuantas(l.length)}…`,[],6e4);const bien=[],mal=[];let por='';
    for(const f of l)try{bien.push(await sube(f))}catch(e){mal.push(f);por=e.message}
    try{if(bien.length){if(ed?.vive())ed.mete(bien.map(enlaceFoto).join('\n\n'),l.filter(f=>!mal.includes(f)));else await alFinal(file,bien.map(enlaceFoto).join('\n\n'))}}
    catch(e){va--;const x=bien.map(enlaceFoto).join('\n');return di(`${bien.length>1?'Las fotos están guardadas':'La foto está guardada'}, pero la nota no se pudo cambiar: ${e.message}.`,[['Reintentar',()=>alFinal(file,x).then(()=>di('Foto añadida a la nota.',[],4000)).catch(e=>di(`Sigue sin poder ser: ${e.message}. Pega esto en la nota: ${x}`,[],6e4)),1]],6e5)}
    va--;
    if(mal.length){no();return di(`No se ha subido ${cuantas(mal.length)}: ${por}.`+(bien.length?` ${bien.length===1?'La otra sí está':`Las otras ${bien.length} sí están`} en la nota.`:''),[['Reintentar',()=>pon(mal,file,ed?.vive()?ed:null),1],['Dejarlo',()=>di('')]],6e5)}
    if(ed?.vive())return ed.dice(bien.length>1?'Fotos puestas en el texto. Falta guardar.':'Foto puesta en el texto. Falta guardar.');
    const prev=document.querySelector('#pfoto-previa span');if(prev)prev.textContent=bien.length>1?'Fotos listas':'Foto lista';
    say((bien.length>1?`${bien.length} fotos añadidas a la nota.`:'Foto añadida a la nota.')+(otros?' Lo que no era una foto se ha quedado fuera.':''),[[bien.length>1?'Verlas':'Verla',()=>ve(bien[0]),1]],8000)}
  // El navegador pregunta en un móvil: cámara o fototeca. accept=image/* deja elegir captura o foto en iOS y Android
  function elige(file,ed=null){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.hidden=true;i.setAttribute('aria-label','Elegir foto o captura');document.body.append(i);i.onchange=()=>{i.remove();if(i.files.length)pon(i.files,file,ed)};i.oncancel=()=>i.remove();i.click()}
  const destino=()=>{const ed=editor();if(ed)return[ed.file,ed];return sel()&&!document.querySelector('dialog[open]')?[sel(),null]:null};
  document.addEventListener('paste',e=>{const l=[...e.clipboardData?.files||[]].filter(esFoto);if(!l.length)return;
    if(e.target.closest?.('input,textarea')&&e.clipboardData.getData('text/plain').trim())return; // una celda o un párrafo copiados traen también su dibujo: vale el texto
    const d=destino();if(d){e.preventDefault();pon(l,...d)}else if(!document.querySelector('dialog[open]'))say('Abre una tarea y pega ahí la foto.',[],5000)});
  // Un archivo soltado fuera de sitio no se lleva la página por delante
  const trae=e=>[...e.dataTransfer?.types||[]].includes('Files'),sobre=e=>e.target.closest?.('#panel,#big'),marca=x=>document.querySelectorAll('.suelta').forEach(y=>y!==x&&y.classList.remove('suelta'));
  addEventListener('dragover',e=>{if(!trae(e))return;e.preventDefault();const x=!solo.si&&sobre(e);marca(x);if(x)x.classList.add('suelta');e.dataTransfer.dropEffect=x?'copy':'none'});
  addEventListener('dragleave',e=>{if(!e.relatedTarget)marca()});
  addEventListener('drop',e=>{if(!trae(e))return;e.preventDefault();marca();const d=sobre(e)&&destino();if(d)pon(e.dataTransfer.files,...d)});
  // La foto de un enlace de la nota, si alguna tarea la cita y se puede leer. Pulsarla la abre en el visor
  function html(ruta,alt){let t,x;for(t of tareas())if(x=t.archivos.find(x=>x.cita===ruta&&x.estado==='ok'&&x.tipo==='imagen'))break;
    return x?`<button class="foto" data-foto="${esc(ruta)}" aria-label="Ver ${esc(alt||'la foto')}"><img src="${esc(mini(t,x))}" alt="${esc(alt||'Foto')}" loading="lazy"></button>`:`<span class="nofoto">${esc(alt||'Foto')} (no está)</span>`}
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-foto]');if(b)ve(b.dataset.foto)});
  return{elige,html,get va(){return va>0}};
}
export const mini=(t,x)=>`/api/archivo/crudo?file=${encodeURIComponent(t.file)}&id=${encodeURIComponent(x.id)}&m=${x.m}&mini=1`;
