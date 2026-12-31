// «Solo lectura si la tiene una IA»: con una firma viva, la tarea abierta se lee y no se edita. Contestar, dar por probada y moverla siguen igual. Solo es de esta página: ni el servidor ni tarea.js miran esto.
// Lo que edita la nota desde su panel. Lo que contesta o la mueve no está aquí
const EDITAN='#peditar-tarea,#pmano,#plinea,#ppaso,#prenombra,#pelimina,#pnext-deshace,#psinfirma-invoca,#ppasa,#pinvoca,#phecha,#pnota-vez,[data-org],[data-rec]';
document.head.insertAdjacentHTML('beforeend',`<style>#panel.ocupada :is(${EDITAN}){display:none!important}#panel.ocupada #psiguiente-lee,#panel.ocupada .ck{pointer-events:none}#pocupada{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 8px;font-size:14px}#pocupada button{min-height:32px;padding:3px 12px;font-size:14px}.movil #pocupada button{min-height:44px}</style>`);
export const firmaViva=(t,limite,ahora=Date.now())=>(t.firmas||[]).findLast(r=>r.viva&&ahora-(r.firma||r.desde)<limite)||null;
export function crearOcupada({store,solo,limite,esc,repinta,editando}){
  let si=!!store.get('lee-si-firmada',false);const libres=new Set(),clave=(t,r)=>t.file+'|'+r.desde;
  function de(t){if(!si||solo.si||editando(t))return null;const r=firmaViva(t,limite());return r&&!libres.has(clave(t,r))?r:null}
  const nombre=r=>r.ia+(r.bot&&r.bot!==r.ia?' · '+r.bot:''),hora=t=>new Date(t).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}),libera=t=>{const r=firmaViva(t,limite());if(r)libres.add(clave(t,r))};
  return{de,libera,frase:r=>`La tiene ${nombre(r)} desde las ${hora(r.desde)}.`,
    html(t){const r=de(t);return r?`<div id="pocupada"><span>${esc(this.frase(r))} Aquí solo se lee mientras siga.</span><button id="pigual">Editar igualmente</button></div>`:''},
    enlaza(cur){document.querySelector('#panel').classList.toggle('ocupada',!!de(cur()));const b=document.querySelector('#pigual');if(b)b.onclick=()=>{const t=cur();if(t)libera(t);repinta()}},
    parte:{html:'<section id="si-firmada"><h3>Mientras la tiene una IA</h3><label><input type="checkbox" role="switch">Abrirla en solo lectura</label><p>Si una IA la tiene firmada, su panel no deja editarla, y dice quién la tiene. Puedes contestar, darla por probada y moverla, o pulsar «Editar igualmente».</p></section>',
      lista(){const i=document.querySelector('#si-firmada input');i.checked=si;i.onchange=()=>{si=i.checked;store.set('lee-si-firmada',si);repinta()}}}}}
