// «Tocadas»: los filtros por cuándo cambió la nota de una tarea, en «Vista». El día es el de este aparato y la semana empieza en lunes.
const CUANDO=[['hoy','Hoy','tocadas hoy'],['ayer','Ayer','tocadas ayer'],['semana','Esta semana','tocadas esta semana']];
export function tocada(ms,cuando,ahora=new Date()){if(!ms)return false;const dia=n=>+new Date(ahora.getFullYear(),ahora.getMonth(),ahora.getDate()-n);
  return cuando==='hoy'?ms>=dia(0):cuando==='ayer'?ms>=dia(1)&&ms<dia(0):ms>=dia((ahora.getDay()+6)%7)}
export function crearTocadas({FIL,vista,filtros,vistas}){
  for(const[c,,dice]of CUANDO)FIL['tocada-'+c]=[dice,t=>tocada(t.mtime,c),'tocada'];
  vista.suma('mi-tocadas',{html:()=>`<h3>Tocadas</h3><div class="etis">${CUANDO.map(([c,rotulo])=>{const k='tocada-'+c,n=vistas().filter(FIL[k][1]).length,si=filtros().tiene(k);return`<button data-k="${k}" aria-pressed="${si}"${n||si?'':' disabled'}>${rotulo} <b>${n}</b></button>`}).join('')}</div>`,clic:b=>filtros().pulsa(b.dataset.k)})}
