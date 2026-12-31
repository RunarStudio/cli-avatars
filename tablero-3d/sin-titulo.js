// Crear una tarea sin título: se dice debajo, también si solo tiene espacios, y no se cierra la ventana.
const $=s=>document.querySelector(s);
export function crearSinTitulo(){const i=$('#ntitle');i.closest('label').insertAdjacentHTML('afterend','<p id="nsin" class="tarde" role="alert"></p>');const e=$('#nsin'),dice=s=>{e.textContent=s;i.ariaInvalid=s?'true':null};
  $('#dlg button[value=ok]').addEventListener('click',()=>i.setCustomValidity(i.value.trim()?'':'Falta el título'));
  i.addEventListener('invalid',x=>{x.preventDefault();dice('Ponle un título para poder crearla.');i.focus()});i.addEventListener('input',()=>{i.setCustomValidity('');if(i.value.trim())dice('')});$('#dlg').addEventListener('close',()=>dice(''))}
