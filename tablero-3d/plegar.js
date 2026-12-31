// Plegar la columna: el botón del borde la quita entera y la devuelve. Con ella plegada, una tarea abierta la trae solo mientras dura.
// index.html pone data-plegada antes de pintar; lo demás es plegar.css.
const $=s=>document.querySelector(s),d=document.documentElement.dataset,DOBLE=500; // ms entre los dos clics de un doble clic

export function crearPliegue({cierra}){
  $('#stage').insertAdjacentHTML('beforeend','<button id="pliega"><svg viewBox="0 0 10 18" aria-hidden="true"><path d="M8 2 2 9l6 7"/></svg></button>');
  const b=$('#pliega'),plegada=()=>'plegada'in d,abierta=()=>['#panel','#bandeja','#debot','#vestidor'].some(s=>$(s)&&!$(s).hidden);let primero=null;
  function pinta(){const se=!plegada()||abierta();b.setAttribute('aria-expanded',se);b.title=se?'Plegar la columna':'Mostrar la columna';b.setAttribute('aria-label',b.title)}
  b.onclick=()=>{const si=!plegada()||abierta();if(si)d.plegada=1;else delete d.plegada;try{si?localStorage.plegada=1:delete localStorage.plegada}catch{}if(si)cierra();pinta()};
  // El primer clic de un doble clic abre la columna y mueve el tablero: el segundo es para la misma caja, no para lo que haya ahora debajo
  for(const t of['pointerdown','click','dblclick'])addEventListener(t,e=>{const p=primero;if(!p||performance.now()-p.en>DOBLE||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6||t==='click'&&!p.dos)return;
    e.stopPropagation();e.preventDefault();p.dos=true;if(t==='click'&&!p.hecho){p.hecho=true;p.doble()}},true);
  pinta();
  return{pinta,get deRato(){return plegada()&&abierta()},
    toca(e,doble){primero=plegada()&&!abierta()?{x:e.clientX,y:e.clientY,en:performance.now(),doble}:null}};
}
