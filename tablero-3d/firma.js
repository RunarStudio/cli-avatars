// Las firmas de una tarea en su columna. Quién la ha tenido lo dice el servidor (firmas.js).
export const cuando=ms=>{const d=new Date(ms);return d.toLocaleDateString('es',{day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()&&{year:'numeric'})})+', '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})};
const mismoDia=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString(),hora=ms=>new Date(ms).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});

export function hace(ms,ahora=Date.now()){const m=Math.max(0,Math.floor((ahora-ms)/6e4)),h=Math.floor(m/60),d=Math.floor(h/24);
  return'hace '+(m<1?'menos de 1 min':h<1?m+' min':d<1?h+' h'+(m%60?` ${m%60} min`:''):d+(d>1?' días':' día')+(h%24?` ${h%24} h`:''))}
// Lo que se sabe de quien la tiene ahora. en: '' la principal, o su sitio en el equipo
export function lleva(t,en,ahora){const r=t.status!=='done'&&t.firmas.find(r=>r.viva&&r.en===en);if(!r)return'';
  const q=r.sola?'firmada '+hace(r.desde,ahora):r.aprox?hace(r.desde,ahora).replace('hace','cogida hace al menos'):'cogida '+hace(r.desde,ahora);return!en&&r.bot?r.bot+' · '+q:q[0].toUpperCase()+q.slice(1)}

export function crearFirma({esc,IA,dueño,tarea}){
  const FIN={soltada:()=>'la soltó',liberada:()=>'liberada por '+dueño(),caducada:()=>'caducó sin renovar',relevada:()=>'relevada por otro bot'};
  const como=(t,r)=>r.fin?FIN[r.como]():!r.viva?'no consta cuándo la soltó':t.status==='done'?'la tenía al pasar a «Hecho»':'la tiene';
  const fila=(t,r)=>`<li style="--c:${IA[r.ia]}"><b>${r.ia}</b>${r.bot?' · '+esc(r.bot):''} <span>${como(t,r)}</span><small>${r.aprox?'ya la tenía el ':r.fin?'':'desde el '}${cuando(r.desde)}${r.fin?' → '+(mismoDia(r.desde,r.fin)?hora:cuando)(r.fin):''}</small></li>`;
  // Lo último, arriba
  const historial=(t,abierto)=>t.firmas.length?`<details id="pfirmas"${abierto?' open':''}><summary>Historial de firmas <span>${t.firmas.length}</span></summary><ol>${[...t.firmas].reverse().map(r=>fila(t,r)).join('')}</ol></details>`:'';
  // Bajo cada IA de «Quién la trabaja». Cuenta sola: cambia el texto y no repinta la columna
  const linea=(t,en)=>`<p class="pfirma" data-en="${esc(en)}">${esc(lleva(t,en))}</p>`;
  function cuenta(){const t=tarea();if(t)for(const e of document.querySelectorAll('.pfirma')){const s=lleva(t,e.dataset.en);if(e.textContent!==s)e.textContent=s}}
  setInterval(cuenta,1e4);
  return{historial,linea,cuenta};
}
