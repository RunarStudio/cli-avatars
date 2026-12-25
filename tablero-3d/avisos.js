// Lo que el tablero dice sin que lo mires: el número en el título de la pestaña.
export function crearAvisos({fuente,estado}){
  function mira(){const n=fuente.todas().length;document.title=(n?`(${n}) `:'')+(estado().test?'PRUEBA · ':'')+'Tablero 3D'}
  return{mira};
}
