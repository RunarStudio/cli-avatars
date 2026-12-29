// Lo que las notas dicen de un día, y el año de sus líneas con fecha. Lo hace este código, sin ninguna IA. Sin DOM: la prueba es resumen.test.js. La ventana, en dia.js.
const DIA=864e5,dos=n=>String(n).padStart(2,'0'),hora=t=>{const d=new Date(t);return dos(d.getHours())+':'+dos(d.getMinutes())};
const corta=(s,n=260)=>{s=s.replace(/\s+/g,' ').trim();return[...s].length>n?[...s].slice(0,n-1).join('').trimEnd()+'…':s};
export const iso=t=>{const d=new Date(t);return[d.getFullYear(),dos(d.getMonth()+1),dos(d.getDate())].join('-')},medianoche=(t,mas=0)=>{const d=new Date(t);return+new Date(d.getFullYear(),d.getMonth(),d.getDate()+mas)};

// Las líneas «- 25/12 10:30: …» con su año, que la nota no dice: desde la más nueva hacia atrás, y nunca antes de crearse la tarea. duda: también podría ser del año anterior
export function fechadas(cuerpo,{creada='',ahora}){
  const l=[...cuerpo.replace(/\r\n?/g,'\n').matchAll(/^\s*[-*] (\d\d)\/(\d\d) (\d\d):(\d\d): (.+(?:\n  .+)*)/gm)].map(m=>({d:+m[1],m:+m[2],h:+m[3],i:+m[4],text:m[5]})).filter(x=>x.m>0&&x.m<13&&x.d>0&&x.d<=new Date(2024,x.m,0).getDate());
  const en=(x,a)=>{const t=new Date(a,x.m-1,x.d,x.h,x.i);return t.getMonth()===x.m-1?+t:0},atras=(x,a)=>{while(!en(x,a))a--;return a},suelo=creada?+new Date(creada+'T00:00'):0;
  // Unos escriben abajo y otros arriba: gana hacia donde vayan más pasos
  let va=0;for(let k=1;k<l.length;k++){const p=((l[k].m-l[k-1].m)*31+l[k].d-l[k-1].d+372)%372;if(p)va+=p<186?1:-1}
  let tope=ahora+DIA;for(const x of va<0?l:[...l].reverse()){let a=atras(x,new Date(tope).getFullYear()+1);while(en(x,a)>tope){const b=atras(x,a-1);if(suelo&&en(x,b)<suelo&&en(x,a)<=ahora+DIA)break;a=b}
    x.t=en(x,a);x.duda=en(x,atras(x,a-1))>=suelo;tope=Math.min(tope,x.t+2*DIA)} // dos días de margen: a mano no siempre van en orden
  return l.map(({t,duda,text})=>({t,duda,text}))}

const TITULO={cerradas:'Cerradas',creadas:'Creadas',trabajo:'Quién trabajó en qué',respondidas:'Preguntas respondidas',avances:'Apuntado en las notas',abiertas:'Siguen sin responder',sigue:'Lo siguiente'};
const RESPUESTA=/^(?:(\S+) preguntó|Pregunta): «([^]*?)» Respuesta, a [^:]+: ([^]*)$/;
// tareas: las de /api/state, archivadas incluidas. abiertas(t): sus preguntas abiertas, de preguntas.js
export function resumen({tareas,dia,ahora,limite,dueño,abiertas}){
  const ini=medianoche(dia),fin=medianoche(dia,1),hoy=ahora>=ini&&ahora<fin,D=iso(ini),dentro=t=>t>=ini&&t<fin,S=Object.fromEntries(Object.keys(TITULO).map(k=>[k,[]])),pon=(k,t,dice='',en=0)=>S[k].push({file:t.file,titulo:t.title,dice,en});
  function rato(r){const hasta=r.fin||(r.viva?Math.min(ahora,(r.firma||r.desde)+limite):r.desde);if(r.desde>=fin||hasta<ini||hasta===ini&&r.desde<ini)return'';
    const antes=r.desde<ini,ya=r.aprox&&!antes,caduco=r.como==='caducada'||!r.fin&&r.viva&&ahora>=(r.firma||r.desde)+limite,sigue=!r.fin&&r.viva&&!caduco&&hoy,pasa=hasta>=fin,a=hora(hasta),nada=hasta===r.desde;
    return r.ia+(r.bot?` (${r.bot})`:'')+', '+(ya?`ya la tenía a las ${hora(r.desde)}`:antes?'desde el día antes':sigue||pasa||caduco||nada?`desde las ${hora(r.desde)}`:`de ${hora(r.desde)} a ${a}`)+(sigue?' y sigue':pasa?' y pasa al día siguiente':caduco?`; su firma caducó a las ${a}`:antes||ya&&!nada?` hasta las ${a}`:'')} // al caducar no se sabe cuándo lo dejó
  for(const t of tareas){
    if(t.status==='done'&&dentro(t.cierre))pon('cerradas',t,t.aprox?'fecha aproximada':/T/.test(t.cerrada)?hora(t.cierre):'',t.cierre);
    if(t.created===D)pon('creadas',t,t.creada_por?'por '+(t.creada_por===dueño?'ti':t.creada_por):'');
    const q=t.firmas.map(rato).filter(Boolean);if(q.length)pon('trabajo',t,q.join('; '),Math.min(...t.firmas.map(r=>r.desde)));
    for(const x of fechadas(t.body,{creada:t.created,ahora}))if(dentro(x.t)){const r=RESPUESTA.exec(x.text),nota=x.duda?' (la nota no dice el año)':'';if(r)pon('respondidas',t,(r[1]?r[1]+': ':'')+`«${corta(r[2])}» → ${corta(r[3])}`+nota,x.t);else pon('avances',t,`${hora(x.t)}, ${corta(x.text)}`+nota,x.t)}
    if(ini<=ahora)for(const x of abiertas(t))if(x.t?x.t<fin:hoy)pon('abiertas',t,(x.ia?x.ia+': ':'')+`«${corta(x.texto)}»`,x.t||1/0)}
  const orden=(a,b)=>a.en===b.en?0:a.en-b.en;for(const k in S)S[k].sort(orden);
  const vacio=!['cerradas','creadas','trabajo','respondidas','avances'].some(k=>S[k].length),tocadas=new Set(Object.values(S).flat().map(x=>x.file)),pronto=iso(medianoche(ini,1));
  const vence=t=>hoy&&t.due&&t.due<=pronto&&t.status!=='parked'?t.due===D?'vence hoy':t.due===pronto?'vence mañana':'venció el '+t.due.slice(8)+'/'+t.due.slice(5,7):'';
  for(const t of tareas)if(t.status!=='done'){const v=vence(t),n=corta(t.next||'');if(v||n&&tocadas.has(t.file))pon('sigue',t,[v,n].filter(Boolean).join('. '),v?+new Date(t.due+'T00:00'):1/0)}
  S.sigue.sort(orden);
  return{dia:ini,hoy,vacio,secciones:Object.keys(S).filter(k=>S[k].length).map(id=>({id,titulo:id==='sigue'&&!hoy?'Lo siguiente, según las notas de ahora':TITULO[id],l:S[id]}))}}

export const largo=t=>new Date(t).toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),
  NADA='No hay nada apuntado en las notas de este día.';
export const texto=r=>[`Resumen del ${largo(r.dia)}`,...r.vacio?[NADA]:[],...r.secciones.map(s=>[`${s.titulo} (${s.l.length})`,...s.l.map(x=>'- '+x.titulo+(x.dice&&' · '+x.dice))].join('\n'))].join('\n\n')+'\n';
