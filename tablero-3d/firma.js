// Las firmas de una tarea en su columna. Quién la ha tenido lo dice el servidor (firmas.js).
const dia=d=>d.toLocaleDateString('es',{day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()&&{year:'numeric'})});
export const cuando=ms=>{const d=new Date(ms);return dia(d)+', '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})};
const mismoDia=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString(),hora=ms=>new Date(ms).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});

// Quién creó la tarea, qué día y a qué hora, si la nota la dice. Sin fecha, nada
export function creada(t){const d=new Date(t.created.slice(0,10)+'T00:00');return isNaN(d)?'':`Creada${t.creada_por&&' por '+t.creada_por} el ${dia(d)}${t.creada_hora?', '+t.creada_hora:''}.`}
export function hace(ms,ahora=Date.now()){const m=Math.max(0,Math.floor((ahora-ms)/6e4)),h=Math.floor(m/60),d=Math.floor(h/24);
  return'hace '+(m<1?'menos de 1 min':h<1?m+' min':d<1?h+' h'+(m%60?` ${m%60} min`:''):d+(d>1?' días':' día')+(h%24?` ${h%24} h`:''))}
// Lo que se sabe de quien la tiene ahora. en: '' la principal, o su sitio en el equipo
export function lleva(t,en,ahora){const r=viva(t,en);if(!r)return'';
  const q=r.sola?'firmada '+hace(r.desde,ahora):r.aprox?hace(r.desde,ahora).replace('hace','cogida hace al menos'):'cogida '+hace(r.desde,ahora);return!en&&r.bot?r.bot+' · '+q:q[0].toUpperCase()+q.slice(1)}

// La firma, según su hora: a punto de caducar, caducada, o nada que decir
export const AVISO=30*6e4;
export const estado=(ms,limite,ahora=Date.now())=>{const q=ms+limite-ahora;return q<=0?'caducada':q<=AVISO?'pronto':''};
const viva=(t,en)=>t.status!=='done'&&t.firmas.find(r=>r.viva&&r.en===en);
// En la caja: al principio de la banda de quien firma, un cuadro de color con un reloj, para verlo de lejos
export function dibujaReloj(g,e,x,y,w,h){const mal=e==='caducada',r=w*.33;g.save();g.fillStyle=mal?'#c8102e':'#ffe03a';g.fillRect(x,y,w,h);g.translate(x+w/2,y+h/2);g.lineCap='round';g.lineWidth=r*.28;g.strokeStyle=mal?'#fff':'#1a0c20';g.beginPath();g.arc(0,0,r,0,7);g.moveTo(0,-r*.52);g.lineTo(0,0);g.lineTo(r*.42,r*.22);g.stroke();g.restore()}

const renovada=r=>r?.veces?`renovada ${r.veces} ${r.veces===1?'vez':'veces'}`:'';
export function crearFirma({esc,IA,dueño,tarea,limite,aparte,post,apila,say}){
  const de=(t,en)=>{const r=viva(t,en);return r?estado(r.firma,limite()):''},peor=(t,l)=>{const e=l.map(en=>de(t,en));return e.includes('caducada')?'caducada':e.includes('pronto')?'pronto':''};
  const FIN={soltada:()=>'la soltó',liberada:()=>'liberada por '+dueño(),caducada:()=>'caducó sin renovar',relevada:()=>'relevada por otro bot'};
  const como=(t,r)=>r.fin?FIN[r.como]():!r.viva?'no consta cuándo la soltó':t.status==='done'?'la tenía al pasar a «Hecho»':'la tiene';
  const fila=(t,r)=>`<li style="--c:${IA[r.ia]}"><b>${r.ia}</b>${r.bot?' · '+esc(r.bot):''} <span>${como(t,r)}</span><small>${renovada(r)&&renovada(r)+' · '}${r.aprox?'ya la tenía el ':r.fin?'':'desde el '}${cuando(r.desde)}${r.fin?' → '+(mismoDia(r.desde,r.fin)?hora:cuando)(r.fin):''}</small></li>`;
  // Lo último, arriba
  const historial=(t,abierto)=>t.firmas.length?`<details id="pfirmas"${abierto?' open':''}><summary>Historial de firmas <span>${t.firmas.length}</span></summary><ol>${[...t.firmas].reverse().map(r=>fila(t,r)).join('')}</ol></details>`:'';
  // Bajo cada IA de «Quién la trabaja». Cuenta sola: cambia el texto y no repinta la columna
  const frase=(t,en)=>{const e=de(t,en),q=e&&viva(t,en).firma+limite();return lleva(t,en)+(renovada(viva(t,en))&&', '+renovada(viva(t,en)))+(e==='pronto'?`. La firma caduca en ${Math.ceil((q-Date.now())/6e4)} min`:e?'. La firma caducó '+hace(q):'')};
  const linea=(t,en)=>`<div class="pfirma" data-en="${esc(en)}" data-e="${de(t,en)}"><span>${esc(frase(t,en))}</span><div class="row"><button data-firma="renovar">Renovar</button><button data-firma="liberar">Liberar</button></div></div>`;
  function cuenta(){const t=tarea();if(t)for(const e of document.querySelectorAll('.pfirma')){const s=frase(t,e.dataset.en),q=e.firstChild;e.dataset.e=de(t,e.dataset.en);if(q.textContent!==s)q.textContent=s}}
  setInterval(cuenta,1e4);
  // Solo la firma que se ve; si ya es otra, el servidor no la toca. La IA no se entera, y se dice
  async function pulsa(e){const b=e.target.closest('[data-firma]'),t=b&&tarea(),en=b?.closest('.pfirma').dataset.en,r=t&&viva(t,en);if(!r)return;b.blur();const que=b.dataset.firma;
    try{const{prev}=await aparte(()=>post('/api/firma',{file:t.file,en,hora:r.firma,que}));apila({file:t.file,set:prev});
      say(que==='renovar'?`Firma renovada: vale otras ${limite()/36e5} h. ${r.ia} no lo sabe.`:`Firma liberada: otra IA puede coger la tarea. ${r.ia} sigue en ella y no lo sabe; si aún trabaja, díselo.`,[],9000)}
    catch(x){say('No se cambió: '+x.message+'.')}}
  // Al pasar por encima de la caja
  const aviso=t=>t.firmas.filter(r=>r.viva&&de(t,r.en)).map(r=>`<br>${r.ia}: firma ${de(t,r.en)==='pronto'?'a punto de caducar':'caducada'}`).join('');
  return{historial,linea,cuenta,pulsa,de,peor,aviso,vence:t=>peor(t,t.firmas.filter(r=>r.viva).map(r=>r.en))};
}
