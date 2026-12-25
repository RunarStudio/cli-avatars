// Las teclas de trabajo. Nunca mientras se escribe, se arrastra algo o hay una ventana abierta.
export const TECLAS=[['N','nueva tarea'],['P','siguiente que te pregunta'],['/','buscar'],['Ctrl+Z','deshacer']];

export function crearTeclas({nueva,pregunta,ocupado}){
  addEventListener('keydown',e=>{const f={n:nueva,p:pregunta}[e.key?.toLowerCase()];
    if(!f||e.ctrlKey||e.metaKey||e.altKey||e.repeat||ocupado()||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
    e.preventDefault();f()})}
