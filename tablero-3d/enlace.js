// El enlace directo a una tarea: …/#tarea=<nombre>. Copiarlo, y abrir la tarea al llegar con uno. También copia su título exacto.
const $=s=>document.querySelector(s),igual=s=>s.normalize('NFC').toLowerCase().trim();
export const enlaceA=(loc,title)=>loc.origin+loc.pathname+'#tarea='+encodeURIComponent(title).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
export const nombreDe=hash=>(/^#tarea=(.*)$/s.exec(hash)?.[1]||'').replace(/(?:%[0-9a-f]{2})+/gi,s=>{try{return decodeURIComponent(s)}catch{return s}}).replace(/\.md$/i,'').trim();
export function busca(tareas,n){for(const f of[t=>t.title===n,t=>igual(t.title)===igual(n),t=>t.antes.some(a=>igual(a)===igual(n))]){const t=tareas.find(f);if(t)return t}}

// despeja() cierra lo que tape el tablero, o dice que no; enfoca(t) centra su caja; porque(t), por qué no se ve
export function crearEnlace({esc,estado,load,say,select,repinta,despeja,enfoca,porque,rotas}){
  let de='',suelto='',texto=''; // la tarea a la que trajo un enlace, y la que enseña lo que no se pudo copiar
  const url=t=>enlaceA(location,t.title);
  // Si no se puede, lo deja en la columna, seleccionado
  async function alPorta(t,s,que){try{await navigator.clipboard.writeText(s);return true}catch{suelto=t.file;texto=s;repinta();const e=$('#penlazado');e?.focus();e?.select();say(`El navegador no me deja copiar. Te dejo el ${que} seleccionado: cópialo tú.`,[],8000)}}
  const titulo=async t=>{if(await alPorta(t,t.title,'título'))say('Título copiado, tal cual.',[],3000)};
  async function copia(t){if(!await alPorta(t,url(t),'enlace'))return;
    say('Enlace copiado. '+(/^(localhost|127\.|\[::1\])/.test(location.host)?'Solo se abre en este PC.'+(estado().origen?' Para el móvil, cópialo con el tablero abierto en su dirección privada.':''):'Se abre en cualquiera de tus aparatos que ya entre en este tablero.'),[],7000)}
  // Devuelve si se llegó con un enlace. La dirección se queda limpia: pulsarlo otra vez vuelve a abrirla
  async function llega(){const n=nombreDe(location.hash);if(!n)return false;history.replaceState(null,'',location.pathname+location.search);
    let t=busca(estado().tasks,n);if(!t){await load();t=busca(estado().tasks,n)}if(!despeja())return true;
    const corto=n.length>110?n.slice(0,109)+'…':n;
    if(!t){const r=(estado().rotas||[]).some(r=>igual(r.file)===igual(n+'.md'));say(r?`La nota de «${corto}» no se lee bien, y no se puede abrir aquí.`:`No hay ninguna tarea que se llame «${corto}». Puede que la hayan borrado, o que su nota tenga otro nombre.`,r?[['Ver qué le pasa',rotas.abre,1]]:[],15000);return true}
    de=t.file;select(t.file);repinta();$('#panel').scrollTop=0;if(!porque(t)?.fuera)enfoca(t);return true}
  addEventListener('hashchange',llega);
  const dice=()=>{const t=de&&estado().tasks.find(t=>t.file===de);return t&&porque(t)?.dice||''};
  function html(t){if(t.file!==de)de='';if(t.file!==suelto)suelto='';
    return(suelto?`<input id="penlazado" readonly aria-label="Lo que no se pudo copiar" value="${esc(texto)}">`:'')+`<p class="m" id="pporque" role="note">${dice()}</p>`}
  function pinta(){const e=$('#pporque'),h=dice();if(e&&e.textContent!==h)e.textContent=h}
  return{llega,copia,titulo,html,pinta,muda(c){de=c(de);suelto=c(suelto)}};
}
