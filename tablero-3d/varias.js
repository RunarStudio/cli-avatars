// Invocar varias IAs: se marcan en el sitio de los botones y se las llama una a una por el mismo camino que a una sola (una(), en invocar.js).
const ORDEN=['Claude','Cursor','Grok'],DICE={falta:'falta',yendo:'enviando…',entregado:'entregado',abierto:'abierto: pulsa Intro allí',trabaja:'ya trabaja: no se le escribe',fallo:'no salió',duda:'no sé si llegó: míralo antes de repetir'};
// entra: las mete en la nota de una vez, para que el texto de cada una nombre a las demás. alcanza: le llega el mensaje sin abrir su app
export function crearVarias({esc,IA,nombre,tarea,entra,alcanza,ocupada,una,pinta,abre,copia}){
  const marcas={},rondas={};
  const clave=r=>Object.keys(rondas).find(f=>rondas[f]===r);
  async function va(r,x){if(!['falta','fallo','abierto'].includes(x.como))return;x.como='yendo';x.por='';pinta(clave(r));
    try{const t=tarea(clave(r));x.como=t?await una(t,x.w,x):'fallo'}catch(e){x.como='fallo';x.por=e.message}pinta(clave(r))}
  const sigue=r=>{const x=r.find(x=>x.como==='falta');return x&&va(r,x)};
  async function lanza(t){const f=t.file,l=marcas[f];if(!l?.length)return;delete marcas[f];const r=rondas[f]=l.map(w=>({w,como:'falta'}));pinta(f);
    if(!await entra(t,l)){delete rondas[clave(r)];marcas[f]=l;return pinta(f)}
    t=tarea(clave(r));if(!t)return;for(const x of r)if(ocupada(t,x.w))x.como='trabaja';
    const ya=r.filter(x=>x.como==='falta'&&alcanza(t,x.w));if(!ya.length)return sigue(r)||pinta(clave(r));for(const x of ya)va(r,x)}

  // veces: las del ratón. El segundo de un doble clic caería en la siguiente, que ocupa el mismo sitio
  function pulsa(t,b,veces=1){const f=t.file,d=b.dataset,r=rondas[f],x=r?.find(x=>x.w===(d.otra||d.chat||d.copia));
    if('varias'in d){marcas[f]=ORDEN.filter(w=>d.varias.split(' ').includes(w));return pinta(f)}
    if('deja'in d){delete marcas[f];delete rondas[f];return pinta(f)}
    if(d.marca){marcas[f]=ORDEN.filter(w=>marcas[f].includes(w)!==(w===d.marca));return pinta(f)}
    if('lanza'in d)return lanza(t);if(!r)return;if('sigue'in d)return veces>1?undefined:sigue(r);if(!x)return;
    if(d.otra)return va(r,x);if(d.copia)return copia(t,x);abre(t,x.w)}
  const fila=x=>{const de=x.como==='entregado'&&x.en?` en «${esc(x.en)}»`:x.como==='fallo'&&x.por?`: ${esc(x.por.replace(/\.$/,''))}`:'',b=(k,l)=>`<button data-${k}="${x.w}">${l}</button>`;
    return`<li class="${x.como}" style="--c:${IA[x.w]}"><b>${x.w}</b><span>${DICE[x.como]}${de}</span>${x.como==='fallo'?b('otra','Reintentar')+(x.texto?b('copia','Copiar y abrir'):''):x.como==='abierto'?b('otra','Abrir otra vez'):/entregado|trabaja|duda/.test(x.como)?b('chat','Abrir chat'):''}</li>`};
  // Lo que ocupa el sitio de los botones de una sola mientras se marcan o se llaman; '' si no hay nada de eso
  function html(t,si){const r=rondas[t.file],m=marcas[t.file],falta=r?.find(x=>x.como==='falta');
    if(r)return`<ul class="tanda" role="status">${r.map(fila).join('')}</ul>${falta?`<button class="main" id="pvsig" data-sigue>Siguiente: ${falta.w}</button>`:''}<button data-deja>${falta?'Dejarlo aquí':'Listo'}</button>${falta?'<span>Cada app necesita su clic.</span>':''}`;
    return m?`<span>Marca a quién llamar</span>${si.map(w=>`<button data-marca="${w}" aria-pressed="${m.includes(w)}" style="--c:${IA[w]}">${nombre(w)}</button>`).join('')}<div class="lanza"><button class="main" id="pvlanza" data-lanza${m.length?'':' disabled'}>Invocar ${m.length||''}</button><button data-deja>Cancelar</button></div>`:''}
  return{pulsa,html,marcadas:t=>marcas[t.file]||[],ronda:t=>rondas[t.file],muda(pasa){pasa(marcas);pasa(rondas)}};
}
