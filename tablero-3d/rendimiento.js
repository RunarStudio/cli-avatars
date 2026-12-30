// «Rendimiento», en «Ajustes»: qué calidad hay puesta. Solo mira: no pide fotogramas.
import {PASOS} from './calidad.js';
export function crearRendimiento({calidad,despierta}){let e;const $=s=>e.querySelector(s);
  function pinta(){const c=$('[data-calidad]');c.checked=calidad.fija;$('dd').textContent=PASOS[calidad.nivel];
    $('p').textContent=calidad.fija?'Se queda completa aunque el tablero vaya a tirones.':calidad.nivel?'Ha bajado sola porque el tablero iba a tirones. Vuelve a empezar completa al recargar o al cambiar de skin.':'Si el tablero va a tirones, baja sola, paso a paso. Los títulos se siguen leyendo.'}
  return{parte:{html:'<section id="rendimiento"><h3>Rendimiento</h3><dl><dt>Calidad</dt><dd></dd></dl><label><input type="checkbox" role="switch" data-calidad>Calidad siempre completa</label><p role="status"></p></section>',alAbrir:pinta,
    lista(){e=document.querySelector('#rendimiento');$('[data-calidad]').onchange=x=>{calidad.pon(x.target.checked);despierta();pinta()}}}}}
document.head.insertAdjacentHTML('beforeend','<style>#rendimiento dl{display:grid;grid-template-columns:auto 1fr;gap:5px 16px;margin:0 0 12px;font-size:15px}#rendimiento dt{color:var(--mute)}#rendimiento dd{margin:0}#rendimiento p+label{margin-top:14px}.movil #rendimiento label{min-height:44px}</style>');
