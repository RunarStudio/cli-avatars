// El vuelo de la cámara a otro sitio: arranca despacio, frena suave y no se pasa. Si a medio camino le mandan a otro, sigue desde donde está con la velocidad que lleva.
const {abs,hypot,min,max,log,exp}=Math,CLAVES=['az','el','dist','x','z'],V0=Object.fromEntries(CLAVES.map(k=>[k,0]));
// De p a q en T segundos saliendo a velocidad v y llegando parada: posición y velocidad a los t
export function tramo(p,q,v,T,t){const d=q-p;if(d*v>0)T=min(T,2.5*d/v);else if(!d)T=min(T,.12);if(t>=T||T<=0)return[q,0];const u=t/T,a=u*u*u;return[p+d*a*(10-15*u+6*u*u)+v*T*(u-a*(6-8*u+3*u*u)),(d*30*u*u*(1-u)**2)/T+v*(1-u*u*(18-32*u+15*u*u))]}
export const dura=(a,b)=>min(.8,.5+.2*(hypot(b.x-a.x,b.z-a.z)/exp(a.dist)+.8*abs(b.dist-a.dist)+abs(b.az-a.az)+abs(b.el-a.el)));
// view: dónde está. V: lo pedido. Un cambio en V que no haya hecho la mano del dueño es un vuelo; lo demás (la mano, el suelo que crece) se sigue de cerca, como siempre
export function crearCamara(view){let visto='',vuelo=null,vel={...V0};
  const firma=V=>[V.az,V.el,V.zoom,V.cx,V.cz].map(n=>n.toFixed(4)).join(),en=o=>({az:o.az,el:o.el,dist:log(o.dist),x:o.x,z:o.z});
  return{get vuela(){return!!vuelo},
    planta(){visto=''}, // el siguiente paso, de golpe
    // La mano del dueño manda desde ya
    mano(V){vuelo=null;vel={...V0};visto=firma(V);this.alMano()},alMano(){},
    // V cambia sin ser otro destino: el vuelo que haya sigue hacia ahí
    acompaña(V){visto=firma(V)},
    // Un paso de dt segundos; g: adónde ir. Devuelve si vuela
    paso(V,g,dt,calma){const f=firma(V),a=en({...g,az:V.az,el:V.el});if(calma||!visto){visto=f;vuelo=null;Object.assign(view,g,{az:V.az,el:V.el});return false}
      if(f!==visto){visto=f;const de=en(view);vuelo={de,a,v:{...vel},t:0,T:dura(de,a),d:{...V0}}}
      if(!vuelo){const e=1-exp(-dt*9);for(const k of['az','el'])view[k]+=(V[k]-view[k])*e;for(const k of['dist','x','z'])view[k]+=(g[k]-view[k])*e;return false}
      const q=vuelo,e=1-exp(-dt*9),r={};q.t+=dt;let sigue=false;
      for(const k of CLAVES){const[p,v]=tramo(q.de[k],q.a[k],q.v[k],q.T,q.t);q.d[k]+=(a[k]-q.a[k]-q.d[k])*e;vel[k]=v;r[k]=p+q.d[k];if(v||p!==q.a[k])sigue=true} // d: si el destino se mueve durante el vuelo
      Object.assign(view,r,{dist:exp(r.dist)});if(!sigue){vuelo=null;vel={...V0}}return true}}}
