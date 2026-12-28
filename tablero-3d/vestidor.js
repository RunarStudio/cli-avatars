// El vestidor: elegir el avatar de cada IA, con el tablero a la vista, y el botón Shuffle, que los cambia todos a la vez.
import {ELENCO,elenco} from './elenco.js';
import {muda,baraja,lleva,rol,donde} from './avatares.js';
const $=s=>document.querySelector(s),L=Object.keys(ELENCO),IAS=['Claude','Cursor','Grok'];
// Con qué avatar empieza cada grupo del selector: [id, título]
const GRUPOS={cinder:['fantasia','Fantasía'],vektor:['neon','Neón'],kosmo:['clasicos','Clásicos']};
// elenco.webp: una columna por cuerpo y una fila por IA; en la cuarta, el duende verde
export const retrato=(c,fila)=>`--n:${L.indexOf(c)/(L.length-1)};--f:${fila}`;
export const rejilla=(pieza,id)=>L.map((c,i)=>`${GRUPOS[c]?`${i?'</div>':''}<div class="elenco"${id?` id="${GRUPOS[c][0]}"`:''}><h4>${GRUPOS[c][1]}</h4>`:''}${pieza(c,ELENCO[c],i)}`).join('')+'</div>';
document.head.insertAdjacentHTML('beforeend',`<style>
.elenco{display:grid;grid-template-columns:repeat(auto-fill,minmax(max(92px,22%),1fr));gap:8px}.elenco+.elenco{margin-top:20px}.elenco h4{grid-column:1/-1;margin:0;font:600 15px/1.3 var(--disp)}.elenco small{display:block;color:var(--mute);font-size:13px}
.elenco :is(label,button){position:relative;margin:0;padding:6px 6px 10px;border-radius:12px;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.25;text-align:center;cursor:pointer}.elenco :is(label,button):hover{background:var(--line)}.elenco :is(label:has(:focus-visible),button:focus-visible){outline:2px solid var(--rose);outline-offset:2px}
.elenco i,.cara i,.yo i{display:block;aspect-ratio:1;background:url(elenco.webp) calc(var(--n)*100%) calc(var(--f)*100%/3)/3000% 400%}.elenco i{margin-bottom:5px;transition:opacity .2s,filter .2s}
.mate .cara{flex:none;width:34px;min-height:34px;padding:0;margin:-2px -1px -2px -5px;border-radius:9px;background:none}.mate .cara:hover{background:var(--line)}.cara i{width:34px}.movil .mate .cara{width:44px;min-height:44px}.movil .cara i{width:40px;margin:auto}
#shuffle{position:absolute;right:12px;top:8px;z-index:1;display:flex;gap:8px;align-items:center;background:var(--slab);font-weight:600}#shuffle:hover{background:var(--alza)}#shuffle svg{width:20px;height:20px;fill:none;stroke:var(--rose);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#ias{max-width:calc(100% - 150px)}
#vestidor{grid-area:2/1;z-index:4;padding:0 18px 18px;overflow-y:auto;background:var(--slab);scrollbar-width:thin;scrollbar-color:var(--line) transparent}body:has(#vestidor:not([hidden])) #panel{display:none}
.yo{position:sticky;top:0;z-index:2;display:flex;gap:10px;align-items:center;margin:0 -18px 12px;padding:10px 12px 10px 14px;background:var(--slab);border-bottom:1px solid var(--line)}.yo i{flex:none;width:60px}.yo div{flex:1}.yo h2{margin:0;font:600 18px/1.2 var(--disp);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.yo p{margin:2px 0 0;color:var(--mute);font-size:13.5px;line-height:1.35}.yo b{color:var(--c)}.yo .x{align-self:start;background:none;font-size:18px}
#vestidor .elenco{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}#vestidor button[aria-pressed=true]{box-shadow:0 0 0 3px var(--c)}#vestidor small{font-size:12.5px}
@media(max-width:860px),(max-height:500px) and (pointer:coarse){#vestidor{position:fixed;inset:auto 0 0;height:46%;z-index:6;border-radius:16px 16px 0 0;box-shadow:0 -10px 40px #000a}.yo{padding-block:6px}.yo i{width:46px}.movil #vestidor{padding-bottom:calc(18px + var(--sb))}
 .movil #ias{max-width:calc(100% - 68px)}.movil #ias span{flex:none;width:min-content;white-space:normal;font-size:12px;line-height:1.15}.movil #shuffle{right:calc(8px + var(--sr));width:44px;justify-content:center;padding:0;box-shadow:0 2px 8px #0006}.movil #shuffle span{display:none}}
@media(max-height:500px){.movil #vestidor{top:0;left:auto;width:calc(min(440px,58%) + var(--sr));height:auto;padding-right:calc(18px + var(--sr));border-radius:16px 0 0 16px}.movil #shuffle{right:calc(104px + var(--sr))}.movil #ias{max-width:calc(100% - 170px - var(--sr))}}
</style>`);

export function crearVestidor({esc,IA,say,apila,animaciones,despierta,enfoca,camara}){
  const d=$('#vestidor'),boton=$('#shuffle'),gente=new Map();let quien=null,vuelve=null;
  const cuerpo=q=>lleva(rol(q.id),q.piel),fila=(c,q)=>c==='goblin'&&q.piel!==q.ia?3:IAS.indexOf(q.ia);
  boton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6h4.5c5.5 0 5.5 12 11 12H22M2 18h4.5c1.9 0 3.1-1.3 4.1-3M13.3 9c1-1.7 2.3-3 4.2-3H22M18.8 2.7 22 6l-3.2 3.3M18.8 14.7 22 18l-3.2 3.3"/></svg><span>Shuffle</span>';
  d.innerHTML=`<div class="yo"><i></i><div><h2></h2><p role="status"></p></div><button class="x" aria-label="Cerrar">✕</button></div>${rejilla((c,E)=>`<button data-c="${c}"><i></i>${E.nombre}<small>${E.que}</small></button>`)}`;

  // El retrato de una fila de «Quién la trabaja»: lo que lleva esa IA, y el botón para cambiarlo. q: su identidad
  function cara(q){if(!q)return'';gente.set(q.id,q);const c=cuerpo(q);return`<button class="cara" data-cara="${esc(q.id)}" title="Cambiar su avatar" aria-label="Cambiar el avatar de «${esc(q.nombre)}»"><i style="${retrato(c,fila(c,q))}"></i></button>`}
  function pinta(){for(const e of document.querySelectorAll('[data-cara]')){const q=gente.get(e.dataset.cara),c=cuerpo(q);e.firstChild.style=retrato(c,fila(c,q))}
    if(!quien)return;const c=cuerpo(quien),E=ELENCO[c];d.querySelector('.yo i').style=retrato(c,fila(c,quien));d.querySelector('.yo p').innerHTML=`<b>${quien.ia}</b> · ${E.nombre}, ${E.que}${donde(rol(quien.id))?'':'. Ahora no está en el tablero: saldrá así.'}`;
    for(const b of d.querySelectorAll('[data-c]'))b.setAttribute('aria-pressed',b.dataset.c===c)}
  // Pone cuerpos y lo deja listo para «Deshacer»
  const hecho=antes=>{apila({avatares:antes});pinta();despierta()};
  function abre(q){const p=donde(rol(q.id));quien=q;d.style.setProperty('--c',IA[q.ia]);d.querySelector('h2').textContent=q.nombre;for(const b of d.querySelectorAll('[data-c]'))b.firstChild.style=retrato(b.dataset.c,fila(b.dataset.c,q));
    d.hidden=false;pinta();vuelve??=camara();if(p)enfoca(p,d);const b=d.querySelector('[aria-pressed=true]');d.scrollTop=b.offsetTop-d.clientHeight/2;b.focus({preventScroll:true})}
  function cierra(){if(!quien)return false;const id=quien.id;quien=null;d.hidden=true;vuelve();vuelve=null;[...document.querySelectorAll('[data-cara]')].find(e=>e.dataset.cara===id)?.focus({preventScroll:true});return true}
  d.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(!b.dataset.c)return cierra();if(b.dataset.c!==cuerpo(quien))hecho(muda([[rol(quien.id),b.dataset.c,true]],!animaciones.si))};
  $('#panel').addEventListener('click',e=>{const b=e.target.closest('[data-cara]');if(b){e.preventDefault();abre(gente.get(b.dataset.cara))}});
  boton.onclick=()=>{const antes=baraja(!animaciones.si);if(!antes.length)return say('Aún no hay ningún avatar en el tablero.',[],5000);
    if(antes.every(([id,c])=>(c??'goblin')===(elenco.tiene(id)??'goblin')))return say('Solo hay un avatar marcado en «Ajustes». Marca más para poder barajar.',[],7000);
    if(animaciones.nivel==='completas')boton.firstChild.animate([{rotate:'0deg',scale:1},{scale:1.3},{rotate:'360deg',scale:1}],{duration:600,easing:'cubic-bezier(.3,1.4,.5,1)'});hecho(antes)};
  return{abre,cierra,cara,pinta,deshace:l=>{muda(l,!animaciones.si);pinta();despierta()}};
}
