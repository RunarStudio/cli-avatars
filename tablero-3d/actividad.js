// En la barra «Por IA»: lo último que hizo cada una y la última vez que leyó la lista de tareas. Las horas las da el servidor.
import {hace,cuando} from './firma.js';
// Lo justo para una ojeada: «hace 3 h», sin los minutos
export const breve=(ms,ahora=Date.now())=>!ms?'sin datos':ahora-ms<6e4?'ahora':hace(ms,ahora).split(' ').slice(0,3).join(' ');
export function crearActividad({estado}){
  const de=ia=>estado().actividad?.[ia]||{},frase=ia=>`actividad ${breve(de(ia).hizo)} · lectura ${breve(de(ia).leyo)}`;
  const titulo=ia=>{const{hizo,leyo}=de(ia);return`Última actividad (sus chats, firmas y preguntas): ${hizo?cuando(hizo):'sin datos'}. Última lectura de la lista de tareas: ${leyo?cuando(leyo):'sin datos'}.`};
  function cuenta(){for(const e of document.querySelectorAll('#ias .hizo')){const s=frase(e.dataset.ia);if(e.textContent!==s)e.textContent=s}}
  setInterval(cuenta,1e4);
  return{html:ia=>`<small class="hizo" data-ia="${ia}">${frase(ia)}</small>`,titulo,cuenta};
}
