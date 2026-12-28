// «Volver a mi vista»: tras saltar a un bot, una zona o una tarea, devuelve la cámara a donde la tenía el dueño. Varios saltos seguidos vuelven al principio.
// foto(): la vista que hay; pone(v): ir a ella; alSaltar(): antes de cada salto
export function crearVolver({foto,pone,alSaltar}){let mia=null;const el=document.querySelector('#regresa'),pinta=()=>{el.hidden=!mia};
  const olvida=()=>{if(mia){mia=null;pinta()}};
  el.onclick=()=>{const v=mia;olvida();pone(v);document.querySelector('#cam').focus({preventScroll:true})};
  // Se llama justo antes de saltar. Si el salto no mueve nada, no hay a dónde volver
  return{olvida,antes(){alSaltar();if(mia)return;const v=foto();mia=v;queueMicrotask(()=>{if(mia===v&&JSON.stringify(v)===JSON.stringify(foto()))mia=null;pinta()})}}}
