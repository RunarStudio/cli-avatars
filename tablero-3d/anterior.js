// La tarea que se abrió antes de la de ahora, para ir y volver entre dos.
export function crearAnterior({esc,tarea}){
  let ahora='',antes='';
  return{abre(f){if(f&&f!==ahora){antes=ahora;ahora=f}},
    html(){const t=antes&&tarea(antes);return t?`<button id="pantes" title="Volver a «${esc(t.title)}»" aria-label="Volver a «${esc(t.title)}»"><i aria-hidden="true">↩</i>${esc(t.title)}</button>`:''},
    get file(){return antes&&tarea(antes)?.file||''},
    muda(c){ahora=c(ahora);antes=c(antes)}};
}
