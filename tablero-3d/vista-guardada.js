// La vista de este aparato: el zoom, el ángulo y el sitio en que el dueño dejó la cámara, para abrir igual. Se guarda cuando descansa, nunca por un salto.
const num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)?Math.min(b,Math.max(a,x)):null;
// Sitio en medidas que aguantan otro ancho de ventana y un tablero con más o menos filas: x en anchos de tablero, z desde su borde de arriba. centro: {x,z} al que mira
export function resume(V,entero,centro,lay){const r=n=>+n.toFixed(4),d={az:r(V.az),el:r(V.el),zoom:r(V.zoom),entero:!!entero};return V.cx||V.cz?{...d,x:r(centro.x/lay.w),z:r(centro.z+lay.d/2)}:d}
// Lo guardado, limpio, o nada si no vale. libres: {x,z,w,d} del estanque, si hay. Lo que cae fuera va al sitio más cercano que tenga algo
export function repon(d,lay,min,libres){if(!d||typeof d!=='object')return null;const az=num(d.az,-.75,.75),el=num(d.el,.5,1.45),zoom=num(d.zoom,min,6);if([az,el,zoom].includes(null))return null;
  const v={az,el,zoom,entero:d.entero===true},x=num(d.x,-9,9),z=num(d.z,-1e3,1e3);if(x===null||z===null)return v;
  const p={x:x*lay.w,z:z-lay.d/2},m=1.5,sitios=[{x:-lay.w/2,z:-lay.d/2,w:lay.w,d:lay.d},...(libres?[libres]:[])];if(sitios.some(s=>p.x>=s.x&&p.x<=s.x+s.w&&p.z>=s.z&&p.z<=s.z+s.d))return{...v,...p};
  const cerca=sitios.map(s=>{const q={x:Math.min(s.x+s.w-m,Math.max(s.x+m,p.x)),z:Math.min(s.z+s.d-m,Math.max(s.z+m,p.z))};return[Math.hypot(q.x-p.x,q.z-p.z),q]}).sort((a,b)=>a[0]-b[0])[0][1];return{...v,...cerca}}

export function crearVistaGuardada({V,store,saca}){let reloj=0,puse='';const firma=()=>JSON.stringify(V);
  // Si V ya no es la de la mano, ha habido un salto: ese no se guarda
  function ya(){if(!reloj)return;clearTimeout(reloj);reloj=0;if(firma()===puse)store.set('vista',saca())}
  addEventListener('pagehide',ya);
  return{ya,apunta(){puse=firma();clearTimeout(reloj);reloj=setTimeout(ya,600)}}}
