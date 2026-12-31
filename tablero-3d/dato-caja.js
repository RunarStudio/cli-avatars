// Qué dato secundario enseña la franja de la caja: el de siempre, el proyecto, el bot, la prioridad o las líneas de la nota. Solo en este navegador.
export const DATOS=[['','Como siempre'],['proyecto','Proyecto'],['bot','Bot'],['prioridad','Prioridad'],['lineas','Líneas']];
// Las líneas escritas de una nota: ni las vacías ni su título
export const lineas=cuerpo=>String(cuerpo||'').split('\n').filter((l,i,a)=>l.trim()&&!(/^# /.test(l)&&!a.slice(0,i).some(x=>x.trim()))).length;
const dice=n=>!n?'Nota vacía':n===1?'1 línea':n+' líneas';
export function crearDatoCaja({store,prioridades}){
  const puesto=()=>store.get('dato-caja','');
  return{get puesto(){return puesto()},
    // siempre: lo que pondría sin elegir nada; queda si la tarea no tiene el dato elegido
    texto(t,siempre,bot){const p=puesto();return(p==='proyecto'?t.proyecto:p==='bot'?bot:p==='prioridad'&&t.status!=='done'?prioridades[t.priority]:p==='lineas'?dice(lineas(t.body)):'')||siempre},
    // Lo que cambia la franja sin que cambie nada más de la caja
    sig:t=>puesto()+(puesto()==='lineas'?lineas(t.body):''),
    enVista(vista,repinta){vista.suma('mi-dato',{html:()=>`<h3>Dato de la caja</h3><div class="etis">${DATOS.map(([k,l])=>`<button data-k="dato-${k}" data-dato="${k}" aria-pressed="${puesto()===k}">${l}</button>`).join('')}</div><p>Lo que dice la franja de color de abajo. Con varias IAs, sigue diciendo quiénes son.</p>`,
      clic(b){store.set('dato-caja',b.dataset.dato);repinta()}})}};
}
