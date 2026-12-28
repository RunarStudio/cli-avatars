// El tamaño de letra de la columna y, en un móvil, de la hoja de una tarea. index.html lo pone antes de pintar; las medidas están en letra.css.
export const TAMANOS={normal:'Normal',grande:'Grande',enorme:'Muy grande'};
export function crearLetra({cambia}){const r=document.documentElement;
  return{parte:{html:`<section id="letra"><h3 id="letra-t">Letra de la columna</h3><div class="lados" role="radiogroup" aria-labelledby="letra-t">${Object.entries(TAMANOS).map(([t,n])=>`<label class="${t}"><input type="radio" name="letra" value="${t}">${n}</label>`).join('')}</div><p>Agranda la columna de tareas y chats, o la hoja que se abre en un móvil. El resto del tablero no cambia. Se recuerda en este navegador.</p></section>`,
    lista(){const e=document.querySelector('#letra .lados');e.querySelector(`[value=${r.dataset.letra in TAMANOS?r.dataset.letra:'normal'}]`).checked=true;
      e.onchange=x=>{const t=x.target.value;if(t==='normal')delete r.dataset.letra;else r.dataset.letra=t;try{if(t==='normal')delete localStorage.letra;else localStorage.letra=t}catch{}cambia()}}}}}
