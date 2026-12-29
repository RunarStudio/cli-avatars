// Seguir a un bot: mientras va a pie, la cámara va con él. Acaba al llegar, con la mano del dueño, con otro salto o con Esc.
// punto(av): dónde está. avatares(): los que hay ahora; se busca por id, que un repintado puede cambiar el avatar
export function crearSeguir({V,camara,avatares,punto}){
  let id='',p=null,puse='';const firma=()=>[V.az,V.el,V.zoom,V.cx,V.cz].join();
  return{
    get id(){return id},
    // Se llama con la cámara ya puesta en él
    empieza(av){id=av.id;p=punto(av);puse=firma()},
    suelta(){const iba=!!id;id='';return iba},
    // Un fotograma: lo que ha andado él, lo anda la cámara
    paso(){if(!id)return;const av=avatares().find(a=>a.id===id);if(!av||firma()!==puse){id='';return}
      const q=punto(av);V.cx+=q.x-p.x;V.cz+=q.z-p.z;p=q;puse=firma();camara.acompaña(V);if(!av.viaje)id=''}}}
// El que va a pie bajo el puntero o a menos de «cerca» píxeles. pantalla(av): [x,y]
export function andando(l,e,pantalla,cerca){let r=null,m=cerca;for(const av of l){if(!av.viaje||av.adios)continue;const[x,y]=pantalla(av),d=Math.hypot(x-e.clientX,y-e.clientY);if(d<m){m=d;r=av}}return r}
