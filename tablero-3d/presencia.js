// Quién trabaja ahora, contado en un solo sitio: minimapa, lista, barra del móvil y tarea abierta dicen siempre lo mismo.
// curran(t): los que trabajan en una tarea (index.html). Quien lleva dos tareas sale en las dos cajas, y aquí cuenta en las dos
export function crearPresencia({curran}){
  return{de:t=>[...new Map(curran(t).map(c=>[c.id,c])).values()]}}
