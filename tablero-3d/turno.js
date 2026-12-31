// «Te toca a ti»: qué tareas esperan al dueño y por qué. La única respuesta: de aquí salen la caja, la columna, la lista, el minimapa, «te tocan» y el botón del móvil. Sin DOM: la prueba turno.test.js.
const PR=['high','medium','low'];
export function crearTurno({zona,preguntas,recuerdo=()=>false,leida=()=>false}){
  // Una pregunta abierta cuenta esté donde esté la tarea, y manda sobre el turno. Después, un recordatorio que ha llegado. null: no le espera
  function de(t){const q=preguntas(t)[0];return q?{por:'pregunta',ia:q.ia,q,...(leida(q)&&{leida:true})}:recuerdo(t)?{por:'recuerdo'}:zona(t)==='mine'?{por:'turno'}:null}
  const rango=x=>x.por!=='pregunta'?0:x.leida?1:2;
  const lista=l=>l.map(t=>[t,de(t)]).filter(([,x])=>x).sort(([a,x],[b,y])=>rango(y)-rango(x)||PR.indexOf(a.priority)-PR.indexOf(b.priority)).map(([t])=>t);
  function dice(t,dueño){const x=de(t),z=zona(t),otro=t.toca&&t.toca!==dueño?t.toca:'';if(x)return'Te toca a ti: '+(x.por==='turno'?'es tu turno':x.por==='recuerdo'?'pediste volver a ella':x.ia?x.ia+' te pregunta':'te preguntan');
    return z==='done'||z==='parked'?'':z==='wait'?'En espera'+(otro?': le toca a '+otro:''):'Le toca a '+otro}
  return{de,lista,dice};
}
