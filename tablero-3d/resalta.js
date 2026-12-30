// La palabra que se busca, marcada en los títulos: en la caja se dibuja; en la lista y en «Por responder» la marca el navegador, sin tocar la tarjeta.
const $=s=>document.querySelector(s),TINTA='#101418',MARCA='#ffe14a';

// Dónde está q en s, [desde,hasta] en las letras de s, con la misma manga ancha que la búsqueda (llano)
export function tramos(s,q,llano){q=llano(q.trim());if(!q)return[];let l='';const de=[];let i=0;for(const c of s){const x=llano(c);l+=x;for(let n=x.length;n--;)de.push([i,i+c.length]);i+=c.length}
  const r=[];for(let k=l.indexOf(q);k>=0;k=l.indexOf(q,k+q.length)){let fin=de[k+q.length-1][1];while(/^\p{M}/u.test(s.slice(fin)))fin++;r.push([de[k][0],fin])}return r}
// Lo mismo, repartido en las líneas en que se ha partido el título
export function porLineas(titulo,lineas,q,llano){const t=tramos(titulo,q,llano);let p=0;return lineas.map(l=>{const n=l.endsWith('…')&&!titulo.startsWith(l,p)?l.length-1:l.length,a=p;p+=n;while(titulo[p]===' ')p++;
  return t.map(([x,y])=>[Math.max(x-a,0),Math.min(y-a,n)]).filter(([x,y])=>y>x)})}

export function crearResalta({boxes,cara,llano,despierta}){
  const q=()=>$('#q').value,puesta=new Map(),clave=t=>{const l=tramos(t.title,q(),llano);return l.length?JSON.stringify(l):''};
  // Sobre las líneas ya escritas: x, la primera línea en y, cada una a paso de la otra
  function dibuja(g,t,lineas,x,y,paso,z){const k=clave(t);puesta.set(t.file,k);if(!k)return;const tinta=g.fillStyle;
    porLineas(t.title,lineas,q(),llano).forEach((l,i)=>{for(const[a,b]of l){const s=lineas[i],x0=x+g.measureText(s.slice(0,a)).width,w=g.measureText(s.slice(0,b)).width+x-x0;g.fillStyle=MARCA;g.beginPath();g.roundRect(x0-6,y+i*paso-z*.84,w+12,z*1.08,z*.12);g.fill();g.fillStyle=TINTA;g.fillText(s.slice(a,b),x0,y+i*paso)}});g.fillStyle=tinta}
  function tarjetas(){const h=globalThis.CSS?.highlights;if(!h)return;h.delete('busca');if(!q().trim())return;
    const r=[];for(const e of document.querySelectorAll('#lista .tit,#bandeja .tit'))for(const n of e.childNodes)if(n.nodeType===3)for(const[a,b]of tramos(n.data,q(),llano)){const x=new Range();x.setStart(n,a);x.setEnd(n,b);r.push(x)}if(r.length)h.set('busca',new Highlight(...r))}
  const ojo=new MutationObserver(tarjetas);let dicho='',turno=0;
  // Solo se redibujan las cajas a las que les cambia la marca, unas pocas por fotograma para no frenar al que escribe
  function cajas(){turno=0;const tope=performance.now()+8;for(const b of boxes.values())if(clave(b.t)!==(puesta.get(b.t.file)||'')){if(performance.now()>tope){turno=requestAnimationFrame(cajas);break}const m=b.v.top.material;m.map.dispose();m.map=cara(b.t)}despierta()}
  function pinta(){if(q()===dicho)return;dicho=q();ojo.disconnect();if(dicho.trim())for(const s of['#lista','#bandeja'])ojo.observe($(s),{childList:true,subtree:true});tarjetas();turno||=requestAnimationFrame(cajas)}
  return{dibuja,pinta};
}
