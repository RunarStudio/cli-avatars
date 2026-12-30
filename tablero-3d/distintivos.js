// Los distintivos de una tarea: lo que el dueño le pone para reconocerla de un vistazo. Los mismos en la caja, en la tarjeta de la lista y en la columna.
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
export const htmlDistintivos=t=>{const l=distintivos(t);return l.length?`<span class="dists">${l.map(({k,d})=>`<i class="dist ${k}" role="img" aria-label="${d}" title="${d}">${svg(k)}</i>`).join('')}</span>`:''};
