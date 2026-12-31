// Los resultados de los filtros y la búsqueda, de uno en uno: ‹ y › en su aviso, en el orden en que se ven. La prueba resultados.test.js.
// El que toca: al pasar del último se vuelve al primero, y al revés. Sin ninguno aún, el primero o el último
export const paso=(l,f,d)=>{const i=l.indexOf(f);return l[i<0?d>0?0:l.length-1:(i+d+l.length)%l.length]};

// orden(): las tareas que cumplen, como se ven. Con una abierta se abre la otra; si no, solo se va a ella
export function crearResultados({orden,sel,abre,va}){
  const $=s=>document.querySelector(s);let en='';
  $('#filtrado>span').insertAdjacentHTML('afterend','<span id="pasares" role="group" aria-label="Pasar por los resultados"><button data-d="-1" aria-label="Resultado anterior" title="Resultado anterior">‹</button><small role="status"></small><button data-d="1" aria-label="Resultado siguiente" title="Resultado siguiente">›</button></span>');
  function pinta(){en=sel()||en;const l=orden().map(t=>t.file),i=l.indexOf(sel()||en),e=$('#pasares');e.hidden=l.length<2;e.children[1].textContent=i<0?'':`${i+1}/${l.length}`}
  $('#pasares').onclick=e=>{const d=+e.target.closest('button')?.dataset.d;if(!d)return;const l=orden(),f=paso(l.map(t=>t.file),sel()||en,d),t=l.find(t=>t.file===f);if(!t)return;en=f;sel()?abre(t):va(t);pinta()};
  return{pinta,muda(c){en=c(en)}};
}
