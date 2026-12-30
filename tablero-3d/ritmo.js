// Cuándo toca el próximo fotograma: seguidos mientras algo se mueve, sueltos si solo laten luces y avatares, y ninguno con la pestaña oculta. Quién lo llama: wake() y frame(), en index.html.
// Tras 8 s sin tocar nada, 10 por segundo en vez de 20: el latido tarda 4 s y se sigue viendo suave
const QUIETO=8e3,LENTO=100;
export function crearRitmo({pinta,oculta=()=>document.hidden,ahora=()=>performance.now(),pide=f=>requestAnimationFrame(f),deja=n=>cancelAnimationFrame(n),poco=()=>false}){
  let raf=0,suelto=0,hasta=0,antes=0,toque=ahora(),solo=false,sigo=false,seguido=false,ms=0; // solo: el fotograma de ahora venía suelto; sigo: el próximo lo pide este
  // poco: con el ahorro de batería, 30 por segundo como mucho
  let hecho=-1/0,veces=0,suma=0,media=0,fin=-1/0; // media: por segundo, la última vez que algo se movió de seguido; fin: cuándo
  const apunta=n=>{if(!seguido)return veces=suma=0;fin=n;veces++;suma+=ms;if(suma>=500){media=Math.round(veces*1e3/suma);veces=suma=0}};
  const pasa=now=>{if(poco()&&now-hecho<28){raf=pide(pasa);return}hecho=now;pinta(now)};
  const otro=()=>{if(raf||oculta())return;antes=ahora();solo=true;raf=pide(pasa)};
  const lento=()=>ahora()-toque>=QUIETO;
  return{
    // El dueño toca algo: desde ya, al ritmo de siempre. Devuelve si iba lento
    toca(){const iba=lento();toque=ahora();return iba},
    // Cuánto más corre lo que avanza por fotogramas, como el vapor, para ir igual de deprisa
    get doble(){return solo&&lento()?2:1},
    despierta(ms=1500){if(oculta())return;const n=ahora();hasta=n+ms;if(!raf||n-antes>1e3){deja(raf);antes=n;sigo=false;raf=pide(pasa)}},
    // Al empezar un fotograma: los segundos que cuentan desde el anterior, sin saltos
    paso(now){const s=(ms=now-antes)/1e3;antes=now;seguido=sigo;sigo=false;apunta(now);return Math.min(.033,s>0?s:.016)},
    // Si lo pidió el fotograma anterior, y cuánto después
    get seguido(){return seguido},get ms(){return ms},
    // Dibujos por segundo, y si es ahora o la última vez
    get porSegundo(){return media},get enReposo(){return ahora()-fin>600},
    // Al acabarlo. mueve: algo no ha llegado a su sitio; en: ms hasta que haga falta otro, o Infinity
    sigue(now,{mueve,en=1/0}){raf=0;solo=false;clearTimeout(suelto);if(oculta())return;if(mueve||now<hasta){sigo=true;raf=pide(pasa)}else if(en<1/0)suelto=setTimeout(otro,lento()?Math.max(en,LENTO):en)},
    para(){deja(raf);clearTimeout(suelto);raf=hasta=0;sigo=false}};
}
