// La nota privada de la tarea abierta. Se pide solo al abrirla, nunca se junta con los datos de la tarea ni se guarda en el navegador: así no llega a la búsqueda, a «Copiar índice» ni a un encargo.
const $=s=>document.querySelector(s);
export function crearNotaPrivada({esc,solo,post,say,abierta}){
  let f='',base=null,ver=false;const medio={}; // base: lo guardado de la tarea abierta, null si aún no ha llegado; medio: lo escrito sin guardar en cada una
  async function pide(){const de=f;try{const r=await fetch('/api/privada?file='+encodeURIComponent(de)),j=await r.json();if(!r.ok)throw 0;if(de===f){base=j.texto;pinta()}}catch{if(de===f){const p=$('#ppriv .m');if(p)p.textContent='No se ha podido leer. Vuelve a abrir la tarea.'}}}
  const cambia=()=>f in medio&&medio[f]!==base;
  const dentro=()=>base===null?'<p class="m">Leyendo…</p>':`<textarea id="pprivt" rows="4" maxlength="20000" aria-label="Nota privada"${solo.si?' readonly':''} placeholder="${solo.si?'Vacía':'Solo para ti'}">${esc(medio[f]??base)}</textarea><p class="m">No va en la nota ni en lo que leen o reciben las IAs. No es una caja fuerte: no pongas contraseñas.</p>${solo.si?'':`<button id="pprivg" class="main"${cambia()?'':' hidden'}>Guardar</button>`}`;
  const marca=()=>base||medio[f]?.trim()?'escrita':'';
  const html=t=>{if(t.file!==f){f=t.file;base=null;ver=!!medio[f];pide()}return`<details id="ppriv"${ver?' open':''}><summary>Nota privada <small>${marca()}</small></summary><div>${dentro()}</div></details>`};
  function pinta(){const e=$('#ppriv');if(!e)return;e.querySelector('small').textContent=marca();if(e.contains(document.activeElement)&&document.activeElement.matches('textarea'))return;e.lastElementChild.innerHTML=dentro();enlaza()}
  function enlaza(){const e=$('#ppriv'),a=$('#pprivt'),g=$('#pprivg');e.ontoggle=()=>{if(e.isConnected)ver=e.open};if(a)a.oninput=()=>{if(a.value===base)delete medio[f];else medio[f]=a.value;if(g)g.hidden=!cambia()};if(g)g.onclick=guarda}
  async function guarda(){const de=f,texto=medio[de],g=$('#pprivg');if(texto===undefined)return;g.disabled=true;
    try{const r=await post('/api/privada',{file:de,old:base,texto});if(medio[de]===texto)delete medio[de];if(de===f){base=r.texto;document.activeElement?.blur();pinta()}say('Nota privada guardada.',[],3000)}
    catch(e){if($('#pprivg'))$('#pprivg').disabled=false;if(e.status!==409)return say('No se guardó: '+e.message+'.',[],8000);
      say('La nota privada ha cambiado en otro sitio. Lo tuyo sigue sin guardar.',[['Quedarme con lo mío',async()=>{if(de===f){await pide();guarda()}},1],['Traer la otra',()=>{delete medio[de];if(de===f)pide()}]],30000)}}
  return{html,enlaza,cierra(){if(!abierta()){f='';base=null}},aMedias:()=>Object.values(medio).some(v=>v!==undefined),muda(c,pasa){pasa(medio);f=f&&c(f)}};
}
