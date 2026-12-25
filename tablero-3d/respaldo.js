// «Tus notas a salvo», en Ajustes: bajarlas todas en un ZIP.
import {bajar} from './bajar.js';
const $=s=>document.querySelector(s),cuantas=n=>n===1?'1 nota':n+' notas';
export function crearRespaldo({esc}){
  const di=h=>$('#zip-dice').innerHTML=h;
  async function descarga(){const b=$('#zip');b.disabled=true;di('Preparando el ZIP…');
    try{const r=await fetch('/api/exportar');if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'El tablero ha contestado '+r.status);
      const {n,sin,faltan}=JSON.parse(decodeURIComponent(r.headers.get('X-Notas'))),nombre=/filename="([^"]+)"/.exec(r.headers.get('Content-Disposition'))[1],f=new File([await r.blob()],nombre,{type:'application/zip'});
      const no=sin?` <b>No he podido leer ${cuantas(sin)}</b>: ${esc(faltan.join(', '))}${sin>faltan.length?'…':''}`:'';
      bajar(f,{hecho:()=>di(`Descargado con ${cuantas(n)}: ${nombre}.${no}`),lista:fn=>{di(`El ZIP está listo, con ${cuantas(n)}.${no} <button class="main">Compartir</button>`);$('#zip-dice button').onclick=fn}});
      if($('#zip-dice').textContent==='Preparando el ZIP…')di(`ZIP hecho, con ${cuantas(n)}.${no}`)
    }catch(e){di(e instanceof TypeError?'El tablero no responde. Mira si sigue abierto en tu PC.':esc(e.message))}finally{b.disabled=false}}
  return{html:`<section id="respaldo"><h3>Tus notas a salvo</h3><button id="zip" class="main">Descargar todas las notas</button><p class="pc" role="status" id="zip-dice">Un ZIP con todas las notas de la carpeta tal cual, también las archivadas.</p></section>`,
    lista(){$('#zip').onclick=descarga}};
}
