// Ventana de ajustes: actualizaciones, conexión de cada IA, animaciones y repaso de novedades.
import {botonActualizar} from './boton-actualizar.js';
const $=s=>document.querySelector(s),COLOR={Claude:'var(--claude)',Cursor:'var(--cursor)',Grok:'var(--grok)'};
document.head.insertAdjacentHTML('beforeend',`<style>
#ajustes{width:min(560px,calc(100% - 24px));max-height:min(760px,calc(100% - 24px));padding:20px 22px;overflow-y:auto}
#ajustes .x{float:right;background:none;font-size:18px;margin:-7px -8px 0 0}#ajustes h3{font:600 16px/1.2 var(--disp);margin:0 0 10px}
#ajustes section{padding:16px 0;border-top:1px solid var(--line)}#ajustes section:last-of-type{padding-bottom:0}
#updt{margin:10px 0 0;color:var(--mute);font-size:14px}
.cx{list-style:none;margin:0;padding:0}.cx li{display:grid;grid-template-columns:12px 1fr;gap:0 11px;padding:9px 0}.cx i{width:12px;height:12px;border-radius:50%;margin-top:5px;background:var(--c)}
.cx .no i{background:none;box-shadow:inset 0 0 0 2px var(--full)}.cx p{margin:1px 0 0;font-size:14px;color:var(--mute)}.cx .no p:first-of-type{color:var(--ink)}
.cx li{border-radius:3px;transition:box-shadow .5s}.cx .mira{box-shadow:0 0 0 4px var(--slab),0 0 0 6px var(--rose)}
.cx textarea{margin:9px 0 7px;font:13px/1.5 Consolas,monospace;resize:vertical;color:var(--mute)}
#animaciones label{display:flex;gap:11px;align-items:center;margin:0;color:var(--ink);font-size:15px;cursor:pointer}#animaciones p{margin:7px 0 0;color:var(--mute);font-size:14px}
#animaciones input{appearance:none;flex:none;width:42px;height:24px;min-height:0;margin:0;padding:0;border-radius:12px;background:var(--line);position:relative;cursor:pointer}#animaciones input::before{content:'';position:absolute;left:3px;top:2px;width:18px;height:18px;border-radius:50%;background:var(--ink)}
#animaciones input:checked{background:var(--ok);border-color:var(--ok)}#animaciones input:checked::before{left:19px}
</style>`);

export function crearAjustes({say,post,aMedias,esc,conexiones,animaciones,parar,repasar}){
  const d=$('#ajustes');let visto='';
  d.innerHTML=`<button class="x" aria-label="Cerrar">✕</button><h2 id="ajustes-t">Ajustes</h2>
<section id="actualizaciones"><h3>Actualizaciones</h3><div class="row"><button id="buscar" class="main">Buscar actualizaciones</button><button id="upd" disabled>Actualizar</button></div><p id="updt" role="status">Aún no has buscado desde que abriste el tablero.</p></section>
<section id="conexiones"><h3>Conexión con tus IAs</h3><ul class="cx"></ul></section>
<section id="animaciones"><h3>Animaciones</h3><label><input type="checkbox" role="switch">Que los duendes y las cajas se muevan</label><p role="status"></p></section>
<section><button id="repasar">Ver las novedades otra vez</button></section>`;
  const avisa=botonActualizar({say,post,aMedias,parar}),cerrar=()=>d.close(),abrir=ia=>{pinta();if(!d.open)d.showModal();if(!ia)return;const l=d.querySelector(`[data-ia=${ia}]`);l.scrollIntoView({block:'center'});l.classList.add('mira');setTimeout(()=>l.classList.remove('mira'),2600)};
  // Solo repinta si algo cambió, para no perder una selección a medias
  function mueve(){const a=animaciones,on=a.si;d.querySelector('[role=switch]').checked=on;
    d.querySelector('#animaciones p').textContent=!a.sistema?'Tu sistema tiene apagadas las animaciones.'+(on?' Aquí manda lo que has elegido.':a.elegida?'':' Por eso el tablero está quieto; aquí puedes encenderlas.'):a.elegida?'Elegido por ti, solo para este tablero.':'Ahora siguen lo que diga tu sistema.'}
  function pinta(){mueve();const c=conexiones()||{},h=Object.entries(c).map(([ia,x])=>`<li data-ia="${esc(ia)}" class="${x.conectada?'':'no'}" style="--c:${COLOR[ia]}"><i></i><div><b>${esc(ia)}</b><p>${esc(x.linea)}</p>${x.nota?`<p>${esc(x.nota)}</p>`:''}${x.prompt?`<p>Pega este texto en ${esc(ia)} para que firme aquí su trabajo:</p><textarea readonly rows="4" aria-label="Texto para ${esc(ia)}">${esc(x.prompt)}</textarea><button data-copia>Copiar texto</button>`:''}</div></li>`).join('');
    if(h!==visto){visto=h;d.querySelector('.cx').innerHTML=h}}
  d.querySelector('[role=switch]').onchange=e=>{animaciones.pon(e.target.checked);mueve()};
  $('#abrir-ajustes').onclick=()=>abrir();d.querySelector('.x').onclick=cerrar;$('#repasar').onclick=()=>{cerrar();repasar()};
  d.onclick=async e=>{if(e.target===d)return cerrar();const b=e.target.closest('[data-copia]');if(!b)return;const t=b.previousElementSibling;
    try{await navigator.clipboard.writeText(t.value);b.textContent='Copiado'}catch{t.select();b.textContent='Selecciónalo y pulsa Ctrl+C'}setTimeout(()=>b.textContent='Copiar texto',3000)};
  return{abrir,cerrar,pinta,avisa,tiene:s=>s[0]==='#'&&!!d.querySelector(s)};
}
