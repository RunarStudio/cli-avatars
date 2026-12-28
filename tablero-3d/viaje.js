// Cómo cambia de sitio una caja. En «suaves» no se desplaza: se apaga donde estaba y aparece en el nuevo.
import {funde} from './fundido.js';
const SALE=200,ENTRA=260,LEJOS=1.2;
const vela=(b,a)=>{b.velo=a;funde(b.v.g,a)};
export const asoma=now=>({t:now-SALE,ya:true});
// Un paso del fundido. Devuelve si sigue
export function salta(b,to,ty,now,llevada){
  if(llevada){if(b.funde){b.funde=null;vela(b,1)}b.p.set(to.x,ty,to.z);return false}
  if(!b.funde&&Math.hypot(to.x-b.p.x,to.z-b.p.z)>LEJOS)b.funde={t:now};const f=b.funde;if(!f){b.p.set(to.x,ty,to.z);return false}
  const s=now-f.t;if(s<SALE&&!f.ya){vela(b,1-s/SALE);return true}
  if(!f.ya){f.ya=true;f.t=Math.max(f.t,now-SALE)}b.p.set(to.x,ty,to.z);const a=Math.min(1,(now-f.t-SALE)/ENTRA);vela(b,Math.max(0,a));if(a<1)return true;b.funde=null;return false}
export const entera=b=>{if(b.funde){b.funde=null;vela(b,1)}};
// En «completas» se desliza por el suelo. Elige por dónde estorba menos y solo se levanta lo justo para pasar por encima de lo que no puede rodear.
const {abs,hypot,min,max,cos,PI}=Math,PASO=.15,ANCHO=3.02,FONDO=1.94,HOLGURA=.1,CUESTA=1.3;
const suave=q=>q*q*q*(q*(q*6-15)+10);
const encima=(x,z,o)=>abs(x-o.x)<ANCHO&&abs(z-o.z)<FONDO;
function parte(l){const r=[{...l[0],d:0}];for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],L=hypot(b.x-a.x,b.z-a.z),n=Math.ceil(L/PASO),d=r.at(-1).d;for(let k=1;k<=n;k++)r.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n,d:d+L*k/n})}return r}
// Redondea las esquinas sin mover los extremos
const lima=r=>r.map((p,i)=>{const n=min(5,i,r.length-1-i);let x=0,z=0;for(let k=-n;k<=n;k++){x+=r[i+k].x;z+=r[i+k].z}return{x:x/(2*n+1),z:z/(2*n+1),d:p.d}});
// de, a: {x,z}. otras: lo que hay en el suelo, [{x,z,h}]. Devuelve los puntos {x,y,z,d}
export function traza(de,a,otras=[]){
  const cerca=(v,s)=>[...new Set(otras.flatMap(o=>[o[v]-s,o[v],o[v]+s]).concat(de[v],a[v]).map(n=>Math.round(n*100)/100))];
  const rutas=[[de,a],...cerca('x',3.28).map(x=>[de,{x,z:de.z},{x,z:a.z},a]),...cerca('z',2.18).map(z=>[de,{x:de.x,z},{x:a.x,z},a])].map(l=>l.filter((p,i)=>!i||i===l.length-1||hypot(p.x-l[i-1].x,p.z-l[i-1].z)>.05));
  let mejor,m=1/0;for(const l of rutas){const r=parte(l);let c=r.at(-1).d+.25*l.length;for(const p of r)for(const o of otras)if(encima(p.x,p.z,o))c+=PASO*(1+2*o.h);if(c<m){m=c;mejor=r}}
  const r=lima(mejor),L=r.at(-1).d,alto=r.map(p=>otras.reduce((h,o)=>encima(p.x,p.z,o)?max(h,o.h+HOLGURA):h,0));
  return r.map((p,i)=>{let y=0;alto.forEach((h,j)=>{if(h<=y)return;const q=r[j].d-p.d,R=max(.01,min(CUESTA,q>0?r[j].d:L-r[j].d));y=max(y,abs(q)<R?h*(.5+.5*cos(PI*q/R)):0)});return{...p,y}})}
// Echa a andar una caja. "y" es la altura a la que estaba
export function sale(b,to,now,otras,giro=0){const l=traza(b.p,to,otras),L=l.at(-1).d;b.ruta={l,L,t:now,y:b.p.y,giro,fin:{x:to.x,z:to.z},T:1e3*min(1.6,max(.6,.5+.06*L))}}
// Un paso. Devuelve si sigue
export function desliza(b,now){const r=b.ruta,q=min(1,max(0,now-r.t)/r.T),d=suave(q)*r.L;let i=1;while(i<r.l.length-1&&r.l[i].d<d)i++;const a=r.l[i-1],c=r.l[i]??a,k=c.d>a.d?min(1,(d-a.d)/(c.d-a.d)):1;
  b.p.set(a.x+(c.x-a.x)*k,a.y+(c.y-a.y)*k+r.y*(1-suave(q))+r.giro*Math.sin(PI*suave(q)),a.z+(c.z-a.z)*k);b.v3.set(0,0,0);if(q<1)return true;b.ruta=null;return false}
