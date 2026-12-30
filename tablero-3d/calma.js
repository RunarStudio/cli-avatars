// «Modo calma»: los bots libres se quedan quietos y saltan menos partículas. No depende del nivel de «Animaciones» ni lo cambia: andar a una tarea, el brillo y el «?» siguen.
export function crearCalma({store,cambia,ahorra=()=>false}){let si=!!store.get('calma',false),i;
  return{get si(){return si||ahorra()},
    pocas:n=>si||ahorra()?Math.ceil(n/3):n,
    // Va dentro de «Animaciones»: lista() lo pone debajo de los niveles
    parte:{html:'',lista(){document.querySelector('#animaciones').insertAdjacentHTML('beforeend','<div id="calma"><label><input type="checkbox" role="switch">Modo calma</label><p>Los bots libres se quedan quietos y saltan menos partículas. Quien trabaja se mueve igual.</p></div>');
      i=document.querySelector('#calma input');i.checked=si;i.onchange=()=>{si=i.checked;store.set('calma',si);cambia()}}}}}
