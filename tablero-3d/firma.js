// Las firmas de una tarea en su columna. Quién la ha tenido lo dice el servidor (firmas.js).
export const cuando=ms=>{const d=new Date(ms);return d.toLocaleDateString('es',{day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()&&{year:'numeric'})})+', '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})};
const mismoDia=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString(),hora=ms=>new Date(ms).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});

export function crearFirma({esc,IA,dueño}){
  const FIN={soltada:()=>'la soltó',liberada:()=>'la liberó '+dueño(),caducada:()=>'caducó sin renovar',relevada:()=>'la cogió otro bot'};
  const como=(t,r)=>r.fin?FIN[r.como]():!r.viva?'no consta cuándo la soltó':t.status==='done'?'la tenía al pasar a «Hecho»':'la tiene';
  const fila=(t,r)=>`<li style="--c:${IA[r.ia]}"><b>${r.ia}</b>${r.bot?' · '+esc(r.bot):''} <span>${como(t,r)}</span><small>${r.aprox?'ya la tenía el ':r.fin?'':'desde el '}${cuando(r.desde)}${r.fin?' → '+(mismoDia(r.desde,r.fin)?hora:cuando)(r.fin):''}</small></li>`;
  // Lo último, arriba
  const historial=(t,abierto)=>t.firmas.length?`<details id="pfirmas"${abierto?' open':''}><summary>Historial de firmas <span>${t.firmas.length}</span></summary><ol>${[...t.firmas].reverse().map(r=>fila(t,r)).join('')}</ol></details>`:'';
  return{historial};
}
