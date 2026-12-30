// «Espera a»: de qué otras tareas depende una, en su columna, en su caja y en la lista. Quién espera a quién lo resuelve el servidor (dependencias.js).
import {llano} from './filtros.js';
import {SKIN} from './skins.js';
const $=s=>document.querySelector(s),TOPE=20;

// La cinta de obra de arriba de la caja, con a quién espera
export function dibujaCinta(g,w,alto,texto,{letra}){const[a,b]=SKIN.cinta;g.save();g.beginPath();g.rect(0,0,w,alto);g.clip();g.fillStyle=a;g.fillRect(0,0,w,alto);g.fillStyle=b;
  for(let x=-alto;x<w+alto;x+=alto*1.3){g.beginPath();g.moveTo(x,alto);g.lineTo(x+alto,0);g.lineTo(x+alto*1.65,0);g.lineTo(x+alto*.65,alto);g.fill()}
  g.font=`700 ${alto*.68}px ${letra}`;let s=texto;while(s.length>3&&g.measureText(s+(s===texto?'':'…')).width>w-420)s=s.slice(0,-1);if(s!==texto)s=s.trimEnd()+'…';
  const q=g.measureText(s).width+44;g.fillStyle=a;const x=(w-q)/2;g.fillRect(x,0,q,alto);g.fillStyle=b;g.fillText(s,x+22,alto*.77);g.restore()}

export function crearEspera({esc,todas,tarea,write,say,abre,repinta}){
  const medio={};let antes=null,libres=[],reloj=0; // medio: lo escrito a medias en cada tarea; antes: a quién esperaba cada una en la carga anterior
  const de=e=>e.f&&tarea(e.f),lista=t=>t.status==='done'?[]:t.esperas.map(de).filter(d=>d&&d.status!=='done');
  const esperan=t=>todas().filter(x=>x.file!==t.file&&x.esperas.some(e=>de(e)?.file===t.file));
  // «Espera a «X»» o «Espera a 3»
  const corto=t=>{const l=lista(t);return!l.length?'':l.length>1?`Espera a ${l.length} tareas`:l[0].file===t.file?'Se espera a sí misma':`Espera a «${l[0].title}»`};

  function sugiere(t){const q=llano((medio[t.file]||'').trim()),ya=new Set([t.file,...t.esperas.map(e=>de(e)?.file)]);
    return todas().filter(x=>!ya.has(x.file)&&x.status!=='done'&&llano(x.title).includes(q)).sort((a,b)=>llano(b.title).startsWith(q)-llano(a.title).startsWith(q)||a.title.localeCompare(b.title,'es'))}
  const botones=t=>{const l=sugiere(t);return l.slice(0,6).map(x=>`<button data-pon="${esc(x.file)}">${esc(x.title)}</button>`).join('')+(l.length>6?`<span class="m">y ${l.length-6} más: escribe parte del nombre</span>`:!l.length&&medio[t.file]?.trim()?'<span class="m">Ninguna tarea abierta se llama así.</span>':'')};
  const fila=(e,i)=>{const d=de(e),como=d?d.status==='done'?'hecha':'':e.como==='papelera'?'en la papelera':'no está en el tablero';
    return`<li class="${como?como==='hecha'?'hecha':'nada':'pte'}">${d?`<button class="ir" data-ir="${esc(d.file)}">${esc(d.title)}</button>`:`<span class="ir">${esc(e.n)}</span>`}${como?`<small>${como}</small>`:''}<button data-quita="${i}" aria-label="Dejar de esperar a «${esc(d?d.title:e.n)}»">✕</button></li>`};
  function html(t){const hecha=t.status==='done',l=t.esperas,s=esperan(t);if(hecha&&!l.length&&!s.length)return'<div id="pespera" hidden></div>';
    return`<div id="pespera">${l.length?`<p class="m">Espera a</p><ul>${l.map(fila).join('')}</ul>`:''}${t.circulo?`<p class="mal" role="note">${t.circulo.length>1?`Se esperan en círculo: ${t.circulo.map(n=>`«${esc(n)}»`).join(' → ')} → «${esc(t.circulo[0])}». Quita una.`:'Se espera a sí misma. Quítala.'}</p>`:''}
${hecha?'':`<input id="pesp" maxlength="110" enterkeyhint="done" autocomplete="off" autocapitalize="none" placeholder="${l.length?'+ otra tarea':'+ espera a otra tarea'}" aria-label="Añadir una tarea a la que espera" value="${esc(medio[t.file]||'')}"><div id="pesug">${botones(t)}</div>`}
${s.length?`<p class="m">La esperan</p><ul>${s.map(x=>`<li class="${x.status==='done'?'hecha':'pte'}"><button class="ir" data-ir="${esc(x.file)}">${esc(x.title)}</button>${x.status==='done'?'<small>hecha</small>':''}</li>`).join('')}</ul>`:''}</div>`}

  const guarda=(t,l)=>write(t,{espera:l.map(n=>`[[${n}]]`).join(' ')});
  async function pon(t,f){const x=tarea(f),v=medio[t.file],n=t.esperas.map(e=>e.n);if(!x)return;if(n.length>=TOPE)return say(`Puede esperar a ${TOPE} como mucho. Quita una antes.`,[],5000);
    delete medio[t.file];$('#pesp').blur();if(!await guarda(t,[...n,x.title]))medio[t.file]=v;repinta();$('#pesp')?.focus({preventScroll:true})}
  const ve=()=>$('#pesug')?.scrollIntoView({block:'nearest'});
  function enlaza(cur){const c=$('#pespera'),i=$('#pesp');
    c.onmousedown=e=>{if(e.target.closest('#pesug'))e.preventDefault()}; // sin esto el campo pierde el foco y la lista se va antes del clic
    c.onclick=e=>{const b=e.target.closest('button'),t=cur();if(!b||!t)return;if(b.dataset.pon)return pon(t,b.dataset.pon);if(b.dataset.ir){const x=tarea(b.dataset.ir);return x&&abre(x)}b.blur();const n=t.esperas.map(e=>e.n),k=b.closest('li').querySelector('.ir').textContent,q=t.esperas.findIndex(e=>(de(e)?.title??e.n)===k);if(q>=0)guarda(t,n.filter((_,j)=>j!==q))};
    if(!i)return;i.oninput=()=>{const t=cur();if(!t)return;medio[t.file]=i.value;$('#pesug').innerHTML=botones(t);ve()};i.onfocus=()=>setTimeout(ve);
    i.onkeydown=e=>{const t=cur();if(e.isComposing||!t)return;if(e.key==='Enter'){e.preventDefault();const l=sugiere(t),x=i.value.trim()&&(l.find(x=>llano(x.title)===llano(i.value.trim()))||l.length===1&&l[0]);if(x)pon(t,x.file);else if(i.value.trim())say(l.length?'Hay varias que se parecen: pulsa la que es.':'Ninguna tarea abierta se llama así.',[],5000)}
      else if(e.key==='Escape'){e.stopPropagation();delete medio[t.file];i.value='';i.blur();repinta()}}}

  // Las que esperaban y ya no esperan a nadie porque lo último se ha hecho. Se dice; no se avisa a ninguna IA
  function mira(){const hoy=new Map(todas().map(t=>[t.file,lista(t).map(d=>d.file)]));
    if(antes)for(const t of todas())if(t.status!=='done'&&!t.silenciada&&antes.get(t.file)?.length&&!hoy.get(t.file).length&&antes.get(t.file).some(f=>t.esperas.some(e=>e.f===f)&&tarea(f)?.status==='done'))libres.push(t.file);
    antes=hoy;if(libres.length){clearTimeout(reloj);reloj=setTimeout(avisa)}}
  function toma(){clearTimeout(reloj);const l=libres.map(tarea).filter(t=>t&&t.status!=='done'&&!lista(t).length);libres=[];if(!l.length)return{dice:'',acts:[]};
    return{dice:(l.length>1?`Ya se pueden empezar ${l.length}: `:'Ya se puede empezar ')+l.slice(0,4).map(t=>`«${t.title}»`).join(', ')+(l.length>4?' y más':'')+'.',acts:l.slice(0,3).map((t,i)=>[l.length>1?`Abrir «${t.title.length>28?t.title.slice(0,27).trimEnd()+'…':t.title}»`:'Abrirla',()=>{const x=tarea(t.file);if(x)abre(x)},!i])}}
  // Detrás de lo que se esté diciendo, para no taparlo
  function avisa(){if(!$('#toast').hidden){reloj=setTimeout(avisa,1500);return}const{dice,acts}=toma();if(dice)say(dice,acts,20000)}

  const aviso=t=>{const l=lista(t);return l.length?`<br>Espera a: ${l.map(d=>esc(d.title)).join(', ')}`:''};
  return{html,enlaza,lista,corto,mira,esperan,nombres:t=>t.esperas.map(e=>{const d=de(e);return d?d.title+(d.status==='done'?' (hecha)':''):`${e.n} (${e.como==='papelera'?'en la papelera':'no está'})`}).join(', '),hilos:t=>t.esperas.map(de).filter(d=>d&&d.file!==t.file).map(d=>[d,d.status==='done'?'hecha':t.circulo?.includes(d.title)?'mal':'falta']),toma,aviso,sig:t=>t&&esperan(t).map(x=>[x.file,x.status==='done']),
    muda(c,pasa){pasa(medio);if(antes){pasa(antes);for(const[k,l]of antes)antes.set(k,l.map(c))}libres=libres.map(c)}};
}
