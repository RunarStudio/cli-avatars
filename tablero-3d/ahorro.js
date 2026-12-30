// «Ahorro de batería», en «Rendimiento»: sin animaciones ni partículas, sin sombras, menos nítido y a 30 por segundo como mucho. Va por encima de lo elegido en «Ajustes» sin tocarlo: al apagarlo, todo vuelve solo.
export function crearAhorro({store,cambia}){let si=!!store.get('ahorro',false);
  return{get si(){return si},pon(v){si=!!v;store.set('ahorro',si);cambia()}}}
