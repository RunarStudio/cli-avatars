// Las casillas de una nota: cuántas hay marcadas, y su cuenta en la caja. Sin DOM: la prueba casillas.test.js.
// Una línea de lista: sangría, marca, lo de dentro de la casilla y el texto. Con ella pinta la nota index.html
export const ITEM=/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)/;
// Por línea, el bloque de código en el que está: {marca, ini, fin}; fin falta si nadie lo cierra
export function vallas(L){let v=null;return L.map((l,i)=>{const m=/^\s*(`{3,}(?!.*`)|~{3,})\s*(.*)/.exec(l);if(!v)return m?v={marca:m[1],ini:i}:null;
  const suya=v;if(m&&!m[2]&&m[1][0]===v.marca[0]&&m[1].length>=v.marca.length){v.fin=i;v=null}return suya})}
export function cuenta(texto){const L=texto.split(/\r?\n/),V=vallas(L),l=L.map((l,i)=>!V[i]&&ITEM.exec(l)?.[3]).filter(Boolean);return{hechas:l.filter(c=>c!==' ').length,total:l.length}}

export function midePasos(g,{hechas,total},tope,letra){const fin=hechas===total,s=(fin?'✓ ':'')+hechas+'/'+total;let px=88;do g.font=`600 ${px}px ${letra}`;while(g.measureText(s).width>tope-48&&(px-=6)>40);return{fin,s,px,w:g.measureText(s).width+48}}
// «3/5» con su barra, en ancho como mucho; con todo hecho, los colores al revés y ✓. Devuelve lo que ocupa
export function dibujaPasos(g,{hechas,total},x,y,tope,{tinta,papel,letra}){
  const{fin,s,px,w}=midePasos(g,{hechas,total},tope,letra),alto=104;
  g.fillStyle=tinta;g.globalAlpha=fin?1:.15;g.beginPath();g.roundRect(x,y,w,alto,16);g.fill();
  if(!fin){g.globalAlpha=.3;g.fillRect(x+20,y+85,w-40,10);g.globalAlpha=1;g.fillRect(x+20,y+85,(w-40)*hechas/total,10)}
  g.globalAlpha=1;g.fillStyle=fin?papel:tinta;g.fillText(s,x+24,y+(fin?52:42)+px*.36);return w}
