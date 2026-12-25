// Qué preguntas siguen abiertas: la única lista. De aquí salen la columna, la bandeja, el título de la pestaña y los avisos. Sin DOM: la prueba preguntas.test.js.
const SEMANA=7*864e5;
const palabras=s=>new Set(String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\d]+/gu));
// La misma pregunta dicha dos veces: las palabras de una están todas en la otra. Ante la duda son dos: mejor verla repetida que perderla
export function misma(a,b){const[x,y]=[palabras(a),palabras(b)].sort((a,b)=>a.size-b.size);return a===b||x.size>0&&(x.size>2||x.size===y.size)&&[...x].every(p=>y.has(p))}

export function crearPreguntas({open,estado,store}){
  let contestadas=store.get('contestadas',{}); // por chat: cuándo se le contestó desde aquí, y qué preguntaba
  globalThis.addEventListener?.('storage',e=>{if(e.key==='contestadas')contestadas=store.get('contestadas',{})});
  // Contestada desde aquí y el chat aún no ha dicho otra cosa. Una ventana de opciones solo se cierra en su chat
  const callada=c=>{const x=contestadas[c.id];return!c.dialogo&&!!x&&c.asks===x[1]&&(c.working||c.last<=x[0])};
  function contesta(id){const S=estado(),c=[...S.chats,...S.tasks.flatMap(open)].find(c=>c.id===id);if(!c||c.dialogo)return;
    contestadas=Object.fromEntries([...Object.entries(contestadas).filter(([,x])=>Date.now()-x[0]<SEMANA),[id,[Date.now(),c.asks]]]);store.set('contestadas',contestadas)}
  // Contestada desde el móvil: espera a que se le entregue (entregas.js)
  const guardada=(t,c)=>!c.dialogo&&t.entregas?.some(e=>e.para===c.id&&e.q&&(c.working||c.last<=(e.fin?.t||e.t))&&misma(e.q,c.asks));
  // Quien dejó la pregunta en la nota: su chat si solo puede ser uno
  function autor(t,{de,ia}){if(!ia||de!==ia)return ia==='Cursor'?ia:de;const l=open(t).filter(c=>c.ia===ia);return ia==='Cursor'?ia:l.length===1?l[0].id:l.length||ia==='Grok'?'':ia}
  // Las de una tarea, la más nueva primero. k la distingue en su tarea; ids, en todo el tablero
  function de(t){if(t.status==='done')return[];
    const l=open(t).filter(c=>c.asks&&!callada(c)&&!guardada(t,c)).map(c=>{const k=c.id+'|'+c.asks;return{k,ids:[k],de:c.id,ia:c.ia,t:c.dialogo?.t||c.last||0,texto:c.asks,ops:c.dialogo?.ops||[],dialogo:c.dialogo}});
    if(t.duda){const{texto,ia,ops}=t.duda,k='nota|'+ia+'|'+texto,n={k,ids:[t.file+'|'+k],de:autor(t,t.duda),ia,t:t.duda.t,texto,ops,nota:texto},i=l.findIndex(q=>q.ia===ia&&(!n.de||n.de===q.de)&&misma(q.texto,texto));
      if(i<0){const suya=l.find(q=>q.de===n.de);l.push({...n,orden:Math.max(n.t,suya&&!suya.dialogo?suya.t+1:0)})} // al acabar, el mismo chat suele repetirla con otras palabras: va antes la de la nota
      else{const[q]=l.splice(i,1);l.push({...n,ids:[...n.ids,...q.ids],de:q.de,t:Math.min(n.t||q.t,q.t||n.t),orden:Math.max(n.t,q.t),texto:q.texto.length>texto.length?q.texto:texto,...(q.dialogo&&{dialogo:q.dialogo,ops:q.ops})})}}
    return l.sort((a,b)=>(b.orden||b.t)-(a.orden||a.t))}
  // Un chat sin tarea, con la forma de una tarea
  const suelto=c=>({file:'chat|'+c.id,suelto:c,title:c.title,status:'active',chat:c,team:[]}),reciente=c=>Date.now()-(c.dialogo?.t||c.last)<SEMANA;
  const deSuelto=f=>{const S=estado(),c=f.startsWith('chat|')&&[...S.chats,...S.tasks.flatMap(open)].find(c=>'chat|'+c.id===f);return c?suelto(c):undefined};
  // Todas las del tablero, también las de tareas ocultas, y la que más espera primero. Un chat que está en dos tareas pregunta una vez
  function todas(){const S=estado(),ya=new Set();
    return[...S.tasks,...S.chats.filter(reciente).map(suelto)].flatMap(t=>de(t).map(q=>({...q,file:t.file,titulo:t.title}))).sort((a,b)=>!!b.nota-!!a.nota)
      .filter(q=>{const nueva=!q.ids.some(i=>ya.has(i));q.ids.forEach(i=>ya.add(i));return nueva}).sort((a,b)=>(a.t||1/0)-(b.t||1/0)||a.titulo.localeCompare(b.titulo,'es'))}
  return{de,todas,contesta,deSuelto,atrasadas:()=>estado().chats.filter(c=>c.asks&&!callada(c)&&!reciente(c)).length};
}

const RECORDAR=6e5;
// Cuáles han llegado desde la última mirada. Las de la primera ya estaban; una que falta un momento, porque no se pudo leer, no vuelve como nueva
export function crearNuevas(){
  let vistas=null; // id → cuándo se vio por última vez
  return{
    mira(l,ahora=Date.now()){const n=vistas?l.filter(q=>!q.ids.some(i=>vistas.has(i))):[];vistas??=new Map();for(const q of l)for(const i of q.ids)vistas.set(i,ahora);for(const[i,t]of vistas)if(ahora-t>RECORDAR)vistas.delete(i);return n},
    olvida(ids){for(const i of ids)vistas?.delete(i)},muda(pasa){if(vistas)pasa(vistas)}};
}
