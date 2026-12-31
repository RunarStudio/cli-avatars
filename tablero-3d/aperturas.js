// Cuándo abriste tú cada tarea en este navegador: la última vez, y las abiertas hoy que siguen igual. Lo apunta select(), en index.html. La prueba, aperturas.test.js.
const DIA=864e5,GUARDA=90*DIA,dia0=t=>new Date(t).setHours(0,0,0,0);
// d: { archivo: { u: la última, a: la de antes, p: la primera de ese día } }. Lo de hace más de 90 días se olvida
export function apunta(d,f,t){const x=d[f],hoy=x&&dia0(x.u)===dia0(t);return{...Object.fromEntries(Object.entries(d).filter(([,v])=>t-v.u<GUARDA)),[f]:{u:t,a:x?.u||0,p:hoy?x.p:t}}}
// La abriste hoy y no ha cambiado desde entonces
export const igual=(x,mtime,ahora=Date.now())=>!!x&&dia0(x.u)===dia0(ahora)&&mtime<=x.p;
export function cuandoFue(t,ahora=Date.now()){const m=Math.floor((ahora-t)/6e4),d=Math.round((dia0(ahora)-dia0(t))/DIA),h=new Date(t).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
  return m<1?'hace un momento':m<60?`hace ${m} min`:d<1?`hoy, ${h}`:d<2?`ayer, ${h}`:`el ${new Date(t).toLocaleDateString('es',{day:'numeric',month:'short'})}, ${h}`}
export function crearAbiertas({store}){
  let d=store.get('abiertas',{});const guarda=()=>store.set('abiertas',d);
  return{
    // Devuelve si es la primera vez hoy
    apunta(f){d=apunta(d,f,Date.now());guarda();return d[f].p===d[f].u},
    igual:t=>igual(d[t.file],t.mtime),frase:t=>d[t.file]?.a?`La abriste por última vez ${cuandoFue(d[t.file].a)}.`:'',
    muda(pasa){pasa(d);guarda()}}}
