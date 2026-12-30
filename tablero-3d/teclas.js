// Las teclas de trabajo. Nunca mientras se escribe, se arrastra algo o hay una ventana abierta.
export const TECLAS=[['N','nueva tarea'],['P','siguiente que te pregunta'],['B','siguiente bot activo'],['/','buscar'],['M','quitar o poner el sonido'],['F','modo presentación'],['Ctrl+Z','deshacer'],['Intro','elegir una caja, y abrirla'],['← ↑ ↓ →','pasar a la caja de al lado; sin ninguna elegida, mover el tablero'],['Mayús + flechas','mover el tablero siempre'],['Esc','soltar la caja']];

export function crearTeclas({nueva,pregunta,silencio,ocupado,bot,presenta}){
  addEventListener('keydown',e=>{const f={n:nueva,p:pregunta,m:silencio,b:bot,f:presenta}[e.key?.toLowerCase()];
    if(!f||e.ctrlKey||e.metaKey||e.altKey||e.repeat||ocupado()||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
    e.preventDefault();f()})}
