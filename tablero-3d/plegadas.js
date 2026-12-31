// Columnas plegadas a una franja, en el tablero y en la «Lista» de escritorio. Se guardan en este navegador. La prueba, plegadas.test.js.
import {telefono} from './movil.js';
export const ARRIBA=['mine','claude','wait'],TODAS=[...ARRIBA,'parked','done'],FINA=1.1;
// Una de las tres de arriba siempre queda abierta: ellas dan el ancho del tablero
export const cabe=l=>ARRIBA.some(n=>!l.includes(n));
export const sanea=l=>{l=Array.isArray(l)?TODAS.filter(n=>l.includes(n)):[];return cabe(l)?l:[]};
export const alterna=(l,n)=>{const s=l.includes(n)?l.filter(x=>x!==n):sanea([...l,n]);return s.length?s:l.includes(n)?[]:l};

// Dónde va cada columna y cuántas cajas le caben a lo ancho. paso: una caja con su hueco; zg: entre columnas; sin: no hay zona de «Aparcado»
export function reparte({l,cols,paso,borde,zg,sin}){
  const ancho=c=>c*paso+borde,caben=w=>Math.max(1,Math.floor((w-borde)/paso+1e-6)),f=n=>l.includes(n),r={};let x=0;
  for(const n of ARRIBA){const w=f(n)?FINA:ancho(cols);r[n]={x,w,cols,fina:f(n)};x+=w+zg}
  const W=x-zg,baja=(sin||f('parked'))&&f('done');let pw,dw;
  if(sin)dw=W;else if(baja)dw=(W-zg)/2;else if(f('parked'))dw=W-zg-FINA;else if(f('done'))dw=FINA;else dw=ancho(l.length?Math.max(1,Math.round(caben(W-zg-borde)/3)):cols);
  if(!sin){pw=W-zg-dw;r.parked={x:0,w:pw,cols:caben(pw),fina:f('parked')}}
  r.done={x:W-dw,w:dw,cols:caben(dw),fina:f('done')};
  return{W,baja,r}}

export function crearPlegadas({store,cambia}){
  let l=sanea(store.get('columnas-plegadas'));const pon=s=>{if(s===l)return false;l=s;store.set('columnas-plegadas',l);cambia();return true};
  const tiene=n=>!telefono()&&l.includes(n);
  return{tiene,get lista(){return telefono()?[]:l},puede:n=>!telefono()&&TODAS.includes(n)&&(l.includes(n)||alterna(l,n)!==l),alterna:n=>pon(alterna(l,n)),abre:n=>tiene(n)&&pon(alterna(l,n))};
}
