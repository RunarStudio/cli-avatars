// Cuánto lleva abierta una tarea y qué día se cerró: la marca discreta de su caja y de su tarjeta. Sin DOM: la prueba edad.test.js.
const dia=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5; // días de calendario: el cambio de hora no cuenta

// Hoy, la hora si la nota la dice; después, los días. Hecha, permanente o sin fecha: nada
export function edad(t,ahora=Date.now()){if(t.status==='done'||t.permanente==='1')return'';const d=new Date((t.created||'').slice(0,10)+'T00:00'),n=dia(new Date(ahora))-dia(d);
  return n===0?'Hoy'+(t.creada_hora?' '+t.creada_hora:''):n>0?n+(n===1?' día':' días'):''}
// Hoy, la hora si la nota la dice. Esta semana, que empieza en lunes, el día por su nombre; antes, con su fecha
export function cerrada(t,ahora=Date.now()){if(t.status!=='done'||!t.cierre)return'';const d=new Date(t.cierre),h=new Date(ahora),n=dia(h)-dia(d);
  if(!n&&!t.aprox&&/T/.test(t.cerrada||''))return'Hecho a las '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
  if(n<=(h.getDay()+6)%7)return(t.aprox?'Hecho hacia el ':'Hecho el ')+d.toLocaleDateString('es',{weekday:'long'});
  return(t.aprox?'hacia el ':'')+d.toLocaleDateString('es',{weekday:'short',day:'numeric',month:'short',...(d.getFullYear()!==h.getFullYear()&&{year:'numeric'})}).replace(/[.,]/g,'')}
export const marca=(t,ahora)=>edad(t,ahora)||cerrada(t,ahora);
export const htmlMarca=t=>{const s=marca(t);return s?`<span class="edad"${edad(t)?' title="Lo que lleva abierta"':''}>${s}</span>`:''};

// En la caja, sin fondo y en el primer hueco que quede sobre la banda, a la derecha (izq: a la izquierda) o al otro lado. Si no hay, no sale
export function sitio(ancho,alto,{x,der,techo,suelo,ocupa,izq}){for(let y=suelo-alto;y>=techo;y-=8)for(const a of izq?[x,der-ancho]:[der-ancho,x])if(a>=x&&!ocupa.some(([b,c,d,e])=>d>0&&a<b+d+16&&a+ancho>b-16&&y<c+e+8&&y+alto>c-8))return[a,y];return null}
export function dibujaMarca(g,t,{alto,tinta,letra,...hueco}){const s=marca(t);if(!s)return false;g.save();g.font=`600 ${Math.round(alto*.8)}px ${letra}`;const cal=edad(t)?alto*.95:0,p=sitio(g.measureText(s).width+cal,alto,hueco);
  if(p){const[x,y]=p,l=alto*.66,b=y+alto*.17;g.globalAlpha=.78;g.fillStyle=g.strokeStyle=tinta;g.fillText(s,x+cal,y+alto*.78);
    if(cal){g.lineWidth=alto*.08;g.beginPath();g.roundRect(x+2,b,l,l*.94,alto*.1);g.stroke();g.fillRect(x+2,b,l,l*.3);for(const k of[.27,.73])g.fillRect(x+2+l*k-alto*.04,b-alto*.12,alto*.08,alto*.16)}}
  g.restore();return!!p}
