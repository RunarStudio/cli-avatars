// Cuánto se mueve el tablero: completas, suaves o quietas. Lo elegido en «Ajustes» o, sin elegir, lo que pida el sistema.
export const NIVELES={completas:['Completas','Los avatares andan y las cajas viajan.'],suaves:['Suaves','Nada se desplaza ni salta: cambian el color y la pose, y lo que cambia de sitio se funde.'],quietas:['Quietas','Sin animaciones: todo cambia de golpe.']};
// Para quien dibuja. notas: lo que cambia ahora viene de las notas, no del dueño. seco: y se coloca sin más, porque la página se abre o vuelve de estar detrás o sin conexión
export const mov={quieto:false,suave:false,notas:false,seco:false};
export const APAGA=1500; // lo que tarda en irse la luz de quien deja de trabajar, y él con ella
const HACE=15e3;let leido=-1/0;
export function lee(abierto,f,ahora=performance.now()){mov.notas=true;mov.seco=!abierto||!!globalThis.document?.hidden||ahora-leido>HACE;leido=ahora;try{f()}finally{mov.notas=mov.seco=false}}
// Antes era un interruptor: true o false
export const nivelDe=(v,reduce)=>v===true?'completas':v===false?'quietas':Object.hasOwn(NIVELES,v??'')?v:reduce?'quietas':'completas';
export function crearMovimiento({store,sistema,cambia,ahorra=()=>false}){let nivel,suyo; // suyo: lo elegido, aunque el ahorro de batería lo pare
  function mide(){suyo=nivelDe(store.get('animaciones',null),sistema.matches);nivel=ahorra()?'quietas':suyo;mov.quieto=nivel==='quietas';mov.suave=nivel==='suaves';if(globalThis.document)for(const[c,si]of[['quieto',mov.quieto],['suave',mov.suave]])document.documentElement.classList.toggle(c,si)}mide();
  return{mide,get nivel(){return nivel},get suyo(){return suyo},get ahorra(){return ahorra()},get si(){return!mov.quieto},get elegida(){return store.get('animaciones',null)!==null},get sistema(){return!sistema.matches},pon(n){store.set('animaciones',n);mide();cambia()}};
}
