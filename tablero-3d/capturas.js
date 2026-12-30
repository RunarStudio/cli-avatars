// La última captura adjunta de cada tarea, en pequeño: en una esquina de su caja, si cabe sin tapar nada, y en su tarjeta.
const ANCHO=320,ALTOS=[230,190,160,130,104],AIRE=12;

// La última foto guardada en «adjuntos/»: su nombre empieza por la fecha
export function ultima(t){let u=null;for(const x of t.archivos||[])if(x.tipo==='imagen'&&x.estado==='ok'&&/^adjuntos\//.test(x.cita)&&(!u||x.cita>u.cita))u=x;return u}
// El mayor sitio de 4:3 con la esquina de abajo a la derecha en (der,abajo) que no toca nada de lo ocupado, [x,y,ancho,alto]
export function sitio(der,abajo,ocupa){for(const h of ALTOS){const w=Math.round(h*4/3),x=der-w,y=abajo-h;if(x>=40&&y>=20&&!ocupa.some(([a,b,c,d])=>c>0&&a<der+AIRE&&a+c>x-AIRE&&b<abajo+AIRE&&b+d>y-AIRE))return[x,y,w,h]}return null}

export function crearCapturas({boxes,tareas,url,cara,esc,cambia}){
  const hay=new Map(),puesta=new Map();let cola=[],cargando=0; // hay: clave → {c: el lienzo reducido, src}
  const clave=t=>{const x=ultima(t);return x?t.file+'|'+x.id+'|'+x.m:''},lista=t=>{const k=clave(t);return hay.get(k)?.c?k:''};
  // De dos en dos: una foto de móvil ocupa mucho mientras se abre. De cada una solo queda la pequeña
  function sigue(){while(cargando<2&&cola.length){const{k,u}=cola.shift();if(!hay.has(k))continue;cargando++;carga(k,u).catch(()=>{}).finally(()=>{cargando--;sigue()})}}
  async function carga(k,u){const r=await fetch(u);if(!r.ok)return;const b=await createImageBitmap(await r.blob(),{resizeWidth:ANCHO,resizeQuality:'medium'}),h=ANCHO*3/4,c=document.createElement('canvas');c.width=ANCHO;c.height=h;
    const e=Math.max(1,h/b.height);c.getContext('2d').drawImage(b,(ANCHO-b.width*e)/2,Math.min(0,(h-b.height*e)/4),b.width*e,b.height*e);b.close();const x=hay.get(k);if(!x)return;x.c=c;x.src=c.toDataURL('image/jpeg',.8);pon();cambia()}
  // Solo se redibujan las cajas a las que les llega o se les va
  const pon=()=>{for(const b of boxes.values())if(lista(b.t)!==puesta.get(b.t.file)){const m=b.v.top.material;m.map.dispose();m.map=cara(b.t)}};
  function revisa(){const vivas=new Set();for(const t of tareas()){const k=clave(t);if(!k)continue;vivas.add(k);if(!hay.has(k)){hay.set(k,{});cola.push({k,u:url(t,ultima(t))})}}
    for(const k of hay.keys())if(!vivas.has(k))hay.delete(k);for(const f of puesta.keys())if(!boxes.has(f))puesta.delete(f);pon();sigue()}
  // cabe: si en esa cara puede ir; las que llevan varias IAs no tienen sitio
  function dibuja(g,t,cabe,der,abajo,ocupa){const k=lista(t);puesta.set(t.file,k);const s=k&&cabe&&sitio(der,abajo,ocupa);if(!s)return;const[x,y,w,h]=s;
    g.save();g.beginPath();g.roundRect(x,y,w,h,14);g.fillStyle='#fff';g.fill();g.beginPath();g.roundRect(x+5,y+5,w-10,h-10,10);g.clip();g.drawImage(hay.get(k).c,x+5,y+5,w-10,h-10);g.restore();return s}
  const html=t=>{const k=lista(t);return k?`<img class="captura" src="${esc(hay.get(k).src)}" alt="Última captura">`:''};
  return{revisa,dibuja,html};
}
