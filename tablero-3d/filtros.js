// Los filtros y la búsqueda: qué tareas cumplen todo lo que está puesto, y el aviso que lo cuenta. Qué mira cada filtro lo dice FIL, en index.html.
const $=s=>document.querySelector(s);
// Sin tildes, pero la ñ sigue siendo ñ
export const llano=s=>s.normalize('NFD').replace(/[\u0300-\u0302\u0308]/g,'').toLowerCase();

export function crearFiltros({FIL,IA,tareas,archivo,verArchivo,pausadas,verPausadas,etiquetas,repinta,despierta}){
  $('#ias').insertAdjacentHTML('afterend','<div id="filtrado" hidden><span role="status"></span><button id="enpausadas" hidden></button><button id="enarchivo" hidden></button><button>Quitar todo</button></div>');
  const el=$('#filtrado'),puestos=new Set();let fuera=new Set(),dicho='';
  // Los de un mismo grupo (el tercer dato de FIL) se quitan unos a otros
  const suma=f=>{const g=FIL[f][2];if(g)for(const x of puestos)if(FIL[x][2]===g)puestos.delete(x);puestos.add(f)};
  const busca=()=>llano($('#q').value.trim());
  // El texto de cada tarea, con su nota, se prepara una vez por cambio de datos
  let textos=new Map();const texto=t=>textos.get(t.file)??(textos.set(t.file,llano([t.title,...(t.antes||[]),t.next,t.toca,t.proyecto,t.criterio,t.ia,t.ia_bot,...(t.firmas||[]).map(r=>r.bot),...etiquetas(t).map(e=>'#'+e),...[t.chat,...t.team].map(c=>c?.title),t.body].join('\n'))),textos.get(t.file));
  // Se cumplen todos a la vez, salvo las IAs entre sí: con dos vale cualquiera
  const partes=()=>[[...puestos].filter(f=>IA[f]),[...puestos].filter(f=>!IA[f])];
  function cumple(t,q=busca()){const[suyas,otros]=partes();return otros.every(f=>FIL[f][1](t))&&(!suyas.length||suyas.some(f=>FIL[f][1](t)))&&(!q||texto(t).includes(q))}
  function pinta(){const q=busca(),[suyas,otros]=partes(),l=tareas(),hay=puestos.size||q,cuenta=(s,l,una,varias)=>{const g=hay?l.filter(t=>cumple(t,q)).length:0,b=$(s);b.hidden=!g;b.textContent=g+(g===1?una:varias)};
    fuera=new Set(hay?l.filter(t=>!cumple(t,q)).map(t=>t.file):[]);cuenta('#enarchivo',archivo(),' archivada',' archivadas');cuenta('#enpausadas',pausadas(),' en pausa',' en pausa');
    el.hidden=!hay;const n=l.length-fuera.size,s=!hay?'':(n?n+(n>1?' tareas':' tarea'):'Ninguna tarea')+': '+[...otros.map(f=>FIL[f][0]),...(suyas.length?[suyas.join(' o ')]:[]),...(q?['«'+$('#q').value.trim()+'»']:[])].join(' + ');
    if(s!==dicho)el.firstChild.textContent=el.firstChild.title=dicho=s;coloca();despierta()}
  // Al lado de las IAs, recortado si hace falta; si no queda sitio, debajo
  function coloca(){if(el.hidden)return;const a=$('#ias'),x=a.offsetLeft+a.offsetWidth+8,w=($('#modo')||$('#shuffle')).offsetLeft-x-8,cabe=w>280;el.style.left=(cabe?x:a.offsetLeft)+'px';el.style.top=(cabe?a.offsetTop:a.offsetTop+a.offsetHeight+6)+'px';el.style.maxWidth=cabe?w+'px':''}
  $('#enarchivo').onclick=()=>verArchivo();$('#enpausadas').onclick=()=>verPausadas();
  el.lastChild.onclick=()=>{puestos.clear();$('#q').value='';repinta()};
  return{pinta,coloca,cumple:t=>cumple(t),fuera:t=>fuera.has(t.file),tiene:f=>puestos.has(f),get hay(){return !el.hidden},get puestos(){return[...puestos]},get texto(){return $('#q').value.trim()},
    pon(l,q){puestos.clear();for(const f of l)suma(f);$('#q').value=q;repinta()},
    pulsa(f){puestos.delete(f)||suma(f);repinta()},
    limpia(){textos=new Map();for(const f of puestos)if(!tareas().some(FIL[f][1])&&!(f.startsWith('e:')&&[...archivo(),...pausadas()].some(FIL[f][1])))puestos.delete(f)}};
}
