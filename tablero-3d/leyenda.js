// La leyenda de los tres estados de un avatar, dibujados como se ven en el tablero: el brillo de su caja, el «?» y el agua de los libres.
import {retrato} from './vestidor.js';
import {marca} from './marca-turno.js';
document.querySelector('#estados').innerHTML=[['trabaja','trabaja'],['pregunta','te pregunta'],['libre','libre']].map(([e,l])=>`<span class="${e}"><i style="${retrato('goblin',3)}"></i>${e==='pregunta'?marca(e):''}${l}</span>`).join('');
