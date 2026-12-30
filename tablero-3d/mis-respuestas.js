// «Respuestas frecuentes»: elegir una la deja escrita en la respuesta corta; enviarla sigue siendo cosa del dueño. Las guarda el servidor (frecuentes.js).
import {icono} from './franja.js';
const $=s=>document.querySelector(s),TOPE=20;
export function crearFrecuentes({esc,post,estado,say}){
  document.body.insertAdjacentHTML('beforeend','<dialog id="frecuentes" aria-labelledby="frecuentes-t"><h2 id="frecuentes-t">Respuestas frecuentes</h2><ul></ul><form><label for="frec-s"></label><input id="frec-s" maxlength="500" autocomplete="off"><div class="row"><button class="main">Guardar</button><button type="button" data-cierra>Cerrar</button></div></form><p class="m" role="status"></p></dialog>');
  const d=$('#frecuentes'),s=$('#frec-s'),lista=()=>estado().frecuentes||[];let campo,antes; // antes: la que se está cambiando
  function pinta(dice=''){const l=lista(),lleno=antes===undefined&&l.length>=TOPE;
    d.querySelector('ul').innerHTML=l.map((x,i)=>`<li${x===antes?' class="va"':''}><button data-usa="${i}">${esc(x)}</button><button data-cambia="${i}" aria-label="Cambiar «${esc(x)}»" title="Cambiar">${icono('lapiz')}</button><button data-quita-frec="${i}" aria-label="Borrar «${esc(x)}»" title="Borrar">✕</button></li>`).join('');
    d.querySelector('label').textContent=antes!==undefined?'Cambiar esta':l.length?'Guardar otra':'Guarda la primera';d.querySelector('.main').textContent=antes!==undefined?'Cambiar':'Guardar';
    s.disabled=d.querySelector('.main').disabled=lleno;d.querySelector('[data-cierra]').textContent=antes!==undefined?'Cancelar':'Cerrar';
    d.querySelector('[role=status]').textContent=dice||(lleno?`Tienes ${TOPE}, el máximo. Cambia o borra una.`:l.length?'Al elegir una se escribe en tu respuesta. La envías tú.':'')}
  async function guarda(x,dice){try{estado().frecuentes=(await post('/api/frecuente',x)).frecuentes;antes=undefined;s.value='';pinta(dice)}catch(e){pinta(`No se guardó: ${e.message}.`)}}
  // En captura: la lista corta los clics de la respuesta corta
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-frec]');if(!b)return;e.preventDefault();e.stopPropagation();const c=b.closest('.resp-corta,.caja').querySelector('.presp-corta,.presp'),raiz=c.closest('#panel,#lista,#bandeja'),pide=x=>x.closest('.preg,.pide')?.querySelector('.texto')?.textContent,q=pide(c);
    campo=()=>[...raiz?.querySelectorAll('.presp-corta,.presp')||[]].find(x=>pide(x)===q); // se pudo repintar con el diálogo abierto
    antes=undefined;const v=c.value.trim();s.value=lista().includes(v)?'':v;pinta();d.showModal()},true);
  d.querySelector('form').onsubmit=e=>{e.preventDefault();if(s.value.trim())guarda({s:s.value,antes},antes!==undefined?'Cambiada.':'Guardada.');else s.focus()};
  d.onclick=e=>{if(e.target===d)return d.close();const b=e.target.closest('button')?.dataset,l=lista();if(!b)return;
    if(b.usa){d.close();const c=campo();if(!c)return say('Esa pregunta ya no está abierta.');c.value=l[b.usa];c.dispatchEvent(new Event('input'));c.focus()}
    if(b.cambia){antes=l[b.cambia];s.value=antes;pinta();s.focus()}
    if(b.quitaFrec){const x=l[b.quitaFrec];guarda({antes:x},`Borrada: «${x}».`)}
    if('cierra'in b){if(antes!==undefined){antes=undefined;s.value='';pinta()}else d.close()}};
}
