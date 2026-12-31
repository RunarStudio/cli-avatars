// Al recargar, la tarea que estaba abierta en esta pestaña vuelve a abrirse, salvo con «Empezar con el panel cerrado», en «Ajustes». Un enlace manda más.
const K='abierta',lee=()=>{try{return sessionStorage.getItem(K)||''}catch{return''}},pon=f=>{try{f?sessionStorage.setItem(K,f):sessionStorage.removeItem(K)}catch{}};
export function crearReabre({store}){
  const era=lee(),cerrado=()=>!!store.get('panel-cerrado',false);let i;
  return{apunta:pon,muda(c){pon(c(lee()))},pide:()=>cerrado()?'':era,
    parte:{html:'<section id="al-abrir"><h3>Al abrir el tablero</h3><label><input type="checkbox" role="switch">Empezar con el panel cerrado</label><p>Si lo dejas apagado, al recargar vuelve la tarea que tenías abierta en esta pestaña. Un enlace a una tarea la abre siempre.</p></section>',
      lista(){i=document.querySelector('#al-abrir input');i.checked=cerrado();i.onchange=()=>store.set('panel-cerrado',i.checked)}}}}
