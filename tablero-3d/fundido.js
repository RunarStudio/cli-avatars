// Fundir algo entero, con todo lo que lleva encima: a de 0 (no se ve) a 1 (como siempre). Mientras dura usa copias de sus materiales, que muchos son de todas las cajas.
const copia=m=>{const u=m.userData;m.userData={};const c=m.clone();m.userData=u;c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=()=>m.customProgramCacheKey()+'|funde';c.transparent=true;return c};
export function funde(g,a){
  g.traverse(o=>{const m=o.material;if(!m||Array.isArray(m))return;
    if(a>=1){if(o.userData.entero){m.dispose();o.material=o.userData.entero;delete o.userData.entero}return}
    if(!o.userData.entero){o.userData.entero=m;o.material=copia(m)}o.material.opacity=o.userData.entero.opacity*a})}
