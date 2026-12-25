// Lo que se hace con una tarea entera, en los botones bajo su título: reabrirla.
const $=s=>document.querySelector(s);

export function crearAcciones({IA,dueño,write,say}){
  const html=t=>t.status==='done'?'<div class="row" id="pacc"><button id="preabre" class="main">Reabrir la tarea</button></div>':'';
  // Vuelve a quien la tenía. Las firmas de antes se quitan: nadie trabaja en ella hasta que alguien firme otra vez
  async function reabre(t){const toca=t.toca||dueño(),sin=t.equipo.replace(/@\S+/g,'');
    if(await write(t,{status:'active',...(!t.toca&&{toca}),...(t.ia_desde&&{ia_desde:''}),...(t.puente&&{puente:''}),...(sin!==t.equipo&&{equipo:sin})}))
      say(toca===dueño()?'Reabierta. Te toca.':IA[toca]?`Reabierta. Le toca a ${toca}, que no lo sabe hasta que la invoques.`:`Reabierta. Le toca a ${toca}.`,[],7000)}
  function enlaza(cur){const e=$('#preabre');if(e)e.onclick=()=>{const t=cur();e.blur();if(t)reabre(t)}}
  return{html,enlaza};
}
