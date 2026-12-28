// La caja elegida con el teclado: las flechas pasan a la vecina, Intro la abre y Esc la suelta. Es el foco de su botón en #keys, así que un lector de pantalla dice su título y su zona.
import {aro} from './tocada.js';
const $=s=>document.querySelector(s),FLECHAS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
// La más cercana hacia ese lado, tal como se ven con ese giro. l: [{f,x,z}] en el suelo; lo que se desvía cuesta el doble
export function vecina(l,f,[dx,dz],az=0){const c=Math.cos(az),n=Math.sin(az),v=b=>[b.x*c-b.z*n,b.x*n+b.z*c],de=l.find(b=>b.f===f);if(!de)return;const[x0,y0]=v(de);let mejor,m=1/0;
  for(const b of l){const[x,y]=v(b),va=(x-x0)*dx+(y-y0)*dz,fuera=Math.abs((x-x0)*dz)+Math.abs((y-y0)*dx);if(va<.3||fuera>va*3)continue;const d=va+2*fuera;if(d<m){m=d;mejor=b.f}}return mejor}
// La primera al leer: de arriba abajo y de izquierda a derecha
export const primera=(l,az=0)=>{const c=Math.cos(az),n=Math.sin(az);return l.map(b=>({f:b.f,x:b.x*c-b.z*n,y:b.x*n+b.z*c})).sort((a,b)=>Math.abs(a.y-b.y)>1?a.y-b.y:a.x-b.x)[0]?.f};

export function crearElegida({scene,BW,BD,boxes,esc,az,plano,apagada,seVe,centra,zona,abre,sel,ocupado,despierta}){
  const k=$('#keys'),g=aro(BW,BD,[[.06,.62,'#101418',.7,0],[.14,.13,'#ffffff',1,.01],[.44,.13,'#ffffff',1,.01]]);scene.add(g);let f='',vuelve='',ult='';
  const sitios=()=>[...boxes.values()].filter(b=>!apagada(b.t)).map(b=>({f:b.t.file,x:b.to.x,z:b.to.z})),boton=f=>[...k.children].find(b=>b.dataset.k===f);
  const elige=x=>{const b=x&&boton(x);if(!b)return false;b.focus({preventScroll:true});return true};
  // Una sola parada de tabulador: la última elegida, la abierta o la primera que se ve
  function parada(){const l=sitios(),x=[f,ult,sel()].find(x=>x&&boton(x))||primera(l.filter(b=>seVe(boxes.get(b.f).t)),az())||k.firstChild?.dataset.k;for(const b of k.children)b.tabIndex=plano()||b.dataset.k===x?0:-1;return x}
  k.addEventListener('focusin',e=>{const x=e.target.dataset.k;if(!x)return;f=ult=x;vuelve='';parada();const t=boxes.get(x)?.t;if(t&&!plano()&&!seVe(t))centra(t);despierta()});
  k.addEventListener('focusout',()=>{f='';despierta()});
  k.onclick=e=>{const x=e.target.dataset.k;if(x){abre(x);vuelve=x;$('#panel button,#panel textarea')?.focus()}};
  addEventListener('pointerdown',()=>vuelve='');
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||plano()||ocupado()||document.querySelector('dialog[open]'))return;
    if(f){if(e.key==='Escape'){e.stopImmediatePropagation();boton(f)?.blur()}const d=!e.shiftKey&&FLECHAS[e.key];if(d){e.preventDefault();e.stopImmediatePropagation();elige(vecina(sitios(),f,d,az()))}}
    else if(e.key==='Enter'&&document.activeElement===document.body){e.preventDefault();elige(parada())}},true);
  // Al cerrar con el teclado la que se abrió desde aquí, se vuelve a su caja
  addEventListener('keydown',()=>vuelve&&setTimeout(()=>{if(vuelve&&!sel()){const x=vuelve;vuelve='';elige(x)}}));
  return{get file(){return f},
    // Los botones, uno por tarea; si el elegido sigue, no pierde el foco
    pinta(vistas){const s=vistas.map(t=>t.file+zona(t)).join('|');if(k.dataset.s!==s){const era=f;k.dataset.s=s;k.innerHTML=vistas.map(t=>`<button data-k="${esc(t.file)}">${esc(t.title)}, en ${esc(zona(t))}</button>`).join('');if(era)elige(era)}},
    parada,muda(c){f=c(f);ult=c(ult);vuelve=c(vuelve)},
    tick(){const b=!plano()&&f&&boxes.get(f);g.visible=!!b;if(b){g.position.copy(b.v.g.position);g.position.y+=b.v.h+.15;g.rotation.copy(b.v.g.rotation);g.scale.setScalar(b.s)}return Infinity}}}
