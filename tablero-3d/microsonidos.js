// Los sonidos cortos de lo que haces en el tablero: menos de 150 ms y más bajos que picar. Los toca la mesa de sonido.js. Sin DOM: la prueba microsonidos.test.js.
// t es cuándo; sube, lo que tarda en llegar a su volumen. El par del guardado, al revés, es deshacer
const par=(notas,cada,una)=>notas.forEach((n,i)=>una(i*cada,n)),SUAVE=[523.25,783.99],ARCADE=[587.33,880];
const lira=(t,n,{tono})=>{tono(t,{de:n,dura:.072,v:.17,sube:.006});tono(t,{de:n*2,dura:.04,v:.03,sube:.006})},blip=(t,n,{tono})=>tono(t,{forma:'square',de:n,dura:.05,v:.12,filtro:3200});
// Cómo suena el tablero. «sonido» es si suena, y «sonido-perfil», el último que sonaba: al quitar el silencio se vuelve a él
export const PERFILES={silencioso:['Silencioso','No suena nada.'],suave:['Suave','Tonos redondos y muy bajos cuando algo se abre, se mueve, se guarda o no se puede.'],arcade:['Arcade','Lo mismo con pitidos cortos de recreativa, también bajitos.']};
export const perfilDe=store=>store.get('sonido',true)===false?'silencioso':store.get('sonido-perfil','suave')==='arcade'?'arcade':'suave';
export function ponPerfil(store,p){store.set('sonido',p!=='silencioso');if(p!=='silencioso')store.set('sonido-perfil',p)}

// Qué suena cuando el servidor acepta un envío del dueño: guardar la nota, otra nota suya, el siguiente paso o el nombre, y mandar algo a una IA
const GUARDA=['/api/text','/api/nota','/api/notanueva','/api/renombrar','/api/guardada'];
export const delEnvio=(url,body)=>GUARDA.includes(url)||url==='/api/task'&&'next'in body.set?'guardar':url==='/api/enviar'?'invocar':'';
// Una acción, un sonido: el mismo dos veces casi a la vez es uno, y abrir una tarea calla si viene detrás de otra cosa
export function crearCriba({suena,ahora=()=>performance.now(),luego=setTimeout}){let ult='',en=-1e9,deshace=0;
  // Una pregunta que llega a la vez que otro sonido espera a que acabe
  function da(que){const hace=ahora()-en;if(que==='pregunta'&&hace<200)return void luego(()=>da(que),220);if(!que||hace<150&&que===ult||hace<400&&que==='abrir'&&ult!=='abrir')return;ult=que;en=ahora();suena(que)}
  // son: el que toca si no es el de su envío; '' es ninguno
  return{da,bien(url,body,son=delEnvio(url,body)){da(deshace?'deshacer':son)},
    // Mientras corre fn, lo que se guarda es deshacer
    async deshaciendo(fn){deshace++;try{return await fn()}finally{deshace--}},
    // Buscar una versión nueva no es algo del dueño que se pierda
    mal(url){if(!/(buscar|actualizar)$/.test(url))da('no')}}}

export const PALETA={
  suave:{
    abrir({tono}){tono(0,{de:1180,a:980,dura:.03,v:.13})},
    soltar({tono,ruido}){tono(0,{de:155,a:62,dura:.135,v:.42,sube:.005});tono(0,{forma:'triangle',de:260,a:120,dura:.07,v:.12,sube:.005});ruido(0,{de:420,a:160,dura:.06,v:.14})},
    guardar:m=>par(SUAVE,.062,(t,n)=>lira(t,n,m)),
    deshacer:m=>par([...SUAVE].reverse(),.062,(t,n)=>lira(t,n,m)),
    pregunta({tono}){tono(0,{de:659.25,dura:.14,v:.19,sube:.014});tono(0,{de:987.77,dura:.11,v:.07,sube:.014})},
    no({tono,ruido}){par([176,140],.066,(t,n)=>tono(t,{forma:'triangle',de:n,a:n*.8,dura:.055,v:.3,sube:.004}));ruido(0,{de:500,dura:.03,v:.12})},
    invocar({tono,ruido}){tono(0,{de:440,a:1174.7,dura:.135,v:.17,sube:.01});ruido(.01,{tipo:'bandpass',de:900,a:3200,q:1.2,dura:.11,v:.07})},
  },
  arcade:{
    abrir({tono}){tono(0,{forma:'square',de:1318.5,dura:.024,v:.085,filtro:4200})},
    soltar({tono}){tono(0,{forma:'square',de:196,a:62,dura:.11,v:.13,filtro:1100});tono(0,{de:120,a:55,dura:.12,v:.34})},
    guardar:m=>par(ARCADE,.056,(t,n)=>blip(t,n,m)),
    deshacer:m=>par([...ARCADE].reverse(),.056,(t,n)=>blip(t,n,m)),
    pregunta({tono}){par([987.77,987.77],.07,t=>tono(t,{forma:'square',de:987.77,dura:.045,v:.105,filtro:3200}))},
    no({tono}){par([155.6,116.5],.05,(t,n)=>tono(t,{forma:'square',de:n,dura:.06,v:.15,filtro:900}))},
    invocar({tono}){par([440,587.33,783.99,1174.7],.028,(t,n)=>tono(t,{forma:'square',de:n,dura:.036,v:.105,filtro:3600}))},
  },
};
