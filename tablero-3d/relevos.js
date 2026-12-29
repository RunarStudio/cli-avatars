// Los chats nuevos abiertos desde aquí que aún no están vinculados a su tarea. Puede haber varios, y se ofrecen de uno en uno.
const HORA=36e5,RATO=4000;
export function crearRelevos({store,estado,tarea,say,viendo,vincula,suma,quieto}){
  const g=store.get('relevo',null);let l=[g].flat().filter(p=>p?.file),dicho=null,contestado=0; // antes se guardaba uno solo, sin lista
  const guarda=()=>store.set('relevo',l),quita=p=>{l=l.filter(x=>x!==p);guarda()};
  const pon=(file,ia,join)=>{l=[...l.filter(p=>p.file!==file||p.ia!==ia),{file,ia,at:Date.now(),...(join&&{join:1})}];guarda()};
  const puesto=c=>estado().tasks.some(t=>t.chat?.id===c.id||t.team.some(m=>m.id===c.id));
  function mira(){if(!l.length||quieto())return;
    const n=l.filter(p=>tarea(p.file)&&Date.now()-p.at<=HORA),v=viendo();if(n.length<l.length){l=n;guarda()}
    if(v&&Date.now()-contestado<RATO)return;
    if(dicho){if(v===dicho.texto)return;if(v){dicho.tapado=1;return}if(dicho.tapado)dicho.p.shown='';dicho=null} // otro aviso la tapó: vuelve cuando se vaya
    for(const p of l){const c=estado().chats.filter(c=>c.ia===(p.ia||'Claude')&&c.created>p.at&&!p.no?.includes(c.id)&&!puesto(c)).sort((a,b)=>a.created-b.created)[0];if(!c||p.shown===c.id)continue;
      p.shown=c.id;const texto=`Chat nuevo detectado: «${c.title}». ¿Es el de «${tarea(p.file).title}»?`,ya=()=>{dicho=null;contestado=Date.now()};dicho={p,texto};
      return say(texto,[['Vincular',()=>{const t=tarea(p.file);ya();quita(p);if(t)(p.join?suma:vincula)(t,c)},1],['No',()=>{ya();(p.no??=[]).push(c.id);guarda();mira()}]],60000)}}
  return{pon,mira,muda(c){for(const p of l)p.file=c(p.file);guarda()}};
}
