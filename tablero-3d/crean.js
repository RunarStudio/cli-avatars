// «Quién puede crear tareas», en Ajustes: un interruptor por IA para «tarea.js nueva». Lo guarda el servidor (permisos.js).
const $=s=>document.querySelector(s),IAS=['Claude','Cursor','Grok'];
export function crearCrean({post,estado}){
  function pinta(no=''){const c=estado().crean||{};for(const i of document.querySelectorAll('#crean input'))i.checked=c[i.value]!==false;
    const l=IAS.filter(w=>c[w]===false);$('#crean p').textContent=no||(l.length?`${new Intl.ListFormat('es').format(l)} ${l.length>1?'tienen que pedírtelas. En las que ya hay trabajan':'tiene que pedírtelas. En las que ya hay trabaja'} igual.`:'Las tres pueden. Si apagas una, tendrá que pedírtelas; en las que ya hay trabaja igual.')}
  return{html:`<section id="crean"><h3>Quién puede crear tareas</h3>${IAS.map(w=>`<label><input type="checkbox" role="switch" value="${w}">${w}</label>`).join('')}<p role="status"></p></section>`,alAbrir:()=>pinta(),
    lista(){$('#crean').onchange=async e=>{const i=e.target;i.disabled=true;try{estado().crean=(await post('/api/permiso',{ia:i.value,si:i.checked})).crean;pinta()}catch(x){pinta(`No se guardó: ${x.message}.`)}finally{i.disabled=false}}}};
}
