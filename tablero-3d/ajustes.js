// Ventana de ajustes. partes: secciones de otros archivos, { html, lista(), alAbrir() }. Aquí: actualizaciones, conexión de cada IA, entrada desde el móvil, teclas, skins, lado de la columna, avatares, avisos, animaciones y repaso de novedades.
import {botonActualizar} from './boton-actualizar.js';
import {elenco} from './elenco.js';
import {rejilla,retrato} from './vestidor.js';
import {cambia} from './avatares.js';
import {NIVELES} from './movimiento.js';
import {SKINS,SKIN} from './skins.js';
import {LADOS,lado} from './columna.js';
import {MOVIL,APP} from './movil.js';
import {TECLAS} from './teclas.js';
const $=s=>document.querySelector(s),COLOR={Claude:'var(--claude)',Cursor:'var(--cursor)',Grok:'var(--grok)'};
// De qué IA es el color de cada retrato aquí, en el orden de ELENCO
const FILAS='012012012010120120120120100122';
document.head.insertAdjacentHTML('beforeend',`<style>
#ajustes{width:min(560px,calc(100% - 24px));max-height:min(760px,calc(100% - 24px));padding:20px 22px;overflow-y:auto}
#ajustes .x{float:right;background:none;font-size:18px;margin:-7px -8px 0 0}#ajustes h3{font:600 16px/1.2 var(--disp);margin:0 0 10px}
#ajustes section{padding:16px 0;border-top:1px solid var(--line)}#ajustes section:last-of-type{padding-bottom:0}
#updt,.pc,#movil p,#app p,#teclas p{margin:10px 0 0;color:var(--mute);font-size:14px}
#ajustes h4{font:600 14px/1.3 var(--disp);margin:16px 0 -4px}#ajustes code{overflow-wrap:anywhere;user-select:all}
#teclas kbd{padding:1px 7px;border-radius:5px;background:var(--bg);color:var(--ink);font:600 13px/1.5 var(--disp)}#teclas span{white-space:nowrap;margin-right:14px}
.cx{list-style:none;margin:0;padding:0}.cx li{display:grid;grid-template-columns:12px 1fr;gap:0 11px;padding:9px 0}.cx i{width:12px;height:12px;border-radius:50%;margin-top:5px;background:var(--c)}
.cx .no i{background:none;box-shadow:inset 0 0 0 2px var(--full)}.cx p{margin:1px 0 0;font-size:14px;color:var(--mute)}.cx .no p:first-of-type{color:var(--ink)}
.cx li{border-radius:3px;transition:box-shadow .5s}.cx .mira{box-shadow:0 0 0 4px var(--slab),0 0 0 6px var(--rose)}
.cx textarea{margin:9px 0 7px;font:13px/1.5 Consolas,monospace;resize:vertical;color:var(--mute)}
.skins{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.skins label{margin:0;padding:0 0 9px;border-radius:12px;overflow:hidden;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.3;cursor:pointer}.skins i{display:block;aspect-ratio:16/10;margin-bottom:7px;background:url(skins.webp) calc(var(--n)*100%)/${Object.keys(SKINS).length*100}% 100%}
.skins input{appearance:none;float:right;width:22px;height:22px;min-height:0;margin:5px 11px 0 0;padding:0;border:2px solid var(--mute);border-radius:50%;background:none;cursor:pointer;outline:none}.skins input:checked{border:7px solid var(--rose)}.skins label:has(:checked){box-shadow:0 0 0 2px var(--rose)}.skins label:has(:focus-visible){outline:2px solid var(--ink);outline-offset:3px}.skins :is(b,small){display:block;padding-left:12px}.skins small{color:var(--mute);font-size:13px}
#avatares p{margin:0 0 12px;color:var(--mute);font-size:14px}
.elenco label:has(input:not(:checked)) i{opacity:.35;filter:grayscale(1)}
.elenco input{appearance:none;position:absolute;right:7px;top:7px;z-index:1;width:22px;height:22px;min-height:0;margin:0;padding:0;border:2px solid var(--mute);border-radius:50%;background:var(--bg);cursor:pointer;outline:none}.elenco input:checked{border-color:var(--ok);background:var(--ok)}.elenco input:checked::before{content:'';position:absolute;left:6px;top:2px;width:4px;height:9px;border:solid var(--bg);border-width:0 2.5px 2.5px 0;rotate:42deg}
:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) label{display:flex;gap:11px;align-items:center;margin:0;color:var(--ink);font-size:15px;cursor:pointer}:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) p{margin:7px 0 0;color:var(--mute);font-size:14px}
:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) input{appearance:none;flex:none;width:42px;height:24px;min-height:0;margin:0;padding:0;border-radius:12px;background:var(--line);position:relative;cursor:pointer}:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) input::before{content:'';position:absolute;left:3px;top:2px;width:18px;height:18px;border-radius:50%;background:var(--ink)}
:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) input:checked{background:var(--ok);border-color:var(--ok)}:is(#al-abrir,#si-firmada,#avisos,#solo-lectura,#crean,#calma,#contraste,#rendimiento) input:checked::before{left:19px}#crean label+label{margin-top:9px}.movil #crean label{min-height:44px;margin:0}
#animaciones p{margin:10px 0 0;color:var(--mute);font-size:14px}#animaciones .lados{grid-template-columns:repeat(3,1fr)}@media(max-width:560px){#animaciones .lados{grid-template-columns:1fr}}
</style>`);

export function crearAjustes({say,post,aMedias,esc,conexiones,origen,version,animaciones,avisos,viste,parar,repasar,partes}){
  const d=$('#ajustes');let visto='';
  d.innerHTML=`<button class="x" aria-label="Cerrar">✕</button><h2 id="ajustes-t">Ajustes</h2>
<section id="actualizaciones"><h3>Actualizaciones</h3><p class="pc" id="version"></p><div class="row"><button id="buscar" class="main">Buscar actualizaciones</button><button id="upd" disabled>Actualizar</button></div><p id="updt" role="status">Aún no has buscado desde que abriste el tablero.</p><div class="row"><button id="volver-ver">Volver a la versión anterior</button><button id="adelante-ver" hidden>Volver a la versión nueva</button></div><p class="pc" id="volver-dice">Solo en este PC. No se envía nada y no se tocan las notas. Si hay cambios tuyos sin guardar en Git, no lo hace. La rama no se borra: si esta versión no tiene el botón de volver, «git switch» la rama, o «node arranca.js --adelante».</p>${MOVIL?'<p class="pc">Se actualiza el tablero de tu PC. Si no volviera a arrancar, tendrías que abrirlo allí.</p>':''}</section>
<section id="conexiones"><h3>Conexión con tus IAs</h3><ul class="cx"></ul></section>
${partes.map(p=>p.html).join('')}
<section id="movil"><h3>Desde el móvil</h3><p></p></section>
${!MOVIL?'':`<section id="app"><h3>Como una aplicación</h3>${APP?'<button id="recarga">Recargar el tablero</button><p role="status">Ya está en tu pantalla de inicio.</p>':`<p>${/Android/.test(navigator.userAgent)?'En Chrome: menú ⋮ y «Añadir a pantalla de inicio».':'En Safari: botón Compartir y «Añadir a pantalla de inicio».'} Se abre con su icono y a pantalla completa. Puede empezar con sus propios ajustes. Tu PC tiene que estar encendido igual.</p>`}</section>`}
${MOVIL?'':`<section id="teclas"><h3>Teclado</h3><p>${TECLAS.map(([k,q])=>`<span><kbd>${k}</kbd> ${q}</span>`).join(' ')}</p></section>`}
<section id="skins"><h3 id="skins-t">Skins</h3><div class="skins" role="radiogroup" aria-labelledby="skins-t">${Object.values(SKINS).map((s,i)=>`<label style="--n:${i/(Object.keys(SKINS).length-1)}"><i></i><input type="radio" name="skin" value="${s.id}"${s===SKIN?' checked':''}><b>${s.nombre}</b><small>${s.que}</small></label>`).join('')}</div></section>
<section id="lado"><h3 id="lado-t">Columna de tareas y chats</h3><div class="lados" role="radiogroup" aria-labelledby="lado-t">${Object.entries(LADOS).map(([l,n])=>`<label class="${l}"><i></i><input type="radio" name="lado" value="${l}"${l===lado.es?' checked':''}>${n}</label>`).join('')}</div><p>En una pantalla estrecha como esta no cambia: los chats van arriba y la tarea, abajo.</p></section>
<section id="avatares"><h3>Avatares</h3><p role="status"></p>${rejilla((c,E,i)=>`<label style="${retrato(c,FILAS[i])}"><input type="checkbox" value="${c}"><i></i>${E.nombre}<small>${E.que}</small></label>`,1)}</section>
<section id="avisos"><h3>Avisos</h3><label><input type="checkbox" role="switch">Avisarme cuando una IA pregunte</label><p role="status"></p></section>
<section id="animaciones"><h3 id="animaciones-t">Animaciones</h3><div class="lados" role="radiogroup" aria-labelledby="animaciones-t">${Object.entries(NIVELES).map(([n,[t]])=>`<label><input type="radio" name="animaciones" value="${n}">${t}</label>`).join('')}</div><p role="status"></p></section>
<section><button id="repasar">Ver las novedades otra vez</button></section>`;
  for(const p of partes)p.lista?.();
  const avisa=botonActualizar({say,post,aMedias,parar}),cerrar=()=>d.close(),abrir=(ia,sitio)=>{pinta();pideVersion();let llenas;if(!d.open){d.showModal();llenas=Promise.all(partes.map(p=>p.alAbrir?.()))}if(!ia&&!sitio)return;const l=d.querySelector(sitio||`[data-ia=${ia}]`);const ve=()=>l.scrollIntoView({block:'center'});ve();llenas?.then(ve);l.classList.add('mira');setTimeout(()=>l.classList.remove('mira'),2600)};
  // Solo repinta si algo cambió, para no perder una selección a medias
  function mueve(){const a=animaciones;d.querySelector(`#animaciones [value=${a.suyo}]`).checked=true;
    d.querySelector('#animaciones p').textContent=NIVELES[a.suyo][1]+(!a.sistema?' Tu sistema pide menos movimiento'+(a.elegida?a.suyo!=='quietas'?', pero aquí manda lo que has elegido.':'.':': por eso está así. Aquí puedes cambiarlo.'):a.elegida?'':' Es lo que pide tu sistema, mientras no elijas.')+(a.ahorra?' Ahora todo está quieto por el ahorro de batería; al apagarlo vuelve esto.':'')}
  function diceAvisos(){const e=d.querySelector('#avisos');e.querySelector('label').hidden=!avisos.puede;e.querySelector('input').checked=avisos.si;e.querySelector('p').textContent=avisos.texto}
  const saca=(no='')=>{for(const x of d.querySelectorAll('.elenco input'))x.checked=elenco.sale(x.value);d.querySelector('#avatares p').textContent=no||'Los marcados salen solos y en Shuffle. El que elijas a mano para una IA, desde su retrato en la tarea o tocándola en «Libres», se queda aunque lo desmarques. El color dice qué IA es.'};saca();
  const pideVersion=async()=>{try{const r=await fetch('/api/version'),v=await r.json();d.querySelector('#adelante-ver').hidden=!v.puedeAdelante;d.querySelector('#volver-ver').disabled=!v.puedeVolver;if(!v.limpio)d.querySelector('#volver-dice').textContent='Hay cambios sin guardar en Git. No puedo cambiar de versión hasta que los guardes o los quites.';}catch{}};
  function pinta(){mueve();diceAvisos();d.querySelector(`[name=skin][value=${SKIN.id}]`).checked=true;const v=d.querySelector('#version');v.textContent=version()?`Tienes la versión ${version()}. Lo que trae, en CHANGELOG.md.`:'';v.hidden=!version();const o=origen();d.querySelector('#movil p').textContent=o?`Encendido: abre ${o} en un móvil que esté en tu red de Tailscale. Quien entre en esa red puede abrir el tablero y escribir a tus IAs.`:'Apagado: el tablero solo se abre en este PC. El README explica cómo verlo desde tu iPhone por tu red privada de Tailscale, sin abrirlo a internet.';
    const c=conexiones()||{},h=Object.entries(c).map(([ia,x])=>`<li data-ia="${esc(ia)}" class="${x.conectada?'':'no'}" style="--c:${COLOR[ia]}"><i></i><div><b>${esc(ia)}</b><p>${esc(x.linea)}</p>${x.nota?`<p>${esc(x.nota)}</p>`:''}${x.prompt?`<p>Pega este texto en ${esc(ia)} para que firme aquí su trabajo:</p><textarea readonly rows="4" aria-label="Texto para ${esc(ia)}">${esc(x.prompt)}</textarea><button data-copia>Copiar texto</button>`:''}</div></li>`).join('');
    if(h!==visto){visto=h;d.querySelector('.cx').innerHTML=h}}
  d.querySelector('.skins').onchange=e=>viste(e.target.value);
  d.querySelector('#lado .lados').onchange=e=>lado.pon(e.target.value);
  d.querySelector('#avatares').onchange=e=>saca(cambia(e.target.value,e.target.checked)?'':'Tiene que quedar al menos uno. Marca otro antes de quitar este.');
  d.querySelector('#animaciones .lados').onchange=e=>{animaciones.pon(e.target.value);mueve()};
  d.querySelector('#avisos input').onchange=e=>avisos.pon(e.target.checked).then(diceAvisos);
  if(APP)$('#recarga').onclick=()=>{const no=aMedias();if(no)d.querySelector('#app p').textContent=`Antes, ${no}.`;else location.reload()};
  d.querySelector('#volver-ver').onclick=async()=>{if(!confirm('¿Volver a la versión anterior del tablero? Las notas no se tocan.'))return;try{await post('/api/volver-version',{});location.reload()}catch(e){d.querySelector('#volver-dice').textContent=e.message}};
  d.querySelector('#adelante-ver').onclick=async()=>{if(!confirm('¿Volver a la versión nueva del tablero? Las notas no se tocan.'))return;try{await post('/api/adelante-version',{});location.reload()}catch(e){d.querySelector('#volver-dice').textContent=e.message}};
  $('#abrir-ajustes').onclick=()=>abrir();d.querySelector('.x').onclick=cerrar;$('#repasar').onclick=()=>{cerrar();repasar()};
  d.onclick=async e=>{if(e.target===d)return cerrar();const b=e.target.closest('[data-copia]');if(!b)return;const t=b.previousElementSibling;
    try{await navigator.clipboard.writeText(t.value);b.textContent='Copiado'}catch{t.select();b.textContent='Selecciónalo y pulsa Ctrl+C'}setTimeout(()=>b.textContent='Copiar texto',3000)};
  return{abrir,cerrar,pinta,avisa,tiene:s=>s[0]==='#'&&!!d.querySelector(s)};
}
