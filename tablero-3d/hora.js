// La luz del tablero según la hora de este aparato, o siempre de día o de noche. Solo cambia luces y tintes: el paisaje no se rehace.
import * as T from 'three';
import {SKIN,SKINS} from './skins.js';
const $=s=>document.querySelector(s),MODOS={reloj:'Según la hora',dia:'Siempre de día',noche:'Siempre de noche'};
// cielo: arriba, abajo y fuerza; sol: color, fuerza y de dónde viene; papel: tinte de lo que no recibe luz, como los títulos; fondo: lo que se ve más allá del suelo; piso: cuánto brillan solos los pisos de color, para que de noche se distingan
const suya=s=>({cielo:s.hemi,sol:[...s.sol,[-11,24,9]],papel:'#ffffff',fondo:s.fondo}); // la de la skin, y la única de una que no esté aquí
const LUCES={
  pradera:{
    dia:{...suya(SKINS.pradera),piso:0},
    alba:{cielo:['#e9dcf6','#5f6a3a',1.55],sol:['#ffcfa0',2.7,[15,16,9]],papel:'#fff4ea',fondo:'#5a8034',piso:0},
    ocaso:{cielo:['#dcbfe0','#565c3a',1.35],sol:['#ffab6b',2.6,[-19,13,9]],papel:'#ffeedd',fondo:'#5f7030',piso:.06},
    noche:{cielo:['#7f9cff','#15233f',.95],sol:['#a9c3ff',.85,[-9,24,8]],papel:'#bcc8ec',fondo:'#132a2c',piso:.42}},
  // Siempre atardece: de día algo más claro, de noche más hondo
  synthwave:{
    dia:{cielo:['#d3c2ff','#4a1a90',1.75],sol:['#ffe2ee',2.4,[-11,24,9]],papel:'#ffffff',fondo:'#140738'},
    ocaso:suya(SKINS.synthwave),
    noche:{cielo:['#9f94ff','#2a0f66',1.15],sol:['#d3b8ff',1.6,[-11,24,9]],papel:'#e9e4ff',fondo:'#050114'}},
  playa:{
    dia:{...suya(SKINS.playa),piso:.34},
    alba:{cielo:['#f3dcea','#a98a5c',1.45],sol:['#ffc89a',2.7,[15,16,9]],papel:'#fff2e6',fondo:'#2b8c98',piso:.34},
    ocaso:{cielo:['#e6bfd0','#9a6f4a',1.3],sol:['#ff9a58',2.8,[-19,13,9]],papel:'#ffe9d6',fondo:'#2a6f84',piso:.38},
    noche:{cielo:['#8fabff','#34405c',1.15],sol:['#b4ccff',.95,[-9,24,8]],papel:'#c3d0f2',fondo:'#08293a',piso:.6}},
};
// A qué hora está cada luz; entre dos se pasa de una a otra
const DIA=[[0,'noche'],[6,'noche'],[7.25,'alba'],[8.75,'dia'],[18.5,'dia'],[20.25,'ocaso'],[21.75,'noche'],[24,'noche']];
const mezcla=(a,b,k)=>typeof a==='number'?a+(b-a)*k:a[0]==='#'?new T.Color(a).lerp(new T.Color(b),k):a.map((x,i)=>mezcla(x,b[i],k));
function luz(h){const L=LUCES[SKIN.id]??{ocaso:suya(SKIN)},i=DIA.findIndex(([x])=>x>h),[x0,a]=DIA[i-1],[x1,b]=DIA[i],k=(h-x0)/(x1-x0),s=k*k*(3-2*k),A=L[a]??L.ocaso,B=L[b]??L.ocaso;
  return{clave:[SKIN.id,a,b,a===b?0:s.toFixed(3)].join(),...Object.fromEntries(Object.keys(A).map(c=>[c,mezcla(A[c],B[c],s)]))}}

export function crearHora({store,cielo,sol,resto,despierta}){
  const papel=new T.Color('#fff');let clave='',reloj=0;
  const modo=()=>MODOS[store.get('hora','reloj')]?store.get('hora','reloj'):'reloj',ahora=()=>{const d=new Date();return d.getHours()+d.getMinutes()/60};
  // Cada minuto mira la hora; solo pide un fotograma si la luz ha cambiado
  function mira(){if(cambia())despierta(1)}
  function cambia(){clearTimeout(reloj);if(!document.hidden&&modo()==='reloj')reloj=setTimeout(mira,60100-Date.now()%6e4);const l=luz({dia:12,noche:0}[modo()]??ahora());if(l.clave===clave)return false;clave=l.clave;
    cielo.color.set(l.cielo[0]);cielo.groundColor.set(l.cielo[1]);cielo.intensity=l.cielo[2];sol.color.set(l.sol[0]);sol.intensity=l.sol[1];sol.position.set(...l.sol[2]);papel.set(l.papel);SKIN.tinte?.value.setRGB(papel.r**2,papel.g**2,papel.b**2);resto(l);return true}
  document.addEventListener('visibilitychange',mira);addEventListener('storage',e=>{if(e.key==='hora'||e.key===null){mira();pinta()}});
  const pinta=()=>{for(const i of document.querySelectorAll('#hora input'))i.checked=i.value===modo();const p=$('#hora p');if(p)p.textContent=SKIN.id==='mazmorra'?'En la Mazmorra no hay día ni noche: la luz es la de las antorchas. Lo que elijas vale para las otras skins.':SKIN.id==='cyberpunk'?'En Cyberpunk siempre es de noche: la luz es la del neón. Lo que elijas vale para las otras skins.':SKIN.id==='synthwave'?'En Synthwave siempre atardece: solo cambian un poco el cielo y la luz.':'Amanece sobre las siete y anochece sobre las nueve, con el reloj de este aparato.'};
  return{papel,pon(){pinta();return cambia()},
    parte:{html:`<section id="hora"><h3 id="hora-t">Día y noche</h3><div class="lados" role="radiogroup" aria-labelledby="hora-t">${Object.entries(MODOS).map(([m,n])=>`<label class="${m}"><i></i><input type="radio" name="hora" value="${m}">${n}</label>`).join('')}</div><p></p></section>`,
      alAbrir:pinta,lista(){$('#hora .lados').onchange=e=>{store.set('hora',e.target.value);mira()};pinta()}}};
}
document.head.insertAdjacentHTML('beforeend',`<style>#hora p{margin:10px 0 0;color:var(--mute);font-size:14px}#hora .lados{grid-template-columns:repeat(3,1fr)}#hora .lados label{padding:9px 10px;line-height:1.25}#hora .lados input{flex:none}#hora .lados i{width:26px;height:26px;border-radius:50%;background:#ffd45e}#hora .noche i{background:radial-gradient(circle at 70% 32%,#22304f 52%,#c9d6ff 55%)}#hora .reloj i{background:linear-gradient(90deg,#ffd45e 50%,#40558c 50%)}@media(max-width:560px){#hora .lados{grid-template-columns:1fr}}</style>`);
