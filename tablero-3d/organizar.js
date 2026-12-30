// Organizar una tarea: lo que el dueño le pone para reconocerla, en la columna. Se ve en su caja y en su tarjeta (distintivos.js).
const $=s=>document.querySelector(s);
export function crearOrganizar({write,solo,subt}){
  const estrella=t=>`<button data-org="favorita" data-v="1" aria-pressed="${!!t.favorita}">${t.favorita?'★':'☆'} Favorita</button>`;
  // Pulsar lo que ya está puesto lo quita
  const pulsa=(e,t)=>{const b=e.target.closest('[data-org]');if(!b||!t)return;const{org:k,v}=b.dataset;b.blur();write(t,{[k]:t[k]===v?'':v})};
  // En el resumen: la estrella, que ahí mismo se pone y se quita
  const chips=t=>solo.si?t.favorita?'<span>★ Favorita</span>':'':estrella(t);
  // Lo que una subtarea nueva toma de su madre
  const hereda=t=>({madre:`[[${t.title}]]`});
  return{chips,hereda,html:t=>`<div id="porg" role="group" aria-label="Organizar"><div class="row">${estrella(t)}</div>${subt.campo(t)}</div>`,
    enlaza(cur){for(const s of['#porg','.ficha-clave']){const e=$('#panel '+s);if(e)e.addEventListener('click',x=>pulsa(x,cur()))}}};
}
