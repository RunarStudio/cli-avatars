// Doble toque en el nombre de una columna: la cámara se acerca a ella y, con otro, vuelve a donde estaba. Un toque suelto ahí no pica el suelo.
export const DOBLE=360,CERCA=30; // ms y píxeles entre los dos toques
// l: [{n,x0,x1,z}], el texto de cada rótulo en el suelo. holgura: lo que se perdona alrededor
export const bajo=(l,p,holgura=0)=>p&&l.find(c=>p.x>=c.x0-holgura&&p.x<=c.x1+holgura&&Math.abs(p.z-c.z)<=.5+holgura)?.n||'';
// acerca(n) mueve la cámara; donde() dice dónde está; repon(v) la devuelve; uno() es lo que hace un toque suelto
export function crearCartel({acerca,donde,repon,uno}){
  let primero=null,reloj=0,ida=null;const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  return{toca(n,{x,y,t}){clearTimeout(reloj);const p=primero;
    if(!p||p.n!==n||t-p.t>DOBLE||Math.hypot(x-p.x,y-p.y)>CERCA){primero={n,x,y,t};reloj=setTimeout(uno,DOBLE);return}
    primero=null;
    // Si entretanto la movió el dueño, ese doble toque acerca otra vez
    if(ida?.n===n&&igual(donde(),ida.alli)){const v=ida.antes;ida=null;return repon(v)}
    const antes=ida&&igual(donde(),ida.alli)?ida.antes:donde();acerca(n);ida={n,antes,alli:donde()}}}}
