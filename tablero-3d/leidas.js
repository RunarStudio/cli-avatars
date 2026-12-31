// Preguntas leídas sin contestar: siguen abiertas, dejan de destacar y no avisan. Solo en este navegador.
const GUARDA=60*864e5;
export function crearLeidas({store}){
  const lee=()=>store.get('leidas',{});
  return{tiene:q=>{const m=lee();return!!q?.ids?.some(i=>m[i])},
    pon(q,si,ahora=Date.now()){const m=Object.fromEntries(Object.entries(lee()).filter(([i,t])=>!q.ids.includes(i)&&ahora-t<GUARDA));if(si)for(const i of q.ids)m[i]=ahora;store.set('leidas',m)},
    // Las que están sin leer, delante; entre iguales, el orden que traían
    ordena(l){const m=lee(),k=q=>+q.ids.some(i=>m[i]);return[...l].sort((a,b)=>k(a)-k(b))},
    muda(pasa){const m=lee();if(pasa(m))store.set('leidas',m)}};
}
