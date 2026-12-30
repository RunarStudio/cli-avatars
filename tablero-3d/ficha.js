// La ficha de una tarea: extracto, archivos e IAs para la lista y el resumen, sin DOM. La prueba ficha.test.js.
import {hace} from './firma.js';

const recorta=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
const llano=s=>String(s||'').replace(/^---[\s\S]*?---\s*/,'').replace(/^#.*$/m,'').replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#*_`>~]/g,'').replace(/^\s*[-*+]\s+/gm,'').replace(/\s+/g,' ').trim();

// Lo que se lee de un vistazo: el siguiente paso, o un trozo de la nota
export function extracto(t,n=160){const paso=(t?.next||'').trim();return recorta(paso||llano(t?.body),n)}

const corto=c=>{const m=/^adjuntos\/\d{4}-(\d\d)-(\d\d)-(\d\d)(\d\d)\d\d-\w{6}\.(\w+)$/.exec(c||'');return m?`${/m4a|webm/.test(m[5])?'Voz':'Foto'} ${+m[2]}/${+m[1]} ${m[3]}:${m[4]}`:/^adjuntos\/([^/\\]+)\.md$/i.exec(c||'')?.[1]};
export function nombreArchivo(x){return corto(x?.cita)||x?.nombre||x?.cita||''}

// Pastillas cortas y cuántos hay, para la lista y el resumen
export function archivosDe(t,max=4){const l=t?.archivos||[],chips=l.slice(0,max).map(x=>({id:x.id,l:nombreArchivo(x),tipo:x.tipo||'texto',estado:x.estado||'ok',cita:x.cita||''}));
  return{n:l.length,chips,mas:Math.max(0,l.length-chips.length)}}

const ms=x=>{if(!x)return 0;const n=typeof x==='number'?x:+new Date(x);return n>0?n:0};

// Quién ha trabajado en la tarea y cuándo, la más reciente primero
export function iasDe(t,ahora=Date.now()){
  const m=new Map(),pon=(ia,cuando,extra={})=>{if(!ia)return;const t0=ms(cuando),a=m.get(ia);if(!a||t0>(a.ms||0))m.set(ia,{ia,ms:t0,hace:t0?hace(t0,ahora):'',bot:extra.bot||a?.bot||'',titulo:extra.titulo||a?.titulo||''});else if(extra.bot&&!a.bot)a.bot=extra.bot};
  if(t?.ia)pon(t.ia,t.ia_desde||t.chat?.last,{bot:t.ia_bot,titulo:t.chat?.title});
  if(t?.chat?.ia)pon(t.chat.ia,t.chat.last,{titulo:t.chat.title});
  for(const c of t?.team||[])pon(c.ia,c.last,{titulo:c.title});
  for(const r of t?.firmas||[])pon(r.ia,r.fin||r.desde,{bot:r.bot});
  return[...m.values()].sort((a,b)=>(b.ms||0)-(a.ms||0));
}

export function claveDe(t,{zona,prioridad,vence,dia}={}){
  const z=zona||'',p=prioridad||t?.priority||'';
  return{zona:z,prioridad:p,vence:!!vence,due:t?.due||'',dia:t?.due&&dia?dia(t.due):t?.due||'',toca:t?.toca||'',status:t?.status||'',etiquetas:(t?.etiquetas||'').split('|').map(e=>e.trim()).filter(Boolean)};
}

// Pestaña y modo de la columna. Lo guarda index.html; muda() lo pasa al renombrar
export function crearFicha(){
  let tab='resumen',edita='';
  const FORM=/^#(psube|psitio|pzone|pprio|pdue|ptoca|pnext|pcopia|pnfuera|petis|peti|pespera|pesp|pquien|pmas|pmasb|pinvoca|prefs|pref|prefg|pnueva2|pfoto2|pver|pedit|pnota|pcreada|porg|pproy|precordar)/;
  return{
    get tab(){return tab},get edita(){return edita},
    lee:f=>edita!==f,
    ponTab(t){tab=t==='historial'?'historial':'resumen'},
    ponEdita(f){edita=f||'';if(f)tab='resumen'},
    olvida(){tab='resumen';edita=''},
    muda(c){if(edita)edita=c(edita)},
    paraNovedad(en,file){if(!/^#p/.test(en||''))return;if(en==='#pfirmas'||en==='#pav'||en==='#pversiones'||en==='#pavm'||en==='#plinea-tiempo'){tab='historial';edita=''}else{tab='resumen';edita=FORM.test(en)?file||edita:''}},
  };
}
