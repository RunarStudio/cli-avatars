// Selección múltiple: Ctrl o Cmd + clic, o el modo «Seleccionar» con el dedo. Al arrastrar una van todas; mover y deshacer están en grupo.js.
import * as T from 'three';
import {aro} from './tocada.js';
import {mueve,deshace} from './grupo.js';
const $=s=>document.querySelector(s),CIAN='#3fd8ff';

export function crearSeleccion({scene,BW,BD,boxes,vista,quieto,plano,despierta,enOrden,tarea,slots,cambia,write,aparte,alCerrar,apila,repasa,say,sonido,celebra}){
  const l=new Set,aros=new Map;let modo=false,llevo=null;
  $('#ir').insertAdjacentHTML('beforebegin','<div id="elegidas" role="status" hidden><span></span><button></button></div>');const el=$('#elegidas');el.lastChild.onclick=()=>limpia();
  const marca=()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#101418';g.arc(32,32,31,0,7);g.fill();g.beginPath();g.fillStyle=CIAN;g.arc(32,32,26,0,7);g.fill();g.strokeStyle='#101418';g.lineWidth=7;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(20,33);g.lineTo(29,42);g.lineTo(45,23);g.stroke();
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.SpriteMaterial({map:t,depthTest:false})};let tic;
  function nuevo(){const g=aro(BW,BD,[[.06,.3,'#101418',.7,0],[.1,.2,CIAN,1,.01]]),s=new T.Sprite(tic||=marca());s.scale.setScalar(.62);s.position.set(-BW/2,.12,BD/2);s.renderOrder=4;s.raycast=()=>{};g.add(s);scene.add(g);return g}
  function pinta(){for(const[f,g]of aros)if(!l.has(f)){scene.remove(g);for(const o of g.children)if(o.isMesh){o.geometry.dispose();o.material.dispose()}aros.delete(f)}for(const f of l)if(!aros.has(f))aros.set(f,nuevo());
    const n=l.size;el.hidden=plano()||!modo&&!n;el.firstChild.textContent=n?`${n} ${n>1?'elegidas: arrastra una':'elegida'}`:'Toca las cajas que quieras mover';el.lastChild.textContent=n?'Quitar selección':'Salir';despierta()}
  function limpia(){if(!l.size&&!modo)return false;l.clear();modo=false;pinta();return true}
  vista.suma('mi-seleccion',{html:()=>plano()||quieto.si?'':`<h3>Mover varias</h3><p>Elige varias cajas y arrastra una: van todas. ${matchMedia('(pointer:coarse)').matches?'':'También con Ctrl o Cmd + clic. '}</p><button>Seleccionar</button>`,clic(){modo=true;vista.cierra();pinta()}});
  const dice=mal=>mal.map(x=>`«${x.titulo}»${x.por?` (${x.por})`:''}`).join(', ');
  return{limpia,get modo(){return modo},
    // Un toque en una caja: true si era para elegirla
    toca(f,e){if(quieto.si||e.shiftKey||!modo&&!e.ctrlKey&&!e.metaKey)return false;l.has(f)?l.delete(f):l.add(f);sonido.da('soltar');pinta();return true},
    mira(vistas){const hay=new Set(vistas.map(t=>t.file));for(const f of l)if(!hay.has(f))l.delete(f);if(quieto.si)limpia();else pinta()},
    muda(c){for(const f of[...l])if(c(f)!==f){l.delete(f);l.add(c(f))}},
    // Las que van con ella, en el orden del tablero; nada si va sola
    con(t){return llevo=l.size>1&&l.has(t.file)?{l:enOrden(l),sitio:new Map([...l].filter(f=>f!==t.file).map(f=>[f,boxes.get(f).p.clone()]))}:null},
    // En abanico detrás de la que se lleva
    sigue(at){let k=0;for(const p of llevo.sitio.values()){k=Math.min(k+1,5);p.set(at.x+.26*k,at.y-.24*k,at.z-.3*k)}},
    tick(){for(const[f,g]of aros){const b=boxes.get(f);g.visible=!!b;if(b){g.position.copy(b.v.g.position);g.position.y+=b.v.h+.17;g.rotation.copy(b.v.g.rotation);g.scale.setScalar(b.s)}}return Infinity},
    async mueve(l0,z,p,slot,zona){let lista=l0,fijas=[];
      if(z==='done'){fijas=lista.filter(t=>t.permanente==='1');lista=lista.filter(t=>t.permanente!=='1');const por=lista.filter(t=>t.status!=='done');if(por.length){const si=await alCerrar(por);if(!si){sonido.da('no');return repasa()}lista=lista.map(t=>tarea(t.file)).filter(t=>t&&(t.status==='done'||si.includes(t)))}}
      if(!lista.length){sonido.da('no');return say('Las tareas permanentes no pasan a «Hecho»: márcalas con «Hecha esta vez».',[],6000)}
      let r,una=true;await aparte(async()=>{r=await mueve(lista,slot,{slots:slots(),cambia:t=>cambia(t,z,p),escribe(t,set,nota,era){const s=una&&z!=='done'?'soltar':'';una=false;return write(t,set,nota,era,s)}})});
      if(r.n)apila({varias:r.varias,orden:r.orden,n:r.n});for(const t of lista)if(!r.mal.some(x=>x.file===t.file))l.delete(t.file);if(!l.size)modo=false;repasa();
      if(!r.n&&!r.mal.length)return;if(!r.varias.length&&r.n)sonido.da('soltar');
      const no=(r.mal.length?` No se ${r.mal.length>1?'movieron':'movió'} ${dice(r.mal)}.`:'')+(fijas.length?` ${fijas.map(t=>`«${t.title}»`).join(', ')}: ${fijas.length>1?'son permanentes y no pasan':'es permanente y no pasa'} a «Hecho».`:'');
      const extra=z==='done'&&r.varias.length?celebra(r.varias.map(x=>x.file)):{dice:'',acts:[]};
      say((r.n?`${r.n} ${r.n>1?'tareas':'tarea'} en «${zona}».`:'')+no+(extra.dice&&' '+extra.dice),extra.acts,no||extra.dice?14000:5000)},
    async deshace(u){let mal;await aparte(async()=>{mal=await deshace(u,{slots:slots(),tarea,escribe:(t,set,nota,era)=>write(t,set,nota,era,'')})});sonido.da('deshacer');repasa();
      const n=u.n-mal.length;say(mal.length?`No se pudo devolver ${dice(mal)}.${n?' Las demás han vuelto.':''}`:n>1?`Las ${n} están otra vez donde estaban.`:'Otra vez en su sitio.',[],mal.length?12000:4000)}}}
