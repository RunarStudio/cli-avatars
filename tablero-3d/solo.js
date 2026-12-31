// «Solo lectura»: la página enseña y no cambia nada. Se enciende aquí, solo para este navegador, o en el servidor, para todos.
const $=s=>document.querySelector(s),lee=()=>{try{return localStorage.solo==='1'}catch{return false}};
// Los botones y cajas que escriben o despiertan a una IA: se van
const ESCRIBEN='.para+.m,.caja~:is(.m,details),.pills b,#ppreg:not(.abierta,:has(.otras)),#new,#undo,#dock,#tray>p,#pacc button:not(#penlace,#pcompara),#peti,[data-quita],#petis [data-pon],#pesp,#pesug,.caja,.para,.penv,.quita,[data-en],#lista .acc,#lista .hecha-vez,#phecha,#pa-espera,#pa-aparcar,#pa-ias,#pa-mia,[data-org],[data-otra],[data-mismo],[data-fg],[data-rec],#pprogguarda,#prelay,[data-m]:not([data-m=open]),.pfirma .row,#panel .mas,#pmasb,#pinvoca,#prefs .q,#panel .fija,.masfija,#pmano,#bfoto,#pmasl,#pedit,#peditar-tarea,#plinea,#panel .conb,.vedita,#pfin,#bedit,#bsave,#pnfuera,#vresp,#mi-archivo .viejas,#mi-archivo h3:first-of-type,[data-saca],[data-reabre],#actualizaciones,#versiones [data-v],[data-vuelve],[data-borra],#vacia,#ppaso,.posponer,.coment,.resp-corta,.penv-corta,.aparque-elige';
// Los que además cuentan algo se quedan, quietos
const QUIETOS='.pills button,button.ck,#crean label',ABREN=/^(Abrir chat nuevo|Chat nuevo con relevo|Mejor uno nuevo|Crear una tarea)$/;
let mio=lee(),servidor=false,avisa=()=>{};
const mira=()=>{document.documentElement.classList.toggle('solo',mio||servidor);avisa()};
export const solo={get si(){return mio||servidor},
  pon(v){mio=v;try{if(v)localStorage.solo='1';else delete localStorage.solo}catch{}mira()},
  servidor(v){if(v!==servidor){servidor=v;mira()}},
  acciones:l=>solo.si?l.filter(([t])=>!ABREN.test(t)):l,
  // El paso del recorrido que enseña algo que ahora no está
  tapa:en=>solo.si&&/^#(new|si-firmada|actualizaciones|petis|crean|pespera|pa-espera|pa-aparcar|pa-ias|pa-mia|pinvoca|psitio|pzone|pnext|pfija|prenombra|pduplica|preabre|parchiva|porg|pproy|psubt|precordar|pelimina|pmano|pvoz|pref|peditar-tarea|ppreg \.(para|frec|coment)|pquien \.pfirma:not\(\[)/.test(en),
  // Lo que se elige en la columna se ve, pero no se cambia
  apaga(){if(solo.si){for(const e of document.querySelectorAll('#psitio :is(select,input),#ptoca'))e.disabled=true;const p=$('#pnext');if(p)p.readOnly=true}}};

document.head.insertAdjacentHTML('beforeend',`<style>html.solo :is(${ESCRIBEN}){display:none!important}html.solo :is(${QUIETOS}){pointer-events:none}html.solo .pills button{background:none;border-color:var(--line);color:var(--ink)}html.solo #psitio select{background:none!important}html.solo #panel :disabled{opacity:1;color:var(--ink);-webkit-text-fill-color:var(--ink)}
.movil #solo-lectura label{min-height:44px}#signo{display:none;border:1.5px solid var(--mid);background:none;line-height:1.1;padding-block:3px}html.solo #signo{display:block}#signo small{display:block;font-size:12px;text-decoration:underline}#signo:disabled{opacity:1;color:var(--ink)}#signo:disabled small{display:none}</style>`);
document.addEventListener('click',e=>{if(solo.si&&e.target.closest?.(ESCRIBEN+','+QUIETOS)){e.preventDefault();e.stopImmediatePropagation()}},true);
addEventListener('storage',e=>{if((e.key==='solo'||e.key===null)&&lee()!==mio){mio=lee();mira()}}); // cambiado en otra pestaña

export function crearSolo({aMedias,cambia}){
  $('#undo').insertAdjacentHTML('afterend','<button id="signo">Solo lectura<small>Salir</small></button>');$('#signo').onclick=()=>solo.pon(false);
  function pinta(no=''){const i=$('#solo-lectura input'),s=$('#signo');i.checked=solo.si;i.disabled=s.disabled=servidor;s.title=servidor?'El tablero se ha abierto así en el PC':'Volver a poder cambiar cosas';
    $('#solo-lectura p').textContent=no||(servidor?'El tablero se ha abierto así en el PC, con --solo-lectura, y vale para todos. Para quitarlo hay que abrirlo sin eso.':'Para enseñar el tablero sin miedo: no se puede editar, mover, eliminar ni escribir a una IA. Solo en este navegador. Tus IAs siguen pudiendo firmar.')}
  avisa=()=>{pinta();cambia()};
  return{html:'<section id="solo-lectura"><h3>Solo lectura</h3><label><input type="checkbox" role="switch">Mirar sin cambiar nada</label><p role="status"></p></section>',alAbrir:()=>pinta(),
    lista(){$('#solo-lectura input').onchange=e=>{const no=e.target.checked&&aMedias();if(no)return pinta(`Antes, ${no}.`);solo.pon(e.target.checked)};mira()}};
}
