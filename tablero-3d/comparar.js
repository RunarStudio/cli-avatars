// «Comparar con…»: dos tareas en paralelo, solo para mirar. Hasta crearComparar no usa el DOM: la prueba es comparar.test.js.
import {lineas} from './anteriores.js';
const TOPE=4e6,VISTAS=600;
// El texto sin su título, que ya va arriba
export const cuerpo=t=>{const b=t.body.replace(/\r\n?/g,'\n').trim(),i=(b+'\n').indexOf('\n');return b.slice(0,i).trim()==='# '+t.title?b.slice(i).trim():b};
// Filas [tipo, la de A, la de B]: «=» igual, «≠» distinta o de una sola, «…» iguales que se saltan. grande: no se han emparejado, solo sale lo que la otra no tiene
export function parejas(a,b){if(a===b)return{igual:true,filas:[]};
  const A=a?a.split('\n'):[],B=b?b.split('\n'):[],filas=[];let menos=[],mas=[],grande,l;
  const suelta=()=>{for(let i=0;i<Math.max(menos.length,mas.length);i++)filas.push(['≠',menos[i]??null,mas[i]??null]);menos=[];mas=[]};
  let i=0,x=A.length,y=B.length;while(i<x&&i<y&&A[i]===B[i])i++;while(x>i&&y>i&&A[x-1]===B[y-1]){x--;y--}
  if(!a||!b){menos=A;mas=B;l=[]}
  else if((x-i)*(y-i)>TOPE){grande=true;l=[];const solo=(p,q)=>{const n=new Map();for(const s of q)n.set(s,(n.get(s)||0)+1);return p.filter(s=>{const k=n.get(s);if(k)n.set(s,k-1);return!k})};menos=solo(A,B);mas=solo(B,A)}
  else l=lineas(a,b);
  for(const[q,s]of l)if(q==='-')menos.push(s);else if(q==='+')mas.push(s);else{suelta();filas.push(q==='='?['=',s,s]:['…','',''])}
  suelta();return{filas,...(grande&&{grande})}}

export function crearComparar({esc,llano,tareas,tarea,campos,abre}){
  const $=s=>document.querySelector(s);document.body.insertAdjacentHTML('beforeend','<dialog id="compara" aria-labelledby="compara-t"></dialog>');const d=$('#compara');let a='',b='',todo=false;
  const cab=h=>`<button class="x" aria-label="Cerrar">✕</button><h2 id="compara-t">${h}</h2>`;
  function sugiere(q){const t=tarea(a),n=llano(t.title),l=llano(q.trim()),pariente=x=>{const m=llano(x.title);return m.startsWith(n)||n.startsWith(m)};
    return tareas().filter(x=>x.file!==t.file&&llano(x.title).includes(l)).sort((x,y)=>pariente(y)-pariente(x)||(x.status==='done')-(y.status==='done')||x.title.localeCompare(y.title,'es'))}
  function elige(){const t=tarea(a);if(!t)return d.close();b='';
    d.innerHTML=cab(`Comparar «${esc(t.title)}» con…`)+'<input id="comq" autocomplete="off" autocapitalize="none" enterkeyhint="done" placeholder="Parte del nombre" aria-label="Buscar la otra tarea"><div class="cuales"></div>';
    const i=$('#comq'),ve=()=>{const l=sugiere(i.value);d.querySelector('.cuales').innerHTML=l.slice(0,8).map(x=>`<button data-con="${esc(x.file)}">${esc(x.title)}${x.status==='done'?' <small>hecha</small>':''}</button>`).join('')+(l.length>8?`<p>y ${l.length-8} más: escribe parte del nombre</p>`:l.length?'':'<p>Ninguna tarea se llama así.</p>')};
    i.oninput=ve;i.onkeydown=e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();const l=sugiere(i.value);if(i.value.trim()&&l[0]){b=l[0].file;todo=false;pinta()}};ve();i.focus()}
  function pinta(){const l=[tarea(a),tarea(b)];if(!l[0])return d.close();if(!l[1])return elige();const[x,y]=l.map(campos),r=parejas(...l.map(cuerpo)),filas=todo?r.filas:r.filas.slice(0,VISTAS),arriba=d.scrollTop,L=['A','B'];
    const celda=(v,i,no)=>`<div class="${L[i].toLowerCase()}${no?' no':''}"><i>${L[i]}</i>${v?`<span>${esc(v)}</span>`:'<span class="nada">nada</span>'}</div>`;
    d.innerHTML=cab('Comparar dos tareas')+`<div class="cmp"><div class="tit"><h3></h3>${l.map((t,i)=>`<div class="${L[i].toLowerCase()}"><i>${L[i]}</i><b>${esc(t.title)}</b><button data-abre="${i}">Abrir esta</button></div>`).join('')}</div>
${x.map(([n,v],i)=>{const w=y[i][1],no=v!==w;return`<div class="fila"><h3>${n}${no?' <em>distinto</em>':''}</h3>${!no?`<div class="ambas"><span${v?'':' class="nada"'}>${esc(v)||'nada'}</span></div>`:celda(v,0,1)+celda(w,1,1)}</div>`}).join('')}</div>
<h3 class="tx">Texto ${r.igual?'':'<em>distinto</em>'}</h3>${r.igual?`<p>${cuerpo(l[0])?'Es el mismo en las dos.':'Ninguna de las dos tiene.'}</p>`:`${r.grande?`<p>Son muy largas: ${r.filas.length?'solo salen las líneas que la otra no tiene':'tienen las mismas líneas, en otro orden'}.</p>`:''}<div class="textos" tabindex="0" role="group" aria-label="El texto de las dos, línea a línea">${filas.map(([q,m,n])=>q==='…'?'<div class="salto">… líneas iguales …</div>':q==='='?`<div class="par"><p>${esc(m)||'&nbsp;'}</p><p class="rep">${esc(n)||'&nbsp;'}</p></div>`:`<div class="par dif">${[m,n].map((s,i)=>s===null?'<p class="hueco"></p>':`<p class="${L[i].toLowerCase()}"><i>${L[i]}</i>${esc(s)||'(línea vacía)'}</p>`).join('')}</div>`).join('')}</div>${filas.length<r.filas.length?`<button data-todo>Ver las ${r.filas.length} líneas</button>`:''}`}
<div class="fin"><button data-otra>Comparar con otra</button></div>`;d.scrollTop=arriba}
  d.onclick=e=>{const k=e.target.closest('button'),s=k?.dataset;if(e.target===d||k?.matches('.x'))return d.close();if(!k)return;
    if(s.con){b=s.con;todo=false;d.scrollTop=0;return pinta()}if('todo'in s){todo=true;return pinta()}if('otra'in s)return elige();if(s.abre){const t=tarea([a,b][s.abre]);d.close();if(t)abre(t)}};
  return{abre(t){a=t.file;if(!d.open)d.showModal();elige()},cierra:()=>d.close(),muda(c){a=c(a);b=c(b)}};
}
