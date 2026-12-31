// La lista de un móvil: las mismas tareas del tablero en tarjetas, sin dibujar el 3D. Qué se ve, su orden y sus preguntas los dicen index.html, preguntas.js y pregunta.js.
import {marca as marcaTurno} from './marca-turno.js';
import {archivosDe,iasDe} from './ficha.js';
import {puntos} from './presencia.js';
import {htmlDistintivos,htmlProyecto,fondoProyecto} from './distintivos.js';
import {marcasLista} from './caja-marcas.js';
import {cuenta} from './casillas.js';
import {htmlMarca} from './edad.js';
import {barra,conBarra} from './movil.js';
import {quienTiene} from './ias-historial.js';
import {horaFirma,grupoMine} from './lote-h.js';
const $=s=>document.querySelector(s),d=document.documentElement,PR=['high','medium','low'],HECHAS=6;

export function crearLista({esc,store,zonas,prioridades,IA,vistas,zonaDe,columnaDe,puesto,asigna,quienes,trabajan,vence,espera,familia,dia,fuente,pregunta,entrega,filtros,tarea,abre,cambia,marca,turno,hecha,captura,columnas,ordenFirma,marcas,plegadas,preguntan}){
  $('#stage').insertAdjacentHTML('beforeend','<section id="lista" aria-label="Lista de tareas"></section><div id="modo" role="group" aria-label="Cómo ver las tareas"><button data-lista="">3D</button><button data-lista="1">Lista</button></div>');
  const el=$('#lista'),{firma,pastillas,para,aviso}=pregunta.partes,cartas=new Map();let si=d.classList.contains('lista'),junta=false,pedido=0,pulsa=false,todas=false,orden='',cab='',pestana=store.get('pestana','mine'),asoma='';
  el.insertAdjacentHTML('beforeend','<div id="cima"><span></span><button id="cima-mias">Me toca</button><button aria-label="Cerrar la pantalla completa">✕</button></div><p id="nada" hidden></p><button id="mas-columnas" class="mas" hidden></button>');$('#mas-columnas').onclick=()=>columnas.elegir();
  $('#cima-mias').onclick=()=>{elige('mine');el.scrollTop=0};
  const botones=()=>document.querySelectorAll('#modo button').forEach(b=>b.setAttribute('aria-pressed',!!b.dataset.lista===si));

  // Con la barra de abajo se ve una columna cada vez, con sus permanentes delante. Sin ella, todas
  // Una columna quitada de la lista asoma si se va a ella: por un enlace, un aviso o el 3D
  const sale=z=>!si&&!junta||!columnas.fuera(z)||z===asoma;
  const sola=()=>!conBarra()?'':sale(pestana)?pestana:Object.keys(zonas).find(z=>z!=='permanentes'&&sale(z));
  function elige(z){const a=columnas.fuera(z)?z:'';if(z===pestana&&a===asoma)return;asoma=a;pestana=z;store.set('pestana',z);todas=false;if(si){pinta();if(sola())el.scrollTop=0}}

  // La respondida se queda en su sitio, dicho lo que se envió, hasta que se vuelve a entrar
  const pide=(t,c)=>!!turno(t)?.q&&!turno(t).leida||!!c?.hecha;
  function linea(t,c){const l=fuente.de(t),v=c.v&&l.find(q=>q.k===c.v.k||q.ids.includes(c.v.k)),q=v||l[0];
    if(!q&&c.v&&!pregunta.va(c.v)){pregunta.suelta(c.v);c.v=null}else if(q&&(!c.v||!v&&!pregunta.va(c.v))){if(c.v)pregunta.suelta(c.v);c.v={file:t.file,k:q.k,pinta(){c.visto='';pinta()},llega(ok,s){if(ok)c.hecha=s;c.v.dicho=ok?'':'No salió. Prueba otra vez.'}}}
    if(c.v)pregunta.ficha(c.v);return l.length}
  function html(t,c){const n=linea(t,c),{v}=c,z=zonaDe(t),q=v?.q,quien=quienes(t),viva=z!=='done'&&z!=='parked',txt=(t.next||'').trim(),arch=archivosDe(t,3),ias=iasDe(t),perm=t.perm,pasos=perm?{}:cuenta(t.body);
    const quienHtml=ias.length?ias.map(x=>`<span class="ia${quien.some(c=>c.ia===x.ia&&c.on)?' on':''}" style="--c:${IA[x.ia]||'var(--mute)'}">${esc(x.bot||x.ia)}${x.hace?` · ${esc(x.hace)}`:''}</span>`).join(''):quien.length?quien.map(c=>`<span class="ia${c.on?' on':''}" style="--c:${IA[c.ia]||'var(--mute)'}">${esc(c.l)}</span>`).join(''):viva?'<span>Sin chat</span>':'';
    const permHtml=perm?`<p class="perm"><span class="prog">${esc(perm.badge)}</span><span class="${perm.vencida?'tarde':''}">${esc(perm.cuando)}</span><span>Racha ${perm.racha} · ${perm.veces} ${perm.veces===1?'vez':'veces'}</span></p>${viva&&hecha?`<button type="button" class="hecha-vez" data-hecha>Hecha esta vez</button>`:''}`:'';
    return`<button class="tit" data-abre>${puntos(trabajan(t),IA)}${turno(t)?marcaTurno(turno(t).por):''}${t.fijada?'<i class="fija" title="Fijada"></i>':''}${esc(t.title)}</button>${captura(t)}${viva&&txt?`<p class="sig">${esc(txt)}</p>`:''}${permHtml}<p class="datos">${viva&&!perm?`<span class="pr ${t.priority}">${prioridades[t.priority]||''}</span>`:''}${marcasLista(t,{zona:z,mas:marcas(t)})}${espera(t)?`<span class="espera">${esc(espera(t))}</span>`:''}${t.proyecto?htmlProyecto(t.proyecto,esc):''}${familia(t)?`<span class="familia">${esc(familia(t))}</span>`:''}${quienHtml}${htmlDistintivos(t)}${pasos.total?`<button data-pasos aria-label="Pasos: ${pasos.hechas} de ${pasos.total}">${pasos.hechas===pasos.total?'✓ ':''}${pasos.hechas}/${pasos.total}</button>`:''}${htmlMarca(t)}</p>
${arch.n?`<p class="arch">${arch.chips.map(x=>`<span class="fchip${x.estado!=='ok'?' falta':''}">${esc(x.l)}</span>`).join('')}${arch.mas?`<span class="masf">+${arch.mas}</span>`:''}</p>`:''}${entrega(t)?`<p class="dicho">${esc(entrega(t))}</p>`:c.hecha&&!q?`<p class="dicho">✓ Contestada: «${esc(c.hecha)}»</p>`:''}
${q?`<div class="preg abierta">${firma(q)}<p class="texto">${esc(q.texto)}</p>${pastillas(v)}${v.a?'':para(v)}<div class="acc"><p class="m">${esc(v.dicho||(q.ops.length?aviso(v):''))}</p><button data-abre="1">${q.ops.length?'Escribir otra':'Responder'}${n>1?` · y ${n-1} más`:''}</button></div></div>`:''}`}

  // El orden dentro de una zona
  const antes=z=>(a,b)=>pide(b,cartas.get(b.file))-pide(a,cartas.get(a.file))||(z==='claude'&&ordenFirma?.()?horaFirma(b)-horaFirma(a):z==='claude'?quienTiene(a).localeCompare(quienTiene(b)):0)||(z==='mine'?(grupoMine(a,fuente.de)==='pregunta'?0:1)-(grupoMine(b,fuente.de)==='pregunta'?0:1):0)||(z==='done'||z==='parked'?0:PR.indexOf(a.priority)-PR.indexOf(b.priority))||puesto(a)-puesto(b);
  // Lo primero que se ve no se mueve de su sitio aunque cambie lo de arriba
  function quieto(fn){const y=e=>e.getBoundingClientRect().top,a=y(el),v=[...el.querySelectorAll('.tar')].find(e=>e.getBoundingClientRect().bottom>a+4),antes=v&&el.scrollTop>0&&y(v);fn();if(antes!==undefined&&antes!==false&&v.isConnected)el.scrollTop+=y(v)-antes}
  function pinta(){if(!si&&!junta||pulsa)return;if(si)coloca();const l=vistas(),q=new Map(l.map(t=>[t.file,t]));for(const[f,c]of cartas)if(!q.has(f)){if(c.v)pregunta.suelta(c.v);c.el.remove();cartas.delete(f)}
    const grupos=Object.keys(zonas).map(z=>{const suyas=l.filter(t=>zonaDe(t)===z&&(!sola()||columnaDe(t)===sola())),ve=suyas.filter(t=>!filtros().fuera(t)).sort(antes(z)),corta=z==='done'&&!todas&&!filtros().hay&&ve.length>HECHAS;return{z,n:suyas.length,hay:ve.length,ve:corta?ve.slice(0,HECHAS):ve,corta}});
    const o=JSON.stringify(grupos.map(g=>[g.z,g.ve.map(t=>t.file)])),k=sola()+JSON.stringify(grupos.map(g=>[g.n,g.hay,g.corta,sale(g.z),!sola()&&plegadas.tiene(g.z)&&[preguntan(g.z)],plegadas.puede(g.z)]));
    quieto(()=>{
      if(cab!==k||orden!==o){if(orden&&orden!==o)pregunta.frena();cab=k;orden=o;
        for(const g of grupos){let s=el.querySelector(`[data-zona=${g.z}]`);if(!s){s=document.createElement('section');s.dataset.zona=g.z;s.innerHTML='<h2></h2><div class="tars"></div><button class="mas" data-mas></button>';$('#mas-columnas').before(s)}
          s.hidden=sola()?!g.hay:!sale(g.z)||g.z==='parked'&&!g.n||filtros().hay&&!g.hay;const fina=!sola()&&plegadas.tiene(g.z),nom=`${esc(zonas[g.z].t)} <b>${g.hay===g.n?g.n:g.hay+' de '+g.n}</b>`;s.querySelector('h2').innerHTML=!sola()&&plegadas.puede(g.z)?`<button class="pliegue" data-pliegue="${g.z}" aria-expanded="${!fina}">${nom}${fina&&preguntan(g.z)?' <i title="Hay preguntas">?</i>':''}</button>`:nom;s.querySelector('.tars').hidden=fina;const m=s.querySelector('.mas');m.hidden=!g.corta||fina;m.textContent=`Ver las ${g.hay}`;
          const separa=g.z==='mine'&&g.ve.some(t=>grupoMine(t,fuente.de)==='pregunta')&&g.ve.some(t=>grupoMine(t,fuente.de)!=='pregunta');
          let vistoG='';const nuevas=[];
          for(const t of g.ve){let c=cartas.get(t.file);if(!c){c={el:document.createElement('article')};c.el.className='tar';cartas.set(t.file,c)}
            if(separa){const gm=grupoMine(t,fuente.de);if(gm!==vistoG){vistoG=gm;const p=document.createElement('p');p.className='grupo-mine';p.textContent=gm==='pregunta'?'Preguntas':'Otras acciones';nuevas.push(p)}}
            nuevas.push(c.el)}
          const caja=s.querySelector('.tars');
          if(nuevas.length!==caja.children.length||nuevas.some((e,i)=>e!==caja.children[i]))caja.replaceChildren(...nuevas)}
        const n=grupos.reduce((a,g)=>a+g.n,0),hay=grupos.reduce((a,g)=>a+g.hay,0),nada=$('#nada');$('#cima-mias').hidden=sola()==='mine';if(sola())$('#cima span').innerHTML=`${esc(zonas[sola()].t)} <b>${hay===n?n:hay+' de '+n}</b>`;nada.hidden=!sola()||hay>0;nada.textContent=n?`${n===1?'La única tarea de aquí no cumple':`Ninguna de las ${n} de aquí cumple`} los filtros.`:'Aquí no hay ninguna tarea.';
        const ve=new Set(grupos.flatMap(g=>g.ve.map(t=>t.file)));for(const[f,c]of cartas)if(!ve.has(f))c.el.remove()}
      for(const g of grupos)g.ve.forEach((t,i)=>{const c=cartas.get(t.file),grupo=g.z==='claude'&&!ordenFirma?.()&&(i===0||quienTiene(g.ve[i-1])!==quienTiene(t))?`<p class="grupo-quien">${esc(quienTiene(t))}</p>`:'',h=grupo+html(t,c);c.el.dataset.f=t.file;c.el.classList.toggle('con-proy',!!t.proyecto);if(t.proyecto)c.el.style.setProperty('--proy',fondoProyecto(t.proyecto));c.el.classList.toggle('breve',g.z==='done'||g.z==='parked');if(h!==c.visto){c.visto=h;c.el.innerHTML=h;if(c.v)pregunta.enlaza(c.v,c.el.querySelector('.preg'))}})});
    const no=columnas.lista.filter(z=>!sale(z)).map(z=>[zonas[z].t,l.filter(t=>(sola()?columnaDe:zonaDe)(t)===z&&!filtros().fuera(t)).length]).filter(x=>x[1]),mc=$('#mas-columnas');mc.hidden=!no.length;mc.textContent='Columnas ocultas: '+no.map(x=>x.join(' ')).join(', ');
    pestanas();pregunta.boton();marca()}
  const pestanas=()=>document.querySelectorAll('#ir [data-z]').forEach(b=>b.hidden=!sale(b.dataset.z));
  // Varios avisos seguidos, una sola pintada
  const pideCarta=()=>{if(!pedido)pedido=requestAnimationFrame(()=>{pedido=0;asigna();pinta()})};
  function coloca(){const a=$('#ias'),f=$('#filtrado');el.style.top=Math.max(a.offsetTop+a.offsetHeight,f.hidden?0:f.offsetTop+f.offsetHeight)+6+'px'}
  const zona=()=>{if(sola())return sola();const y=el.getBoundingClientRect().top+60,l=[...el.querySelectorAll('section')].filter(s=>!s.hidden);return(l.filter(s=>s.getBoundingClientRect().top<=y).at(-1)||l[0])?.dataset.zona||''};

  el.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&'mas'in b.dataset){todas=true;return pinta()}if(b?.dataset.pliegue)return plegadas.alterna(b.dataset.pliegue);if(b&&'hecha'in b.dataset){e.preventDefault();e.stopPropagation();const f=e.target.closest('.tar')?.dataset.f;if(f&&hecha)hecha(f);return}if(b&&!('abre'in b.dataset))return;const f=e.target.closest('.tar')?.dataset.f,c=cartas.get(f);if(!c||!b&&getSelection().toString())return;if(c.v?.q&&b?.dataset.abre)pregunta.fija(c.v);abre(f)});
  el.addEventListener('pointerdown',()=>pulsa=true);for(const t of['pointerup','pointercancel'])addEventListener(t,()=>{if(pulsa){pulsa=false;setTimeout(pinta)}}); // repintar bajo el dedo se come el toque
  el.addEventListener('scroll',()=>marca(),{passive:true});
  function pon(v){if(v===si)return pinta();si=v;d.classList.toggle('lista',si);botones();for(const c of cartas.values())c.hecha='';todas=false;pestanas();cambia()}
  $('#modo').onclick=e=>{const b=e.target.closest('button');if(!b||!!b.dataset.lista===si)return;asoma='';store.set('lista',!si);pon(!si)};
  botones();barra.addEventListener('change',pideCarta);
  return{get si(){return si},get junta(){return junta},
    // Al lado del tablero en vez de encima: la misma lista, fuera de #stage
    al_lado(v){if(v===junta)return;junta=v;if(v){$('#stage').after(el);pinta()}else $('#stage').append(el)},pide:pideCarta,pinta,zona,elige,pon,
    // La tarjeta de una tarea, o el principio de una zona, a la vista
    ve(f,z){const c=f?(sola()?columnaDe:zonaDe)(tarea(f)):z;if(sola())elige(c);else asoma=columnas.fuera(c)?c:'';pinta();if(f&&tarea(f)?.status==='done'&&!cartas.get(f)?.el.isConnected){todas=true;pinta()}const e=f?cartas.get(f)?.el:!sola()&&el.querySelector(`[data-zona=${z}]`);if(!e)el.scrollTop=0;else e.scrollIntoView({block:'start'});marca()},
    // La misma tarjeta a la misma altura que en la lista de mientras se abre
    sigue(f,z,y){this.ve(f,z);const e=cartas.get(f)?.el;if(e)el.scrollTop+=e.getBoundingClientRect().top-y},
    // Las que cumplen, como se leen: columna a columna si se ve una cada vez
    orden(){const l=vistas().filter(t=>!filtros().fuera(t)),zs=Object.keys(zonas),de=(z,l)=>l.filter(t=>zonaDe(t)===z).sort(antes(z));return sola()?zs.flatMap(c=>{const suyas=l.filter(t=>columnaDe(t)===c);return zs.flatMap(z=>de(z,suyas))}):zs.flatMap(z=>de(z,l))},
    muda(pasa){pasa(cartas)}};
}
