// El orden a mano dentro de una columna: soltar entre dos cajas abre hueco y las demás se corren; «Subir» y «Bajar» hacen lo mismo sin arrastrar. Sin escena.
// otros: [{f,i}] las que ya están. suyos: huecos que dejan en esa columna las n que llegan. en: hueco pedido. fijas: cuántas fijadas van delante. cabe: huecos del suelo.
// Devuelve el hueco de cada una de las n y el de las que se corren
export function acomoda({otros,suyos=[],n=1,en=0,fijas=0,cabe=Infinity}){
  const l=[...otros].sort((a,b)=>a.i-b.i),choca=l.some(o=>o.i===en);let pos=l.map(o=>o.i);en=Math.max(en,fijas);
  const antes=choca?suyos.filter(h=>h<en&&h>=fijas):[];if(antes.length){pos=pos.map(x=>x<en?x-antes.filter(h=>h<x).length:x);en-=antes.length}
  const corte=pos.filter(x=>x<en).length,quiere=[...pos.slice(0,corte),...Array.from({length:n},(_,j)=>en+j),...pos.slice(corte)];
  let i=fijas-1;const van=quiere.map(q=>i=Math.max(i+1,q));
  // Si caben todas, ninguna se sale del suelo
  if(fijas+van.length<=cabe)for(let k=van.length,tope=cabe-1;k--;tope=van[k]-1)van[k]=Math.min(van[k],tope);
  const suelto=van.splice(corte,n);return{suelto,corren:Object.fromEntries(l.map((o,k)=>[o.f,van[k]]).filter(([,x],k)=>x!==l[k].i))}}
// El hueco que se pide al soltar en «p»: la mitad de acá de una caja es el sitio siguiente
export function hueco(p,sitios,ocupada,columnas){let b=0,m=1/0;sitios.forEach(([x,z],i)=>{const d=Math.hypot(x-p.x,z-p.z);if(d<m){m=d;b=i}});
  return ocupada(b)&&(columnas>1?p.x>sitios[b][0]:p.z>sitios[b][1])?b+1:b}
// Con quién se cambia al subir (-1) o bajar (1). zona: las que se ven de su columna
export const vecina=(t,zona,d,sitio)=>{if(t.fijada||t.status==='done')return;const l=zona.filter(x=>!x.fijada).sort((a,b)=>sitio(a)-sitio(b));return l[l.findIndex(x=>x.file===t.file)+d]};
// Pone esos sitios y devuelve los de antes, para «Deshacer»
export function pon(slots,sitios){const era={};for(const f in sitios){era[f]=slots[f];slots[f]=sitios[f]}return era}
// Al deshacer, solo vuelve quien sigue en la misma columna
export function vuelve(slots,era){for(const f in era)if(era[f]&&slots[f]?.c===era[f].c)slots[f]=era[f]}
export const botones=(t,zona,sitio)=>t.fijada||t.status==='done'?'':[['psube','Subir',-1],['pbaja','Bajar',1]].map(([id,l,d])=>`<button id="${id}"${vecina(t,zona,d,sitio)?'':' disabled'}>${l}</button>`).join('');
