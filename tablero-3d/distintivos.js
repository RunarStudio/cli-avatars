// Los distintivos de una tarea: lo que el dueño le pone para reconocerla de un vistazo. Los mismos en la caja, en la tarjeta de la lista y en la columna.
import {llano} from './filtros.js';
const TRAZO={ // en 24 × 24
  favorita:'M12 1.5l3.2 6.9 7.5.9-5.5 5.2 1.4 7.4L12 18.3l-6.6 3.6 1.4-7.4L1.3 9.3l7.5-.9z'};
const ORO='#ffc928',FILO='#3a2500';
export const distintivos=t=>[t.favorita&&{k:'favorita',d:'Favorita'}].filter(Boolean);

// Los que quepan en tope, en fila. Devuelve lo que ocupan
export function dibujaDistintivos(g,l,x,y,alto,tope){
  const hueco=alto*.14,n=Math.min(l.length,Math.floor((tope+hueco)/(alto+hueco)));if(n<1)return 0;
  l.slice(0,n).forEach(({k},i)=>{g.save();g.translate(x+i*(alto+hueco),y);g.scale(alto/24,alto/24);const p=new Path2D(TRAZO[k]);g.lineJoin='round';g.lineWidth=2.6;g.strokeStyle=FILO;g.stroke(p);g.fillStyle=ORO;g.fill(p);g.restore()});
  return n*(alto+hueco)-hueco}
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZO[k]}"/></svg>`;
export const htmlProyecto=(n,esc)=>`<span class="proy"><i style="background:${fondoProyecto(n)}"></i>${esc(n)}</span>`;
export const htmlDistintivos=t=>{const l=distintivos(t);return l.length?`<span class="dists">${l.map(({k,d})=>`<i class="dist ${k}" role="img" aria-label="${d}" title="${d}">${svg(k)}</i>`).join('')}</span>`:''};

// Un proyecto, siempre del mismo color y en todos los aparatos: sale de su nombre. Lejos de los de las IAs y de los estados; la mitad van a trozos
const COLORES=['#12b5ad','#f36fb0','#d8e04a','#8a5a30','#f4efe0','#8a9299','#8c1f5c','#a5e3f0'];
export function colorProyecto(n){let h=2166136261;for(const c of llano(n.trim()))h=Math.imul(h^c.codePointAt(0),16777619)>>>0;h=Math.imul(h^h>>>15,2246822519);h=(h^h>>>13)>>>0;return{c:COLORES[h%8],trozos:!!(h>>>3&1)}}
export function dibujaFranja(g,n,x,y,w,h,tinta){const{c,trozos}=colorProyecto(n),paso=h/5;g.save();g.globalAlpha=.55;g.fillStyle=tinta;g.fillRect(x-4,y-4,w+8,h+8);g.globalAlpha=1;if(trozos){g.fillStyle='#17131a';g.fillRect(x,y,w,h)}g.fillStyle=c;for(let i=0;i<(trozos?5:1);i++)g.fillRect(x,y+i*paso,w,trozos?paso*.68:h);g.restore()}
// La misma, de fondo en la página: vertical en la tarjeta y como muestra junto al nombre
export const fondoProyecto=n=>{const{c,trozos}=colorProyecto(n);return trozos?`linear-gradient(${c} 68%,#17131a 0) 0 0/100% 20%`:c};
