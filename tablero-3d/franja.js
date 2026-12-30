// «Archivos y datos relacionados»: una pastilla por archivo, PR o ticket de la tarea. Al pulsarla se abre en el visor.
import {mini} from './fotos.js';
const svg=(d,x='')=>`<svg viewBox="0 0 16 16" aria-hidden="true"${x}><path d="${d}"/></svg>`;
const HOJA='M4 1.75h5L12.75 5.5v8.75H4zM9 1.75V5.5h3.75';
const DIBUJO={md:HOJA+'M6 8.25h4.5M6 10.75h4.5',texto:HOJA+'M6 8.25h4.5M6 10.75h3',datos:'M5.5 2C3.5 2 4.5 7 2.5 8c2 1 1 6 3 6M10.5 2c2 0 1 5 3 6-2 1-1 6-3 6',codigo:'M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5M9.3 3 6.7 13',imagen:'M1.75 3h12.5v10H1.75zM1.75 11l3.5-3.5L8 10.25l2.25-2.25 4 4M10.5 5.7h.01',
  pr:'M4 5.5v5M4 5.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5M4 14a1.75 1.75 0 1 0 0-3.5A1.75 1.75 0 0 0 4 14M12 14a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5M12 10.5V6c0-1.2-.8-2-2-2H7.5M9.25 2 7.25 4l2 2',commit:'M8 10.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5M1.5 8h3.75M10.75 8h3.75',ticket:'M1.75 4h12.5v2.5a1.5 1.5 0 0 0 0 3V12H1.75V9.5a1.5 1.5 0 0 0 0-3zM9.5 6v4',lapiz:'M10.75 2.75l2.5 2.5M3 10.5l8.25-8.25 2.5 2.5L5.5 13H3z',nota:HOJA+'M8.4 7.5v4.5M6.15 9.75h4.5',audio:'M8 9.75a2 2 0 0 0 2-2V4a2 2 0 0 0-4 0v3.75a2 2 0 0 0 2 2M3.75 7.5a4.25 4.25 0 0 0 8.5 0M8 11.75v2.5M5.75 14.25h4.5',copia:'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3',abre:'M9.5 2.5h4v4M13.5 2.5l-4.25 4.25M6.5 13.5h-4v-4M2.5 13.5l4.25-4.25'};
export const icono=t=>svg(DIBUJO[t]||DIBUJO.texto,` class="ic i-${t}"`);
const esPr=x=>/^(pr:|http)/i.test(x.id);
// Un archivo o una ref, con la misma forma para la franja y el visor
// Lo guardado en «adjuntos/» se llama por lo que es, no por su archivo
const corto=c=>{const m=/^adjuntos\/\d{4}-(\d\d)-(\d\d)-(\d\d)(\d\d)\d\d-\w{6}\.(\w+)$/.exec(c);return m?`${/m4a|webm/.test(m[5])?'Voz':'Foto'} ${+m[2]}/${+m[1]} ${m[3]}:${m[4]}`:/^adjuntos\/([^/\\]+)\.md$/i.exec(c)?.[1]};
export const deArchivo=(x,l=[])=>({...x,archivo:1,icono:x.tipo||'texto',nombre:corto(x.cita)||x.nombre,l:corto(x.cita)||(l.some(y=>y!==x&&y.nombre===x.nombre)?(x.ruta||x.cita).split(/[\\/]/).slice(-2).join('/'):x.nombre),quita:x.pin&&{fijo:x.pin}});
export const deRef=x=>({...x,icono:esPr(x)?'pr':'ticket',l:x.label,quita:x.pin&&{un:x.pin}});
export const elementos=t=>[...t.archivos.map(x=>deArchivo(x,t.archivos)),...t.refs.map(deRef)];

export function crearFranja({esc,estado,citados,folds,minimizado}){
  const cambios=x=>x.mas>=0?` <i class="mas">+${x.mas}</i> <span class="m">/</span> <i class="menos">-${x.menos}</i>`:'';
  const nota=x=>x.archivo?({falta:'no está',no:'no se lee'})[x.estado]||'':x.url?x.open?'abierta':'':'sin dirección';
  const dibujo=x=>x.mini?`<img class="mini" src="${esc(x.mini)}" alt="">`:icono(x.icono);
  const pastilla=(x,extra='')=>`<li class="ficha${x.archivo&&x.estado!=='ok'?' falta':''}"><button data-abre="${esc(x.id)}" title="${esc(x.title||x.ruta||x.cita||x.label)}">${dibujo(x)}<b>${esc(x.l)}</b>${cambios(x)}${nota(x)?`<small>${nota(x)}</small>`:''}${icono('abre')}</button>${x.quita?`<button class="q" data-${x.quita.un?'un':'fijo'}="${esc(x.pin)}" aria-label="Quitar ${esc(x.l)}" title="Quitar: está fijado a mano">×</button>`:''}${extra}</li>`;
  function html(t){const l=elementos(t).map(x=>x.archivo&&x.estado==='ok'&&x.tipo==='imagen'&&x.cita.startsWith('adjuntos/')?{...x,mini:mini(t,x)}:x),con=t.refs.filter(x=>x.url),cit=citados(t),n=minimizado(t);
    return(l.length?`<ul class="fichas">${l.map(x=>pastilla(x)).join('')}</ul>`:'<p class="m">La nota no cita archivos, PRs ni tickets.</p>')
      +(n?`<button id="pvisor">Volver al visor · ${n===1?'1 pestaña':n+' pestañas'}</button>`:'')+(con.length>1?`<button id="refall">Abrir fuera los ${con.length}</button>`:'')
      +(cit.length?`<details class="cit"${folds().citados?' open':''}><summary>Citados en los avances (${cit.length})</summary><ul class="fichas">${cit.map(x=>pastilla(deRef(x),`<button class="q" data-pin="${esc(x.id)}" aria-label="Añadir ${esc(x.label)} a la tarea">Añadir</button>`)).join('')}</ul></details>`:'')}
  const bloque=(t,v='')=>`<div class="cab" id="pfranja"><h3>Archivos y datos relacionados</h3><span class="m">${icono('abre')} = abrir en pestaña</span></div><div id="prefs">${html(t)}</div><label class="fija" for="pref">Añadir un archivo${estado().refs?.enabled?', PR o ticket':''}</label><div class="conb"><input id="pref" maxlength="260" autocomplete="off" value="${esc(v)}" placeholder="${esc(['docs/plan.md',estado().refs?.placeholder||'captura.png'].join(', '))}"><button id="prefg">Añadir</button></div><div class="row masfija"><button id="pnueva2">${icono('nota')}Nota nueva</button><button id="pfoto2">${icono('imagen')}Foto</button></div>`;
  return{html,bloque};
}
