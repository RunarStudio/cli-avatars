// La ayuda de tarea.js dentro de «Ajustes». Sale de su propia cabecera (/api/ayuda), así que no se queda vieja.
import {copiaTexto} from './seguimiento.js';
const $=s=>document.querySelector(s);
export const ayudaTarea={html:'<section id="ayuda-tarea"><h3>Órdenes de tarea.js</h3><details><summary>Ver la ayuda</summary><div class="row"><button>Copiar</button></div><pre tabindex="0">Cargando…</pre></details><p class="pc">Lo que usan tus IAs para firmar, preguntar y soltar tareas.</p></section>',
  lista(){const d=$('#ayuda-tarea details'),p=d.querySelector('pre'),b=d.querySelector('button');let t='';b.disabled=true;
    d.ontoggle=async()=>{if(!d.open||t)return;try{const r=await fetch('/api/ayuda');if(!r.ok)throw 0;t=(await r.json()).texto;p.textContent=t;b.disabled=false}catch{p.textContent='No he podido leerla. Cierra y vuelve a abrir.'}};
    b.onclick=async()=>{b.textContent=await copiaTexto(t)?'Copiado ✓':'No me deja copiar';setTimeout(()=>b.textContent='Copiar',2500)}}};
document.head.insertAdjacentHTML('beforeend','<style>#ayuda-tarea summary{cursor:pointer;min-height:44px;display:flex;align-items:center}#ayuda-tarea pre{margin:8px 0 0;padding:12px;border-radius:9px;background:var(--bg);color:var(--ink);font:13px/1.55 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}</style>');
