// Los filtros y la búsqueda: qué tareas cumplen todo lo que está puesto, y el aviso que lo cuenta. Qué mira cada filtro lo dice FIL, en index.html.
const $=s=>document.querySelector(s);

export function crearFiltros({FIL,IA,tareas,repinta,despierta}){
  $('#ias').insertAdjacentHTML('afterend','<div id="filtrado" hidden><span role="status"></span><button>Quitar todo</button></div>');
  const el=$('#filtrado'),puestos=new Set();let fuera=new Set(),dicho='';
  // Sin tildes, pero la ñ sigue siendo ñ
  const llano=s=>s.normalize('NFD').replace(/[\u0300-\u0302\u0308]/g,'').toLowerCase(),busca=()=>llano($('#q').value.trim());
  // El texto de cada tarea, con su nota, se prepara una vez por cambio de datos
  let textos=new Map();const texto=t=>textos.get(t.file)??(textos.set(t.file,llano([t.title,t.next,t.toca,...[t.chat,...t.team].map(c=>c?.title),t.body].join('\n'))),textos.get(t.file));
  // Se cumplen todos a la vez, salvo las IAs entre sí: con dos vale cualquiera
  function pinta(){const q=busca(),suyas=[...puestos].filter(f=>IA[f]),otros=[...puestos].filter(f=>!IA[f]),l=tareas(),hay=puestos.size||q;
    fuera=new Set(hay?l.filter(t=>!(otros.every(f=>FIL[f][1](t))&&(!suyas.length||suyas.some(f=>FIL[f][1](t)))&&(!q||texto(t).includes(q)))).map(t=>t.file):[]);
    el.hidden=!hay;const n=l.length-fuera.size,s=!hay?'':(n?n+(n>1?' tareas':' tarea'):'Ninguna tarea')+': '+[...otros.map(f=>FIL[f][0]),...(suyas.length?[suyas.join(' o ')]:[]),...(q?['«'+$('#q').value.trim()+'»']:[])].join(' + ');
    if(s!==dicho)el.firstChild.textContent=el.firstChild.title=dicho=s;coloca();despierta()}
  // Al lado de las IAs, recortado si hace falta; si no queda sitio, debajo
  function coloca(){if(el.hidden)return;const a=$('#ias'),x=a.offsetLeft+a.offsetWidth+8,w=$('#shuffle').offsetLeft-x-8,cabe=w>280;el.style.left=(cabe?x:a.offsetLeft)+'px';el.style.top=(cabe?a.offsetTop:a.offsetTop+a.offsetHeight+6)+'px';el.style.maxWidth=cabe?w+'px':''}
  el.lastChild.onclick=()=>{puestos.clear();$('#q').value='';repinta()};
  return{pinta,coloca,fuera:t=>fuera.has(t.file),tiene:f=>puestos.has(f),get hay(){return !el.hidden},
    pulsa(f){puestos.delete(f)||puestos.add(f);repinta()},
    limpia(){textos=new Map();for(const f of puestos)if(!tareas().some(FIL[f][1]))puestos.delete(f)}};
}
