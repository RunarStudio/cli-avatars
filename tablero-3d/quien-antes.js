// Quién más firmó una tarea: dos bots distintos el mismo día, y quién la tuvo justo antes que el de ahora. Sale de sus firmas. La prueba, quien-antes.test.js.
const llave=r=>r.ia+'|'+(r.bot||'').toLowerCase(),nombre=r=>r.ia+(r.bot&&r.bot!==r.ia?' · '+r.bot:'');
// Los bots con nombre que la firmaron entre ini y fin, si son dos o más
export function firmantes(t,ini,fin){const m=new Map();for(const r of t.firmas||[])if(r.bot&&r.desde>=ini&&r.desde<fin)m.set(llave(r),nombre(r));return m.size>1?[...m.values()]:[]}
// La última firma de otro antes de la de ahora. Una sin nombre de la misma IA puede ser la misma: no cuenta
export function anterior(t){const l=t.firmas||[],a=l.findLast(r=>r.viva)||l.at(-1);if(!a)return null;
  return l.slice(0,l.indexOf(a)).findLast(r=>r.ia!==a.ia||r.bot&&a.bot&&llave(r)!==llave(a))||null}
const hoy0=()=>new Date().setHours(0,0,0,0),lista=new Intl.ListFormat('es');
export function htmlFirmantes(t,esc){const l=firmantes(t,hoy0(),Infinity);return l.length?`<p class="m" id="pfirmantes">Hoy la han firmado ${l.length===2?'dos bots':l.length+' bots'}: ${esc(lista.format(l))}.</p>`:''}
export function htmlAnterior(t,{esc,cuando}){const r=anterior(t);return r?`<p class="m" id="pquien-antes">Antes la tuvo ${esc(nombre(r))}${r.fin?`, hasta el ${esc(cuando(r.fin))}`:''}.</p>`:''}
// En «Resumen del día»: una línea por tarea
export function htmlDosBots(tareas,ini,fin,esc){const l=tareas.map(t=>[t,firmantes(t,ini,fin)]).filter(([,b])=>b.length);
  return l.length?`<section id="dos-bots"><h3>Firmadas por más de un bot <small>${l.length}</small></h3><ul>${l.map(([t,b])=>`<li><button data-f="${esc(t.file)}"><b>${esc(t.title)}</b><span>${esc(lista.format(b))}</span></button></li>`).join('')}</ul></section>`:''}
