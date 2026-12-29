// Da un archivo hecho en la página: lo baja el navegador o, en un iPhone, lo da su hoja de compartir.
import {MOVIL} from './movil.js';
export const APPLE=MOVIL&&!/Android/.test(navigator.userAgent);
// hecho(): ya está bajado. lista(comparte): el toque ya caducó y Safari no abre la hoja, hace falta otro
export function bajar(f,{hecho,lista}){
  const baja=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);hecho()};
  const comparte=()=>navigator.share({files:[f]}).catch(e=>{if(e.name==='NotAllowedError')lista(comparte);else if(e.name!=='AbortError')baja()});
  if(APPLE&&navigator.canShare?.({files:[f]}))comparte();else baja();
}
