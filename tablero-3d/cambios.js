// El relevo de dos IAs en una misma tarea: una se va y otra llega. Pueden salir en lecturas distintas, con unos segundos entre las dos.
const MARGEN=10e3;
export function crearCambios(){const de=new Map();
  // antes y ahora: quién estaba y quién está en la caja, [{id,ia}]. Devuelve parejas [quien se va, quien llega]
  return{mira(file,antes,ahora,t){
    const q=de.get(file)??{idos:[],venidos:[]},falta=(l,x)=>!l.some(y=>y.id===x.id),v=l=>l.filter(x=>t-x.t<MARGEN),con=l=>l.map(({id,ia})=>({id,ia,t}));
    const salen=con(antes.filter(x=>falta(ahora,x))),entran=con(ahora.filter(x=>falta(antes,x)));
    q.idos=[...v(q.idos).filter(x=>falta(ahora,x)),...salen];q.venidos=[...v(q.venidos).filter(x=>!falta(ahora,x)),...entran];
    // Una firma suelta y el chat que luego resulta ser son el mismo
    const mismo=(a,b)=>a.ia===b.ia&&(a.id.includes('@')||b.id.includes('@')),pares=[];
    for(const a of[...q.idos]){const b=q.venidos.find(b=>!mismo(a,b));if(b){pares.push([a.id,b.id]);q.idos.splice(q.idos.indexOf(a),1);q.venidos.splice(q.venidos.indexOf(b),1)}}
    if(q.idos.length||q.venidos.length)de.set(file,q);else de.delete(file);return pares},
    olvida(){de.clear()}}}
