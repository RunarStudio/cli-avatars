// «Rendimiento», en «Ajustes»: el ahorro de batería y qué calidad hay puesta. Solo mira, y con la ventana abierta: no pide fotogramas.
import {PASOS} from './calidad.js';
const seg=ms=>(ms/1e3).toLocaleString('es',{maximumFractionDigits:1,minimumFractionDigits:1})+' segundos';
export const diceRitmo=r=>r.enReposo?'En reposo'+(r.porSegundo?`. Al moverse, ${r.porSegundo} por segundo`:''):r.porSegundo?r.porSegundo+' por segundo':'Midiendo…';
export const diceApertura=(ms,detras)=>detras?'Sin medir: se abrió en segundo plano':ms?seg(ms):'Sin medir';
export function crearRendimiento({calidad,ahorro,ritmo,despierta}){let e,abrio=0,detras=document.hidden,reloj=0;const $=s=>e.querySelector(s);
  if(!detras)document.addEventListener('visibilitychange',()=>{if(!abrio)detras=true});
  const pon=(s,t)=>{const x=$(s);if(x.textContent!==t)x.textContent=t};
  function mide(){pon('[data-d=ritmo]',diceRitmo(ritmo));pon('[data-d=calidad]',PASOS[calidad.nivel])}
  function pinta(){mide();pon('[data-d=abre]',diceApertura(abrio,detras));const c=$('[data-calidad]'),a=ahorro.si;$('[data-ahorro]').checked=a;c.checked=calidad.fija;
    $('#dice-calidad').textContent=a?'Ahora manda el ahorro de batería. Al apagarlo vuelve '+(calidad.fija?'completa.':'a ajustarse sola.'):calidad.fija?'Se queda completa aunque el tablero vaya a tirones.':calidad.nivel?'Ha bajado sola porque el tablero iba a tirones. Vuelve a empezar completa al recargar o al cambiar de skin.':'Si el tablero va a tirones, baja sola, paso a paso. Los títulos se siguen leyendo.'}
  return{
    // Ya se ve el tablero, en 3D o en la lista. Devuelve a los cuántos ms, o 0 si no se ha podido medir
    abierto(){abrio||=performance.now();return detras?0:abrio},
    parte:{html:'<section id="rendimiento"><h3>Rendimiento</h3><dl><dt>Se abrió en</dt><dd data-d="abre"></dd><dt>Dibujos (FPS)</dt><dd data-d="ritmo"></dd><dt>Calidad</dt><dd data-d="calidad"></dd></dl><label><input type="checkbox" role="switch" data-ahorro>Ahorro de batería</label><p>Sin animaciones, partículas ni sombras. Se sigue viendo quién trabaja, quién pregunta y qué te espera. Lo que tengas elegido aquí no cambia: vuelve al apagarlo.</p><label><input type="checkbox" role="switch" data-calidad>Calidad siempre completa</label><p id="dice-calidad" role="status"></p></section>',alAbrir(){pinta();clearInterval(reloj);reloj=setInterval(mide,500)},
    lista(){e=document.querySelector('#rendimiento');e.closest('dialog').addEventListener('close',()=>clearInterval(reloj));$('[data-calidad]').onchange=x=>{calidad.pon(x.target.checked);despierta();pinta()};$('[data-ahorro]').onchange=x=>{ahorro.pon(x.target.checked);pinta()}}}}}
document.head.insertAdjacentHTML('beforeend','<style>#rendimiento dl{display:grid;grid-template-columns:auto 1fr;gap:5px 16px;margin:0 0 12px;font-size:15px}#rendimiento dt{color:var(--mute)}#rendimiento dd{margin:0}#rendimiento p+label{margin-top:14px}.movil #rendimiento label{min-height:44px}</style>');
