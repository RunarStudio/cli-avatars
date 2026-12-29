// «Alto contraste»: por encima de cualquier skin. Los colores de la página están en contraste.css; aquí, las caras de las cajas y los rótulos del suelo.
// Sigue al sistema (prefers-contrast) hasta que se elige.
import {SKINS} from './skins.js';
const r=document.documentElement,mq=matchMedia('(prefers-contrast: more)');
const elegido=()=>{try{return localStorage.contraste}catch{}},toca=()=>(elegido()??(mq.matches?'1':'0'))==='1';
const off=t=>t.status==='done'||t.status==='parked';
const CLARO={claro:true,
  cara(g,w,h,t){g.fillStyle=off(t)?'#cfcfcf':'#ffffff';g.fillRect(0,0,w,h);return{tinta:'#000000',sombra:null}},
  remate(g,w,h){g.strokeStyle='#000000';g.lineWidth=14;g.strokeRect(7,7,w-14,h-14)},
  caraLosa(g,w,h){g.fillStyle='#000000';g.fillRect(0,0,w,h);return{tinta:'#ffffff',sombra:null,marco:'#ffffff',luz:null}},
  rotulo(g,txt,x,y,s,{letra,align='left'}){g.font=`700 ${s}px ${letra}`;g.textAlign=align;g.textBaseline='middle';const a=g.measureText(txt).width;g.fillStyle='#000000';g.beginPath();g.roundRect((align==='left'?x:x-a)-s*.14,y-s*.56,a+s*.28,s*1.12,s*.18);g.fill();g.fillStyle='#ffffff';g.fillText(txt,x,y)}};
const SUYO=new Map(Object.values(SKINS).map(s=>[s,Object.fromEntries(Object.keys(CLARO).map(k=>[k,s[k]]))]));
let si=false;
function pon(){si=toca();if(si)r.dataset.contraste='1';else delete r.dataset.contraste;for(const[s,suyo]of SUYO)Object.assign(s,si?CLARO:suyo)}
pon();
export const contraste={get si(){return si}};

export function crearContraste({cambia}){let i;const dice=()=>{i.checked=si;document.querySelector('#contraste p').textContent='Texto, bordes y cajas más marcados, con la skin que tengas. Los colores de cada IA y de cada estado no cambian de significado.'+(elegido()===undefined&&mq.matches?' Encendido porque lo pide tu sistema.':'')},
    mira=()=>{const antes=si;pon();dice();if(si!==antes)cambia()};
  mq.addEventListener('change',()=>i&&mira());
  return{parte:{html:'<section id="contraste"><h3>Alto contraste</h3><label><input type="checkbox" role="switch">Alto contraste</label><p></p></section>',alAbrir:dice,
    lista(){i=document.querySelector('#contraste input');dice();i.onchange=()=>{try{localStorage.contraste=i.checked?'1':'0'}catch{}mira()}}}}}
