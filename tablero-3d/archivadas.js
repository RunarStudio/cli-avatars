// El archivo: las tareas hechas que ya no ocupan sitio. Siguen en su nota, en la misma carpeta; aquí se guardan y se recuperan.
import {telefono} from './movil.js';
const DIA=864e5,TOPE=100;
export const archivada=t=>t.status==='done'&&!!t.archivada;

export function crearArchivadas({esc,store,tareas,tarea,cumple,filtrando,write,post,aparte,apila,say,deshace,select,reabre,conTexto,vista}){
  let dias=store.get('archivar',14);
  const n=(x,una,varias)=>x+' '+(x===1?una:varias),dia=ms=>{const d=new Date(ms);return d.toLocaleDateString('es',{day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()&&{year:'numeric'})})};
  const hechas=()=>tareas().filter(t=>t.status==='done'&&!t.archivada&&!t.fijada),viejas=()=>hechas().filter(t=>Date.now()-t.cierre>dias*DIA),guardadas=()=>tareas().filter(archivada).sort((a,b)=>b.cierre-a.cierre);
  const rotulo=v=>v?'Archivar '+v:'Ninguna';
  function html(){const v=viejas().length,todas=guardadas(),l=todas.filter(cumple),f=filtrando();
    return`<h3>Archivar las cerradas</h3><div class="viejas"><label>Hace más de <input type="number" data-k="dias" min="0" max="3650" inputmode="numeric" value="${dias}"> días</label><button data-k="viejas"${v?'':' disabled'}>${rotulo(v)}</button></div>
<h3>Archivadas · ${f&&todas.length?l.length+' de '+todas.length:todas.length}</h3>${todas.length?'':'<p>Aquí van las tareas hechas que archives. Salen del tablero y no se borra nada.</p>'}${f&&todas.length?'<p>Las que cumplen los filtros puestos.</p>':''}
<ul>${l.slice(0,TOPE).map(t=>`<li><button class="nom" data-k="ver ${esc(t.file)}" data-ver="${esc(t.file)}">${esc(t.title)}<small>${t.aprox?'Cerrada hacia el':'Cerrada el'} ${dia(t.cierre)}</small></button><button data-saca="${esc(t.file)}" aria-label="Desarchivar «${esc(t.title)}»">Desarchivar</button><button data-reabre="${esc(t.file)}" aria-label="Reabrir «${esc(t.title)}»">Reabrir</button></li>`).join('')}</ul>${l.length>TOPE?`<p>Y ${l.length-TOPE} más. Usa la búsqueda para encontrarlas.</p>`:''}`}
  const verlas=()=>vista.abre(true,'mi-archivo');
  async function archiva(t){const f=t.file;if(!await write(t,{archivada:'1'}))return;const queda=conTexto(f);if(!queda)select(null);
    say('Archivada. '+(queda?'Sigue a la vista mientras tenga texto a medias.':'La encuentras en «Vista».'),[['Ver el archivo',verlas]],7000)}
  async function desarchiva(t){if(await write(t,{archivada:''}))say(`«${t.title}» vuelve a «Hecho».`,[],5000)}
  async function todas(){const l=viejas();if(!l.length)return;try{const r=await aparte(()=>post('/api/archivar',{files:l.map(t=>t.file)}));if(r.files.length)apila({lote:{files:r.files,quita:r.sello}});
    say(n(r.files.length,'tarea archivada','tareas archivadas')+'.'+(r.sin?` En ${n(r.sin,'nota','notas')} no se pudo.`:''),r.files.length?[['Deshacer',deshace]]:[])}catch(e){say('No se archivaron: '+e.message+'.')}}
  async function devuelve(lote){const r=await aparte(()=>post('/api/archivar',lote));say(n(r.files.length,'tarea vuelve','tareas vuelven')+' a «Hecho».'+(r.sin?` En ${n(r.sin,'nota','notas')} no se pudo.`:''),[],5000)}
  function clic(b){const d=b.dataset,t=tarea(d.ver||d.saca||d.reabre);if(d.k==='viejas')return todas();if(!t)return;if(d.ver){if(telefono())vista.cierra();select(t.file)}else if(d.saca)desarchiva(t);else reabre(t)}
  function escribe(e,s){const v=Math.floor(+e.value);if(e.value===''||!(v>=0))return;dias=Math.min(v,3650);store.set('archivar',dias);const x=viejas().length,b=s.querySelector('[data-k=viejas]');b.disabled=!x;b.textContent=rotulo(x)}
  vista.suma('mi-archivo',{html,clic,escribe});
  return{archiva,desarchiva,devuelve,verlas,guardadas};
}
