// La foto de una columna sola: entera, también lo que no está en pantalla. Tiene su propia cámara, así que la del tablero ni se entera.
const INCLINA=.98,MAX=16e6,DETALLE=200; // la inclinación de siempre; píxeles en total y por unidad

// Lo que ocupa la columna visto desde esa cámara, sin perspectiva: así lo de los lados queda fuera. zs: sus zonas; d: el fondo del suelo; cajas: {z,alto}
export function marco({zs,d,margen=0,cajas=[]}){const s=Math.sin(INCLINA),c=Math.cos(INCLINA);
  return{x0:Math.min(...zs.map(q=>q.x))-margen-.15,x1:Math.max(...zs.map(q=>q.x+q.w))+.15,abajo:-(Math.max(...zs.map(q=>q.z+q.d))-d/2+.2)*s,arriba:Math.max(d/2*s,...cajas.map(b=>b.alto*c-b.z*s))+.2}}
export function medida({x0,x1,abajo,arriba},tope=1/0){const w=x1-x0,h=arriba-abajo,k=Math.min(DETALLE,Math.sqrt(MAX/w/h),tope/Math.max(w,h));return[Math.floor(w*k),Math.floor(h*k)]}

export function crearFotoColumna({T,R,scene,cajas,lay,zona,repinta}){
  return n=>{const l=lay(),zs=l.zones.filter(q=>q.n===n),suyas=[],otras=[];for(const b of cajas.values())(zona(b.t)===n?suyas:otras).push(b);
    const m=marco({zs,d:l.d,margen:l.cols>1?l.lm:0,cajas:suyas.map(b=>({z:b.p.z-1,alto:b.p.y+b.v.h+1.6}))}),g=R.getContext(),[w,h]=medida(m,Math.min(g.getParameter(g.MAX_RENDERBUFFER_SIZE),g.getParameter(g.MAX_TEXTURE_SIZE)));
    const cam=new T.OrthographicCamera(m.x0,m.x1,m.arriba,m.abajo,1,260),antes=R.getSize(new T.Vector2()),pr=R.getPixelRatio(),c=document.createElement('canvas'),vistas=otras.filter(b=>b.v.g.visible);
    cam.position.set(0,Math.sin(INCLINA),Math.cos(INCLINA)).multiplyScalar(120);cam.lookAt(0,0,0);
    try{for(const b of vistas)b.v.g.visible=false;R.setPixelRatio(1);R.setSize(w,h,false);R.render(scene,cam);c.width=w;c.height=h;c.getContext('2d').drawImage(R.domElement,0,0)}
    finally{for(const b of vistas)b.v.g.visible=true;R.setSize(antes.x,antes.y,false);R.setPixelRatio(pr);repinta()}return c}}
