// Los distintivos de una tarea: lo que el dueño le pone para reconocerla de un vistazo. Los mismos en la caja, en la tarjeta de la lista y en la columna.
import {llano} from './filtros.js';
import {fechaEn} from './fecha-paso.js';
const TRAZO={ // en 24 × 24
  silenciada:'M12 2a6 6 0 0 1 6 6v3.2l2.6 4.6V17H3.4v-1.2L6 11.2V8a6 6 0 0 1 6-6zM9.2 18.6h5.6a2.8 2.8 0 0 1-5.6 0z',
  trabajo:'M8.5 5.5V4.2A2.2 2.2 0 0 1 10.7 2h2.6a2.2 2.2 0 0 1 2.2 2.2v1.3H20a2 2 0 0 1 2 2V12h-8v-1.5h-4V12H2V7.5a2 2 0 0 1 2-2zm2.2 0h2.6V4.2h-2.6zM2 14h8v1.5h4V14h8v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
  personal:'M12 2.2L23 11.6l-1.7 1.9L20 12.4V21h-5.7v-6H9.7v6H4v-8.6l-1.3 1.1L1 11.6z',
  favorita:'M12 1.5l3.2 6.9 7.5.9-5.5 5.2 1.4 7.4L12 18.3l-6.6 3.6 1.4-7.4L1.3 9.3l7.5-.9z',
  hijas:'M2 2h12v7H9.5v4H13v-2h9v11h-9v-6H6.5V9H2z',
  fecha:'M7 1.5h2.6v2h4.8v-2H17v2h3a2 2 0 0 1 2 2V8H2V5.5a2 2 0 0 1 2-2h3zM2 10h20v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
  adjunto:'M17.7 7v9.4a5.6 5.6 0 0 1-11.2 0V6.7a3.8 3.8 0 0 1 7.6 0v9.2a2 2 0 0 1-4 0V8'}; // este va a trazo, sin relleno
const dice=n=>n===1?'1 adjunto':n+' adjuntos';
const ORO='#ffc928',FILO='#3a2500';
// Lo adjunto que no es una imagen: una nota de voz, una nota aparte. Un archivo que la nota solo cita no cuenta
export const adjuntos=t=>(t.archivos||[]).filter(a=>a.estado==='ok'&&a.tipo!=='imagen'&&/^adjuntos\//.test(a.cita)).length;
const conFecha=t=>t.status==='done'?'':fechaEn(t.next);
// abiertas: cuántas subtareas suyas siguen sin hacer. Lo sabe quien ve todas las tareas
export const distintivos=(t,{abiertas=0}={})=>[t.favorita&&{k:'favorita',d:'Favorita'},t.silenciada&&{k:'silenciada',d:'Silenciada: no avisa'},t.talla&&{k:'talla',l:t.talla,d:'Tamaño '+t.talla},t.ambito&&{k:t.ambito,d:t.ambito==='trabajo'?'De trabajo':'Personal'},abiertas&&{k:'hijas',d:abiertas===1?'1 subtarea abierta':abiertas+' subtareas abiertas'},conFecha(t)&&{k:'fecha',d:`El siguiente paso habla de una fecha: «${conFecha(t)}»`},adjuntos(t)&&{k:'adjunto',d:dice(adjuntos(t))}].filter(Boolean);

// Los que quepan en tope, en fila. Devuelve lo que ocupan
export function dibujaDistintivos(g,l,x,y,alto,tope,tinta,letra){
  const hueco=alto*.14,n=Math.min(l.length,Math.floor((tope+hueco)/(alto+hueco)));if(n<1)return 0;
  l.slice(0,n).forEach(({k,l:s},i)=>{const oro=k==='favorita',m=oro?0:alto*.09,e=(alto-2*m)/24,p=!s&&new Path2D(TRAZO[k]);g.save();g.translate(x+i*(alto+hueco),y);
    if(!oro){g.fillStyle=tinta;g.globalAlpha=.2;g.beginPath();g.roundRect(0,0,alto,alto,alto*.2);g.fill();g.globalAlpha=1}
    if(s){g.font=`800 ${alto*.8}px ${letra}`;g.fillText(s,(alto-g.measureText(s).width)/2,alto*.79);return g.restore()}
    g.translate(m,m);g.scale(e,e);if(oro){g.lineJoin='round';g.lineWidth=2.6;g.strokeStyle=FILO;g.stroke(p);g.fillStyle=ORO}if(k==='adjunto'){g.lineCap=g.lineJoin='round';g.lineWidth=2.5;g.strokeStyle=tinta;g.stroke(p)}else g.fill(p);
    if(k==='silenciada'){g.lineCap='round';g.globalCompositeOperation='destination-out';g.lineWidth=6;g.beginPath();g.moveTo(3,2);g.lineTo(21,21);g.stroke();g.globalCompositeOperation='source-over';g.strokeStyle=tinta;g.lineWidth=2.6;g.stroke()}g.restore()});
  return n*(alto+hueco)-hueco}
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path${k==='adjunto'?' class="tacha"':''} fill-rule="evenodd" d="${TRAZO[k]}"/>${k==='silenciada'?'<path class="tacha" d="M3 2l18 19"/>':''}</svg>`;
export const htmlProyecto=(n,esc)=>`<span class="proy"><i style="background:${fondoProyecto(n)}"></i>${esc(n)}</span>`;
// En el resumen de la columna, siempre y con su cuenta
export const htmlAdjuntos=t=>adjuntos(t)?`<span class="con-adjunto"><i class="dist">${svg('adjunto')}</i>${dice(adjuntos(t))}</span>`:'';
export const htmlDistintivos=t=>{const l=distintivos(t);return l.length?`<span class="dists">${l.map(({k,l:s,d})=>`<i class="dist ${k}" role="img" aria-label="${d}" title="${d}">${s||svg(k)}</i>`).join('')}</span>`:''};

// Un proyecto, siempre del mismo color y en todos los aparatos: sale de su nombre. Lejos de los de las IAs y de los estados; la mitad van a trozos
const COLORES=['#12b5ad','#f36fb0','#d8e04a','#8a5a30','#f4efe0','#8a9299','#8c1f5c','#a5e3f0'];
export function colorProyecto(n){let h=2166136261;for(const c of llano(n.trim()))h=Math.imul(h^c.codePointAt(0),16777619)>>>0;h=Math.imul(h^h>>>15,2246822519);h=(h^h>>>13)>>>0;return{c:COLORES[h%8],trozos:!!(h>>>3&1)}}
export function dibujaFranja(g,n,x,y,w,h,tinta){const{c,trozos}=colorProyecto(n),paso=h/5;g.save();g.globalAlpha=.55;g.fillStyle=tinta;g.fillRect(x-4,y-4,w+8,h+8);g.globalAlpha=1;if(trozos){g.fillStyle='#17131a';g.fillRect(x,y,w,h)}g.fillStyle=c;for(let i=0;i<(trozos?5:1);i++)g.fillRect(x,y+i*paso,w,trozos?paso*.68:h);g.restore()}
// La misma, de fondo en la página: vertical en la tarjeta y como muestra junto al nombre
export const fondoProyecto=n=>{const{c,trozos}=colorProyecto(n);return trozos?`linear-gradient(${c} 68%,#17131a 0) 0 0/100% 20%`:c};
