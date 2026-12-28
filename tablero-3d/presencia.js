// Quién trabaja ahora, contado en un solo sitio: minimapa, lista, barra del móvil y tarea abierta dicen siempre lo mismo.
// curran(t): los que trabajan en una tarea (index.html). Quien lleva dos tareas sale en las dos cajas, y aquí cuenta en las dos
export function crearPresencia({curran,zona}){
  const de=t=>[...new Map(curran(t).map(c=>[c.id,c])).values()];
  // n: en todas esas tareas; zonas: cuántos en cada una, sin las que no tienen a nadie
  function cuenta(tareas){const zonas={};let n=0;for(const t of tareas){const k=de(t).length;if(k){n+=k;zonas[zona(t)]=(zonas[zona(t)]||0)+k}}return{n,zonas}}
  return{de,cuenta}}
