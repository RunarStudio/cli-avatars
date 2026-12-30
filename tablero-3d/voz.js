// Notas de voz de una tarea, desde el móvil: grabar, oírla antes de guardarla y oírla luego en la nota. Las guarda el servidor en «adjuntos/» (adjuntos.js) y la nota lleva su enlace.
import {MOVIL} from './movil.js';
import {icono} from './franja.js';
import {solo} from './solo.js';
const $=s=>document.querySelector(s),TIPOS=['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/mp4']; // el MP4 suena en todos los navegadores: si se puede, ese
export const TOPE=120,PESO=5<<20;
export const reloj=s=>{s=Math.max(0,Math.floor(s));return`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
export const enlaceVoz=(r,s)=>`[Nota de voz ${reloj(Math.max(1,s))}](${r})`;
// Por qué no se puede grabar, dicho para quien lo lee
export function porque(e,{seguro=true,hay=true}={}){
  if(!seguro)return'El micrófono solo funciona con https. Abre el tablero por su dirección de Tailscale.';
  if(!hay)return'Este navegador no sabe grabar sonido.';
  return({NotAllowedError:'No hay permiso para usar el micrófono. Dáselo a esta página en los ajustes del navegador y prueba otra vez.',NotFoundError:'No encuentro ningún micrófono en este aparato.',NotReadableError:'Otra aplicación está usando el micrófono. Ciérrala y prueba otra vez.'})[e?.name]||'No se ha podido abrir el micrófono.'}

// La grabación, traída entera: Safari pide trozos al servidor, y de memoria no los necesita
const traidas=new Map();
export function crudo(t,x){const k=x.cita+'|'+x.m;if(!traidas.has(k)){const p=fetch(`/api/archivo/crudo?file=${encodeURIComponent(t.file)}&id=${encodeURIComponent(x.id)}`).then(async r=>{if(!r.ok)throw Error((await r.json()).error);return URL.createObjectURL(await r.blob())});traidas.set(k,p);p.catch(()=>traidas.delete(k))}return traidas.get(k)}

// alFinal(file,texto): lo añade al final de la nota. tareas(): dónde buscar una grabación
export function crearVoz({esc,say,no,corta,tareas,alFinal}){
  document.body.insertAdjacentHTML('beforeend','<dialog id="voz" aria-labelledby="voz-t"><h2 id="voz-t">Nota de voz</h2><p id="voz-dice" role="status"></p><p id="voz-reloj" role="timer"></p><audio controls hidden></audio><div class="row"></div></dialog>');
  const d=$('#voz'),oye=d.querySelector('audio');let file='',flujo,graba,trozos=[],desde=0,dura=0,tic=0,toma=null,ruta='',sube=false,luz;
  const suelta=()=>{clearInterval(tic);flujo?.getTracks().forEach(t=>t.stop());flujo=null;luz?.release().catch(()=>{});luz=null};
  function pinta(dice,botones){$('#voz-dice').textContent=dice;const f=d.querySelector('.row');f.replaceChildren(...botones.map(([t,fn,c=''])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className=c;b.onclick=fn;return b}));oye.hidden=!toma}
  const queda=()=>{const s=TOPE-(performance.now()-desde)/1e3;$('#voz-reloj').textContent=`${reloj(Math.ceil(s))}`;$('#voz-reloj').classList.toggle('poco',s<=10);if(s<=0)para()};
  function para(){if(graba?.state==='recording'){dura=Math.min(TOPE,(performance.now()-desde)/1e3);graba.stop()}suelta()}
  function olvida(){suelta();if(graba){graba.onstop=null;if(graba.state!=='inactive')graba.stop();graba=null}if(toma){oye.pause();oye.removeAttribute('src');URL.revokeObjectURL(toma.u);toma=null}trozos=[];ruta=''}
  function lista(){d.classList.remove('graba');const b=new Blob(trozos,{type:graba.mimeType});graba=null;if(!b.size){olvida();return pinta('No se ha grabado nada.',[['Grabar otra vez',empieza,'main'],['Cerrar',cierra]])}
    toma={b,u:URL.createObjectURL(b)};oye.src=toma.u;$('#voz-reloj').textContent=reloj(Math.max(1,dura));revisa('Óyela antes de guardarla. Una IA no puede oírla: si tiene que saberlo, escríbeselo.')}
  const revisa=dice=>pinta(dice,[['Guardar',guarda,'main'],['Grabar otra vez',empieza],['Descartar',cierra]]);
  async function empieza(){olvida();$('#voz-reloj').textContent='';d.classList.remove('graba');pinta('Esperando al micrófono…',[['Cancelar',cierra]]);const mio=flujo={getTracks:()=>[]};let f;
    try{f=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){if(flujo===mio&&d.open){flujo=null;no();pinta(porque(e),[['Probar otra vez',empieza,'main'],['Cerrar',cierra]])}return}
    if(flujo!==mio||!d.open)return f.getTracks().forEach(t=>t.stop()); // se cerró mientras se pedía el permiso
    flujo=f;navigator.wakeLock?.request('screen').then(l=>{if(flujo===f)luz=l;else l.release()}).catch(()=>{}); // que la pantalla no se apague a mitad
    const tipo=TIPOS.find(t=>MediaRecorder.isTypeSupported(t));let n=0;graba=new MediaRecorder(f,{audioBitsPerSecond:64e3,...(tipo&&{mimeType:tipo})});
    graba.ondataavailable=e=>{trozos.push(e.data);n+=e.data.size;if(n>PESO-2e5)para()};graba.onstop=lista;f.getTracks()[0].onended=para;graba.start(1000);desde=performance.now();d.classList.add('graba');queda();tic=setInterval(queda,200);
    pinta('Grabando. Te queda:',[['Parar',para,'main'],['Cancelar',cierra]])}
  async function guarda(){if(sube)return;sube=true;oye.pause();pinta('Guardando…',[]);
    try{if(!ruta){let r,j;try{r=await fetch('/api/voz',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:toma.b});j=await r.json()}catch{corta();throw Error('no hay conexión con el tablero')}if(!r.ok)throw Error(j.error);ruta=j.ruta}
      await alFinal(file,enlaceVoz(ruta,dura));olvida();d.close();say('Nota de voz añadida a la tarea.',[],5000)}
    catch(e){no();revisa(`No se ha guardado: ${e.message}. Sigue aquí.`)}finally{sube=false}}
  function cierra(){if(sube||toma&&!confirm('¿Descartar la nota de voz?'))return;olvida();d.close()}
  d.oncancel=e=>{e.preventDefault();cierra()};
  // Al irse de la página, el micrófono se suelta; lo grabado hasta ahí sigue al volver
  addEventListener('pagehide',()=>{para();suelta()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&graba)para()});

  /* ---------- oírla en la nota ---------- */
  const a=new Audio();let suena='',carga='';
  const busca=r=>{for(const t of tareas()){const x=t.archivos.find(x=>x.cita===r&&x.estado==='ok'&&x.tipo==='audio');if(x)return[t,x]}};
  const cara=(r,l)=>`<i class="${suena===r&&!a.paused?'pausa':'toca'}"></i><span>${esc(l)}</span>${carga===r?'<small>Cargando…</small>':suena===r?`<small>${reloj(a.currentTime)}</small>`:''}`;
  const repinta=()=>document.querySelectorAll('[data-voz]').forEach(b=>{b.innerHTML=cara(b.dataset.voz,b.dataset.l);b.setAttribute('aria-label',(suena===b.dataset.voz&&!a.paused?'Parar ':'Oír ')+b.dataset.l)});
  for(const e of['play','pause','timeupdate'])a.addEventListener(e,repinta);a.addEventListener('ended',()=>{suena='';repinta()});
  async function toca(r){if(suena===r&&a.src)return a.paused?a.play().catch(()=>{}):a.pause();const y=busca(r);if(!y)return;a.pause();a.load();suena='';carga=r;repinta(); // load() en el toque: Safari deja sonar después
    try{const u=await crudo(...y);if(carga!==r)return;a.src=u;suena=r;carga='';await a.play()}catch(e){if(carga===r){carga='';say('No se ha podido traer la grabación: '+e.message+'.',[],5000)}}repinta()}
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-voz]');if(b)toca(b.dataset.voz)});

  return{boton:MOVIL?`<button id="pvoz">${icono('audio')}Voz</button>`:'',get abierta(){return d.open},
    graba(f){if(solo.si)return;const hay=!!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);if(!isSecureContext||!hay)return say(porque(null,{seguro:isSecureContext,hay}),[],9000);a.pause();file=f;d.showModal();empieza()},
    html(r,l){return busca(r)?`<button class="nvoz" data-voz="${esc(r)}" data-l="${esc(l)}" aria-label="Oír ${esc(l)}">${cara(r,l)}</button>`:`<span class="nofoto">${esc(l)} (no está)</span>`}};
}
