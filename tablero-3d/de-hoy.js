// «De hoy», en «Vista»: lo que ha pasado hoy en el tablero, con su cuenta y su filtro, y sus dos marcas calladas en la caja. La prueba, de-hoy.test.js.
const hoy=(t,ahora)=>new Date(t).toDateString()===new Date(ahora).toDateString();
// Un bot la dejó en «Me toca» en algún momento de hoy, esté donde esté ahora
export const pasoAMi=(t,ahora=Date.now())=>(t.rastro?.columnasHoy||[]).some(c=>c.de==='IAs'&&c.a==='Me toca'&&hoy(c.t,ahora));
export const pasoNuevo=(t,ahora=Date.now())=>t.status!=='done'&&(t.rastro?.cambiosHoy||[]).some(c=>c.que.includes('siguiente paso')&&hoy(c.t,ahora));
export function crearDeHoy({FIL,vista,filtros,vistas,abiertas}){
  const L=[['a-mi-hoy','De las IAs a ti','pasadas hoy a «Me toca»',t=>pasoAMi(t)],['paso-hoy','Siguiente paso nuevo','con el siguiente paso cambiado hoy',t=>pasoNuevo(t)],['abierta-hoy','Abiertas, sin cambios','abiertas hoy y sin cambios',t=>abiertas.igual(t)]];
  for(const[k,,dice,va]of L)FIL[k]=[dice,va];
  vista.suma('mi-hoy',{html:()=>`<h3>De hoy</h3><div class="etis">${L.map(([k,rotulo,,va])=>{const n=vistas().filter(va).length,si=filtros().tiene(k);return`<button data-k="${k}" aria-pressed="${si}"${n||si?'':' disabled'}>${rotulo} <b>${n}</b></button>`}).join('')}</div>`,clic:b=>filtros().pulsa(b.dataset.k)});
  // calla: es la primera que se va si no cabe, sin contar en el «+N»
  return{marcas:t=>[...pasoNuevo(t)?[{txt:'Paso nuevo',prisa:7,calla:1,title:'Su siguiente paso cambió hoy',fondo:'#4d5b6b',tinta:'#fff'}]:[],...t.status!=='done'&&abiertas.igual(t)?[{txt:'Vista hoy',prisa:8,calla:1,title:'La abriste hoy y no ha cambiado',fondo:'#5b5566',tinta:'#fff'}]:[]]}}
