// «Modo presentación»: se quedan el tablero y la cámara, y nada más. Se esconde todo sin cerrarlo, así que al salir está como estaba.
const $=s=>document.querySelector(s),d=document.documentElement;
// antes() prepara la página y devuelve cómo reponerla; despierta() pinta
export function crearPresenta({vista,antes,despierta}){
  let si=false,vuelve,pendiente,reloj=0;
  $('#stage').insertAdjacentHTML('beforeend','<button id="presenta-x" aria-label="Salir de la presentación" title="Salir (Esc)">✕</button>');
  const x=$('#presenta-x'),asoma=()=>{x.classList.add('ve');clearTimeout(reloj);reloj=setTimeout(()=>x.classList.remove('ve'),2600)};
  function entra(){if(si||$('dialog[open]'))return;vuelve=antes();si=true;document.activeElement.blur();d.classList.add('presenta');asoma();despierta();try{d.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{})}catch{}}
  function sale(){if(!si)return;si=false;d.classList.remove('presenta');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});vuelve();despierta();const p=pendiente;pendiente=null;p?.()}
  x.onclick=sale;
  // En pantalla completa, Esc y el «atrás» del teléfono llegan así
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)sale()});
  for(const e of['pointermove','pointerdown'])addEventListener(e,()=>{if(si)asoma()},true);
  // Solo valen las que mueven la cámara
  addEventListener('keydown',e=>{if(!si)return;if(e.key==='Escape'){e.preventDefault();sale()}else if(/^(Arrow|[+\-0]$)/.test(e.key)||e.target===x)return;e.stopImmediatePropagation()},true);
  vista.suma('mi-presenta',{html:()=>'<h3>Presentación</h3><p>Solo el tablero, sin barras, avisos ni sonido. Sales con Esc o con la ✕ que asoma al mover el ratón o tocar.</p><button data-k="presenta">Presentar</button>',clic:entra});
  // Lo que el tablero quería decir se dice al salir: lo último
  return{entra,sale,get si(){return si},luego(f){pendiente=f}}}
