// El suelo en un teléfono: cuántas cajas caben a lo ancho de una columna, dónde va cada zona y a qué tamaño se ve. Son cuentas; quien las usa es index.html.
export const HOLGADA=4,LADO=8,INCLINA=1.2; // filas que se ven sin mover el dedo; margen en píxeles; y la cámara, más desde arriba que en un PC: las letras de arriba se achican menos
const CABE=54,PASO=3.28; // píxeles por unidad con los que un título ya se lee; una caja y su hueco
// Cajas a lo ancho: las que caben leyéndose, y no más de las que pide la columna más larga
export const anchas=(px,larga)=>Math.max(1,Math.min(Math.floor(((px-LADO*2)/CABE+.28)/PASO),Math.ceil(larga/HOLGADA)));
// filas: {mine:[alta,media,baja],claude,wait,parked,done}, en filas de cajas; sin «parked» si está oculto. Cada columna crece sola, y lo aparcado y lo hecho van bajo la más corta. antes: la tira que ya tenían, para que no salten
export function enTiras(filas,{alto,paso,entre=.16,cabeza,rotulo=1.05},antes={}){
  const fin=[cabeza,cabeza,cabeza],zs=[],calles={},d=n=>n*paso+alto;
  for(let p=0;p<3;p++)['mine','claude','wait'].forEach((n,c)=>{const h=d(filas[n][p]);zs.push({n,p,c,z:fin[c],d:h});fin[c]+=h+entre});
  for(const n of['parked','done']){if(!filas[n])continue;const libres=[0,1,2].filter(c=>c!==calles.parked),corta=libres.reduce((a,b)=>fin[b]<fin[a]-.01||n==='done'&&fin[b]<fin[a]+.01?b:a),c=calles[n]=antes[n]??corta,z=fin[c]+rotulo,h=d(filas[n]);zs.push({n,c,z,d:h});fin[c]=z+h}
  return{zs,calles,fondo:Math.max(...zs.map(q=>q.z+q.d))}}
// Píxeles por unidad para que las cajas de una columna llenen el ancho sin salirse por abajo, que es donde se ven más grandes. bajo: lo que tapa la barra; todo: el ancho con las pestañas al lado, que la perspectiva abre desde su centro; tope: el de siempre
export function escala({ancho,todo=ancho,alto,bajo,cajas,el,fov,tope}){const y=(1-2*bajo/alto)*Math.tan(fov*Math.PI/360),cerca=Math.sin(el)/(Math.sin(el)+y*Math.cos(el));return Math.min(tope,((todo-LADO*2)*cerca-todo+ancho)/(cajas*PASO-.28))}
