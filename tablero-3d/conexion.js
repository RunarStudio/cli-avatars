// La franja «Sin conexión con el servidor». Sale con dos lecturas falladas seguidas, o al momento si un guardado no llega, y se va sola con la primera respuesta buena.
import {MOVIL,CAIDO} from './movil.js';
const $=s=>document.querySelector(s),FALTA={
  red:['Sin conexión con el servidor',CAIDO],
  error:['El servidor responde con un error','Ves lo último que se pudo leer. El motivo está en la ventana del servidor'+(MOVIL?', en tu PC':'')+'. Sigo probando.']};
// Un error con el formato del servidor es suyo. Otra respuesta es de quien está en medio: Tailscale contesta 502 si el tablero no está abierto
export const esSuya=r=>/json/.test(r.headers.get('content-type')||'');

export function crearConexion(){
  $('header').insertAdjacentHTML('afterbegin','<div id="caida" hidden><span role="status"></span><button aria-expanded="false" aria-controls="caida-que">Qué hacer</button><p id="caida-que" hidden></p></div>');
  const el=$('#caida'),[txt,b,que]=el.children;let fallos=0,hay='',muestra=false;
  function pinta(){const f=hay||(muestra?'red':'');el.hidden=!f;if(f&&txt.textContent!==FALTA[f][0]){[txt.textContent,que.textContent]=FALTA[f]}if(!f){txt.textContent='';abre(false)}mide()}
  const mide=()=>document.documentElement.style.setProperty('--caida',el.hidden?'0px':el.offsetHeight+8+'px'),abre=si=>{que.hidden=!si;b.setAttribute('aria-expanded',si);mide()};
  b.onclick=()=>abre(que.hidden);
  return{get hay(){return !!hay},
    falla(suya){if(++fallos>1||hay)hay=suya?'error':'red';pinta()},
    corta(){hay='red';pinta()},
    // true si se acaba de recuperar: hay que ponerse al día
    bien(){const antes=!!hay;fallos=0;hay='';if(antes)pinta();return antes},
    ensena(si){if(muestra!==si){muestra=si;pinta()}}}; // para el recorrido
}
