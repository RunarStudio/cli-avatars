// «Tus notas a salvo», en Ajustes: bajarlas todas en un ZIP y cómo van las copias automáticas.
import {bajar} from './bajar.js';
import {hora} from './anteriores.js';
const $=s=>document.querySelector(s),cuantas=(n,a)=>(n===1?'1 nota':n+' notas')+(a?a===1?' y 1 adjunto':` y ${a} adjuntos`:'');
export function crearRespaldo({esc}){
  const peso=b=>b<1e6?Math.ceil(b/1e3)+' KB':(b/1e6).toFixed(1).replace('.',',')+' MB';
  const di=h=>$('#zip-dice').innerHTML=h;
  async function descarga(){const b=$('#zip');b.disabled=true;di('Preparando el ZIP…');
    try{const r=await fetch('/api/exportar');if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'El tablero ha contestado '+r.status);
      const {n,adjuntos,sin,faltan}=JSON.parse(decodeURIComponent(r.headers.get('X-Notas'))),nombre=/filename="([^"]+)"/.exec(r.headers.get('Content-Disposition'))[1],f=new File([await r.blob()],nombre,{type:'application/zip'});
      const no=sin?` <b>No he podido leer ${cuantas(sin)}</b>: ${esc(faltan.join(', '))}${sin>faltan.length?'…':''}`:'';
      bajar(f,{hecho:()=>di(`Descargado con ${cuantas(n,adjuntos)}: ${nombre}.${no}`),lista:fn=>{di(`El ZIP está listo, con ${cuantas(n,adjuntos)}.${no} <button class="main">Compartir</button>`);$('#zip-dice button').onclick=fn}});
      if($('#zip-dice').textContent==='Preparando el ZIP…')di(`ZIP hecho, con ${cuantas(n,adjuntos)}.${no}`)
    }catch(e){di(e instanceof TypeError?'El tablero no responde. Mira si sigue abierto en tu PC.':esc(e.message))}finally{b.disabled=false}}
  async function mira(){const e=$('#copias');
    try{const r=await fetch('/api/respaldo'),{dir,aviso,versiones,copias:c}=await r.json();if(!r.ok)return;
      e.innerHTML=[c.error&&`<b>${esc(c.error)}.</b>`,c.faltan.length?`<b>En la última no están</b>, porque no se dejan leer: ${esc(c.faltan.slice(0,5).join(', '))}${c.faltan.length>5?'…':''}.`:'',c.n?`La última, ${hora(c.fecha)}, con ${cuantas(c.notas)}. Hay ${c.n}, ${peso(c.bytes)} en total.`:'Aún no hay ninguna.','Se hace una al abrir el tablero y, si algo cambió, otra cada hora. <b>No llevan las fotos</b>: esas, solo en el ZIP de arriba.',aviso&&esc(aviso)+'.',versiones&&`<b>${esc(versiones)}.</b>`,dir&&`Están en tu PC: <code>${esc(dir)}</code>`].filter(Boolean).join(' ');
    }catch{e.textContent='El tablero no responde.'}}
  return{html:`<section id="respaldo"><h3>Tus notas a salvo</h3><button id="zip" class="main">Descargar todas las notas</button><p class="pc" role="status" id="zip-dice">Un ZIP con todas las notas de la carpeta tal cual, también las archivadas, y lo de «adjuntos»: notas aparte y fotos. Las versiones anteriores y la papelera no van dentro.</p><h4>Copias automáticas</h4><p class="pc" id="copias"></p></section>`,
    lista(){$('#zip').onclick=descarga},alAbrir:mira};
}
