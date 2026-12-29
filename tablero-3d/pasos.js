// Los pasos de una tarea sin abrirla: un toque en el «3/5» de su caja, o de su tarjeta en la lista, los saca ahí mismo para marcarlos.
// Se guardan como en la nota abierta: con tick() de index.html, que mira que no haya cambiado fuera y deja Deshacer.
import {ITEM,vallas} from './casillas.js';
// Cada paso con su línea en la nota y su texto, que puede seguir en las de abajo
export function pasosDe(body){const L=body.split(/\r?\n/),V=vallas(L),out=[];
  L.forEach((l,n)=>{const m=!V[n]&&ITEM.exec(l);if(!m?.[3])return;let texto=m[4];for(let i=n+1;i<L.length&&!V[i]&&/^\s{2,}\S/.test(L[i])&&!ITEM.test(L[i]);i++)texto+=' '+L[i].trim();out.push({n,hecho:m[3]!==' ',texto,nivel:Math.min(3,m[1].replace(/\t/g,'  ').length>>1)})});return out}
// ¿Cae (x, y) en ese rectángulo? Con el dedo crece hasta 44 px, pero deja media caja para abrir la tarea; en una tan pequeña que no se lee, nada
export function acierta(r,x,y,dedo,caja){if(dedo&&caja<64)return false;const m=(a,b)=>dedo?Math.max(0,Math.min(44,caja/2)-(b-a))/2:4,h=m(r.left,r.right),v=m(r.top,r.bottom);return x>=r.left-h&&x<=r.right+h&&y>=r.top-v&&y<=r.bottom+v}

export function crearPasos({T,cv,cam,ancho,fondo,tarea,tick,plano,abreTarea,esc}){
  const donde=new Map(),el=document.createElement('div');el.id='pasos';el.hidden=true;el.setAttribute('role','dialog');document.body.append(el);
  let file='',ancla,vino,visto,recien='',guarda=false;
  // Dónde está en la pantalla el «3/5» que se dibujó en la cara de la caja
  function sitio(b){const q=donde.get(b.t.file);if(!q||b.v.losa)return;const c=cv.getBoundingClientRect(),X=[],Y=[];
    for(const x of[q.x,q.x+q.w])for(const y of[q.y,q.y+104]){const p=b.v.top.localToWorld(new T.Vector3((x/1024-.5)*ancho,0,(y/640-.5)*fondo)).project(cam);X.push(c.left+(p.x+1)/2*c.width);Y.push(c.top+(1-p.y)/2*c.height)}
    return{left:Math.min(...X),right:Math.max(...X),top:Math.min(...Y),bottom:Math.max(...Y),caja:(Math.max(...X)-Math.min(...X))*1024/q.w}}
  const en=(b,e)=>{const r=sitio(b);return r&&acierta(r,e.clientX,e.clientY,e.pointerType==='touch',r.caja)&&r};
  function cierra(){if(el.hidden)return false;el.hidden=true;if(el.contains(document.activeElement))vino?.isConnected?vino.focus():document.activeElement.blur();file='';return true}
  function coloca(){const w=el.offsetWidth,h=el.offsetHeight,abajo=ancla.bottom+8;el.style.left=Math.max(8,Math.min(ancla.left-12,innerWidth-w-8))+'px';el.style.top=Math.max(8,abajo+h>innerHeight-8&&ancla.top-h-8>=8?ancla.top-h-8:Math.min(abajo,innerHeight-h-8))+'px'}
  function pinta(){const t=tarea(file),l=t?pasosDe(t.body):[];if(!l.length)return cierra();if(visto===t.title+'\n'+t.body)return;visto=t.title+'\n'+t.body;const foco=el.contains(document.activeElement)&&document.activeElement.dataset.l,y=el.querySelector('ul')?.scrollTop;
    el.setAttribute('aria-label','Pasos de '+t.title);el.innerHTML=`<p><b>${esc(t.title)}</b><span>${l.filter(p=>p.hecho).length}/${l.length}</span></p><ul>${l.map(p=>`<li style="--n:${p.nivel}"><button class="ck" role="checkbox" aria-checked="${p.hecho}" data-l="${p.n}"><i>${p.hecho?'☑':'☐'}</i><span>${plano(p.texto)||'Sin texto'}</span></button></li>`).join('')}</ul><button data-ir>Abrir la tarea</button>`;
    if(y)el.querySelector('ul').scrollTop=y;if(foco)el.querySelector(`[data-l="${foco}"]`)?.focus({preventScroll:true})}
  function abre(f,r,de){if(recien===f){recien='';return}file=f;ancla=r;vino=de;visto='';el.hidden=false;pinta();if(el.hidden)return;coloca();el.querySelector('.ck').focus({preventScroll:true})}
  el.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if('ir'in b.dataset){const f=file;cierra();return abreTarea(f)}
    if(guarda)return;guarda=true;try{await tick(file,+b.dataset.l,tarea(file).body)}finally{guarda=false}if(!el.hidden)pinta()};
  addEventListener('pointerdown',e=>{if(el.contains(e.target))return;recien=file;cierra()},true);
  addEventListener('wheel',e=>{if(!el.contains(e.target))cierra()},{passive:true,capture:true});addEventListener('resize',cierra);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&cierra())e.stopImmediatePropagation()},true);
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-pasos]');if(b)abre(b.closest('.tar').dataset.f,b.getBoundingClientRect(),b)});
  return{en,abre,mira(){if(!el.hidden)pinta()},
    // face() dice dónde lo dibujó; sin pasos, w es 0
    apunta(f,x,y,w){if(w)donde.set(f,{x,y,w});else donde.delete(f)},
    muda(pasa,c){pasa(donde);file=c(file)}};
}
