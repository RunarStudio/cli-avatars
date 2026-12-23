// Ventana de ajustes: actualizaciones, conexión de cada IA y repaso de novedades.
import {botonActualizar} from './boton-actualizar.js';
const $=s=>document.querySelector(s),COLOR={Claude:'var(--claude)',Cursor:'var(--cursor)',Grok:'var(--grok)'};
document.head.insertAdjacentHTML('beforeend',`<style>
#ajustes{width:min(560px,calc(100% - 24px));max-height:min(760px,calc(100% - 24px));padding:20px 22px;overflow-y:auto}
#ajustes .x{float:right;background:none;font-size:18px;margin:-7px -8px 0 0}#ajustes h3{font:600 16px/1.2 var(--disp);margin:0 0 10px}
#ajustes section{padding:16px 0;border-top:1px solid var(--line)}#ajustes section:last-of-type{padding-bottom:0}
#updt{margin:10px 0 0;color:var(--mute);font-size:14px}
.cx{list-style:none;margin:0;padding:0}.cx li{display:grid;grid-template-columns:12px 1fr;gap:0 11px;padding:9px 0}.cx i{width:12px;height:12px;border-radius:50%;margin-top:5px;background:var(--c)}
.cx .no i{background:none;box-shadow:inset 0 0 0 2px var(--full)}.cx p{margin:1px 0 0;font-size:14px;color:var(--mute)}.cx .no p:first-of-type{color:var(--ink)}
.cx textarea{margin:9px 0 7px;font:13px/1.5 Consolas,monospace;resize:vertical;color:var(--mute)}
</style>`);

export function crearAjustes({say,post,aMedias,esc,conexiones,parar,repasar}){
  const d=$('#ajustes');let visto='';
  d.innerHTML=`<button class="x" aria-label="Cerrar">✕</button><h2 id="ajustes-t">Ajustes</h2>
<section id="actualizaciones"><h3>Actualizaciones</h3><div class="row"><button id="buscar" class="main">Buscar actualizaciones</button><button id="upd" disabled>Actualizar</button></div><p id="updt" role="status">Aún no has buscado desde que abriste el tablero.</p></section>
<section id="conexiones"><h3>Conexión con tus IAs</h3><ul class="cx"></ul></section>
<section><button id="repasar">Ver las novedades otra vez</button></section>`;
  const avisa=botonActualizar({say,post,aMedias,parar}),cerrar=()=>d.close(),abrir=()=>{pinta();if(!d.open)d.showModal()};
  // Solo repinta si algo cambió, para no perder una selección a medias
  function pinta(){const c=conexiones()||{},h=Object.entries(c).map(([ia,x])=>`<li class="${x.conectada?'':'no'}" style="--c:${COLOR[ia]}"><i></i><div><b>${esc(ia)}</b><p>${esc(x.linea)}</p>${x.nota?`<p>${esc(x.nota)}</p>`:''}${x.prompt?`<p>Pega este texto en ${esc(ia)} para que firme aquí su trabajo:</p><textarea readonly rows="4" aria-label="Texto para ${esc(ia)}">${esc(x.prompt)}</textarea><button data-copia>Copiar texto</button>`:''}</div></li>`).join('');
    if(h!==visto){visto=h;d.querySelector('.cx').innerHTML=h}}
  $('#abrir-ajustes').onclick=abrir;d.querySelector('.x').onclick=cerrar;$('#repasar').onclick=()=>{cerrar();repasar()};
  d.onclick=async e=>{if(e.target===d)return cerrar();const b=e.target.closest('[data-copia]');if(!b)return;const t=b.previousElementSibling;
    try{await navigator.clipboard.writeText(t.value);b.textContent='Copiado'}catch{t.select();b.textContent='Selecciónalo y pulsa Ctrl+C'}setTimeout(()=>b.textContent='Copiar texto',3000)};
  return{abrir,cerrar,pinta,avisa,tiene:s=>s[0]==='#'&&!!d.querySelector(s)};
}
