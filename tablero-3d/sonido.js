// El sonido del tablero, hecho aquí, sin archivos de audio. index.html llama a pico(golpe) y a hecho(); el interruptor y el botón de silencio también son de aquí.
// Una skin nueva trae su entrada en SONIDOS, y la que no la tenga suena como Pradera.
import {SKIN} from './skins.js';
const $=s=>document.querySelector(s),azar=(a,b)=>a+(b-a)*Math.random();

/* ---------- lo que suena: t es cuándo; tono y ruido, las dos formas de hacerlo ---------- */
const TIERRA={high:.84,medium:.93,low:1.04,parked:1.14,done:1},NOTA={high:330,medium:277,low:247,parked:220,done:370};
// Trocitos que caen después del golpe
const caen=(n,desde,hasta,uno)=>{for(let i=0;i<n;i++)uno(azar(desde,hasta),i)};
export const SONIDOS={
  pradera:{
    pico({de,cal},{tono,ruido}){const k=azar(.94,1.07);
      if(de==='agua'){tono(0,{de:240*k,a:920*k,dura:.09,v:.5});ruido(.01,{tipo:'bandpass',de:1500,a:500,dura:.26,v:.3});return caen(4,.12,.4,t=>tono(t,{de:azar(600,900),a:azar(1300,1900),dura:.045,v:.13}))}
      if(de==='piedra'){for(const[f,d,v]of[[1870,.13,.17],[2790,.09,.12],[4160,.06,.08]])tono(0,{de:f*k,a:f*k*.99,dura:d,v});ruido(0,{tipo:'highpass',de:2600,dura:.025,v:.4});tono(0,{forma:'triangle',de:260*k,a:140,dura:.07,v:.4});return caen(5,.08,.34,t=>ruido(t,{tipo:'bandpass',de:azar(2600,4600),q:5,dura:.018,v:azar(.12,.28)}))}
      const q=k*(TIERRA[de]??1),hierba=de==='campo'||de==='done';
      tono(0,{de:135*q,a:52*q,dura:.13,v:.75});ruido(0,{de:(de==='ceniza'?700:1500)*q,a:240,dura:de==='ceniza'?.2:.13,v:.55});
      if(hierba)ruido(.012,{tipo:'bandpass',de:5200*k,a:3000,q:.8,dura:.12,v:.2});if(cal)ruido(0,{tipo:'bandpass',de:3300*k,q:3,dura:.07,v:.45});
      caen(de==='ceniza'?3:7,.07,.36,t=>ruido(t,{tipo:'bandpass',de:azar(700,hierba?1700:2600)*q,q:2.5,dura:.022,v:azar(.1,.32)}))},
    // Láminas de madera: sol, do, mi, sol y el do de arriba
    hecho(_,{tono}){[392,523.25,659.25,784,1046.5].forEach((n,i)=>{const t=[0,.1,.2,.3,.46][i],l=i===4;tono(t,{de:n,dura:l?.7:.3,v:.42});tono(t,{de:n*4,dura:.05,v:.1});if(l)tono(t,{de:n*.63,dura:.6,v:.16})})},
  },
  synthwave:{
    pico({de},{tono,ruido}){const k=azar(.98,1.02);
      if(de==='agua'){tono(0,{forma:'triangle',de:200,a:1200*k,dura:.11,v:.4});return caen(4,.1,.4,(t,i)=>tono(t,{forma:'triangle',de:660*(1+i/4),a:1320*(1+i/4),dura:.05,v:.12}))}
      if(de==='piedra'){tono(0,{forma:'square',de:1500*k,a:190,dura:.08,v:.13});tono(0,{de:120,a:50,dura:.12,v:.6});return caen(4,.06,.24,t=>tono(t,{forma:'square',de:azar(1400,2600),dura:.018,v:.05}))}
      if(de==='valle'){tono(0,{forma:'sawtooth',de:440*k,a:55,dura:.3,v:.2,filtro:1400});return tono(0,{de:95,a:42,dura:.24,v:.7})}
      const n=(NOTA[de]??196)*k;tono(0,{de:150,a:46,dura:.15,v:.7});tono(0,{forma:'square',de:n*2,a:n,dura:.1,v:.13,filtro:2600});ruido(0,{tipo:'bandpass',de:2400,a:700,dura:.07,v:.2});
      [2,3,4,6].forEach((m,i)=>tono(.055+i*.045,{forma:'square',de:n*m,dura:.04,v:.075-i*.012,filtro:4200}))},
    // Un arpegio de sintetizador con su eco
    hecho(_,{tono}){tono(0,{de:110,dura:.5,v:.4});for(const[eco,v]of[[0,.2],[.19,.07],[.38,.03]])[440,554.37,659.25,880,1108.7].forEach((n,i)=>tono(eco+i*.085,{forma:'sawtooth',de:n,dura:i===4?.55:.16,v,filtro:3200,a:n*1.002}))},
  },
  mazmorra:{
    // Cada suelo suena a lo que es, y la sala lo devuelve más bajo
    pico({de,n},{tono,ruido}){const k=azar(.95,1.05),q=n??de,oro=(m,t0,t1)=>caen(m,t0,t1,t=>{const f=azar(3300,5200);tono(t,{de:f,a:f*.99,dura:azar(.07,.16),v:azar(.05,.11)});tono(t,{de:f*1.52,dura:.05,v:.04})}),
      eco=f=>[[0,1],[.13,.3],[.25,.12]].forEach(([t,v])=>f(t,v));
      if(q==='agua'){tono(0,{de:210*k,a:760*k,dura:.1,v:.5});ruido(.01,{tipo:'bandpass',de:1200,a:420,dura:.3,v:.3});return oro(5,.1,.5)}
      if(q==='mimic'){eco((t,v)=>{tono(t,{forma:'triangle',de:430*k,a:150,dura:.09,v:.6*v});ruido(t,{tipo:'bandpass',de:1100,q:2,dura:.05,v:.6*v})});tono(.1,{forma:'sawtooth',de:82*k,a:50,dura:.42,v:.4,filtro:320});return oro(6,.12,.55)}
      if(q==='mine'){tono(0,{de:105*k,a:44,dura:.16,v:.8});ruido(0,{de:620,a:160,dura:.16,v:.6});return caen(3,.09,.3,t=>ruido(t,{de:500,dura:.05,v:.14}))}
      if(q==='wait'){eco((t,v)=>{tono(t,{forma:'triangle',de:300*k,a:170,dura:.1,v:.6*v});ruido(t,{tipo:'bandpass',de:950*k,q:3,dura:.05,v:.6*v})});return caen(5,.08,.34,t=>tono(t,{forma:'triangle',de:azar(500,1100),a:380,dura:.022,v:azar(.06,.15)}))}
      if(q==='done'){tono(0,{de:120*k,a:55,dura:.13,v:.7});ruido(0,{de:1100,a:180,dura:.2,v:.5});return caen(4,.07,.32,t=>ruido(t,{de:azar(500,900),a:200,dura:.05,v:.2}))}
      const p=q==='claude',viejo=q==='parked';eco((t,v)=>{for(const[f,d,a]of p?[[2350,.16,.16],[3610,.1,.1]]:viejo?[[920,.06,.14]]:[[1480,.13,.16],[2260,.09,.11]])tono(t,{de:f*k,a:f*k*.99,dura:d,v:a*v});tono(t,{forma:'triangle',de:(viejo?170:215)*k,a:105,dura:.09,v:.45*v})});
      ruido(0,{tipo:'highpass',de:viejo?1200:2300,dura:viejo?.12:.03,v:viejo?.2:.35});caen(viejo?8:5,.08,.4,t=>ruido(t,{tipo:'bandpass',de:azar(1500,p?4600:3200),q:4,dura:.02,v:azar(.08,.22)}))},
    // La losa que cede y cuatro campanas que suben, con la sala detrás
    hecho(_,{tono,ruido}){tono(0,{de:98,a:49,dura:.3,v:.5});ruido(0,{de:420,a:120,dura:.22,v:.25});for(const[eco,v]of[[0,.3],[.21,.1],[.42,.04]])[293.66,440,587.33,739.99].forEach((n,i)=>{const t=.06+eco+i*.115,l=i===3;tono(t,{de:n,dura:l?.8:.34,v});tono(t,{de:n*2.76,dura:l?.3:.12,v:v*.28})})},
  },
};

/* ---------- la mesa: donde se mezcla. Vale también para un OfflineAudioContext, y así se mide sin altavoces ---------- */
const VOLUMEN=.22;
export function mesa(ctx){
  const sale=ctx.createGain(),blanco=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),x=blanco.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
  sale.gain.value=VOLUMEN;sale.connect(ctx.destination);
  // Una voz: todo lo de un sonido, que se puede cortar junto
  return{voz(){const v=ctx.createGain(),t0=ctx.currentTime+.005;v.connect(sale);
    const pon=(f,t,{dura,v:alto,tipo='lowpass',filtro,q=.7,de,a})=>{const g=ctx.createGain(),fin=t+dura;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(alto,t+.003);g.gain.exponentialRampToValueAtTime(1e-4,fin);
      let n=f;if(filtro){const b=ctx.createBiquadFilter();b.type=tipo;b.Q.value=q;b.frequency.setValueAtTime(filtro,t);if(f.buffer&&a)b.frequency.exponentialRampToValueAtTime(a,fin);n=f.connect(b)}n.connect(g).connect(v);f.start(t,...(f.buffer?[azar(0,.5)]:[]));f.stop(fin+.02)};
    return{calla(){const t=ctx.currentTime;v.gain.setValueAtTime(1,t);v.gain.linearRampToValueAtTime(0,t+.025)},corta:()=>v.disconnect(),
      tono(t,o){const f=ctx.createOscillator();t+=t0;f.type=o.forma||'sine';f.frequency.setValueAtTime(o.de,t);if(o.a)f.frequency.exponentialRampToValueAtTime(o.a,t+o.dura);pon(f,t,o)},
      ruido(t,o){const f=ctx.createBufferSource();f.buffer=blanco;pon(f,t+t0,{...o,filtro:o.de})}}}};
}

/* ---------- cuándo suena ---------- */
export function crearSonido({store}){
  let ctx,m,voz,duerme=0;const si=()=>store.get('sonido',true),GESTOS=['pointerup','touchend','click','keydown'];
  // El navegador solo deja sonar tras un clic; el primero abre la mesa, que se apaga cuando no suena nada
  const siesta=()=>{clearTimeout(duerme);duerme=setTimeout(()=>ctx.suspend(),2500)};
  function abre(){if(!si())return;if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return cierra();if(navigator.audioSession)navigator.audioSession.type='ambient';ctx=new A;m=mesa(ctx)}ctx.resume().then(()=>{cierra();siesta()},()=>{})}
  const cierra=()=>GESTOS.forEach(g=>removeEventListener(g,abre,true));GESTOS.forEach(g=>addEventListener(g,abre,true));
  // Un sonido corta al anterior: muchos golpes seguidos no se suman
  async function toca(que,dato){if(!ctx||!si()||document.hidden)return;clearTimeout(duerme);const t=performance.now();if(ctx.state!=='running')await ctx.resume().catch(()=>{});
    if(ctx.state==='running'&&si()&&!document.hidden&&performance.now()-t<300){voz?.calla();voz=m.voz();(SONIDOS[SKIN.id]?.[que]??SONIDOS.pradera[que])(dato,voz)}siesta()}
  const calla=()=>{voz?.corta();voz=null};document.addEventListener('visibilitychange',()=>{if(document.hidden)calla()});

  $('#shuffle').insertAdjacentHTML('afterend','<button id="silencio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path class="on" d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5m0-5l-5 5"/></svg></button>');
  document.head.insertAdjacentHTML('beforeend',`<style>#silencio{position:absolute;right:12px;top:54px;z-index:1;width:44px;height:40px;padding:0;display:grid;place-items:center;background:var(--slab)}#silencio:hover{background:var(--alza)}#silencio svg{width:22px;height:22px;fill:none;stroke:var(--ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#silencio path:first-child{fill:var(--ink)}#silencio[aria-pressed=true] .on,#silencio[aria-pressed=false] .off{display:none}#silencio[aria-pressed=true]{color:var(--mute)}#silencio[aria-pressed=true] svg{opacity:.6}
.movil #sonido label{min-height:44px}</style>`);
  const b=$('#silencio');
  function pinta(){const s=si();b.setAttribute('aria-pressed',!s);b.setAttribute('aria-label','Silenciar el tablero');b.title=s?'Silenciar el tablero (tecla M)':'Volver a poner el sonido (tecla M)';const i=$('#sonido input');if(i)i.checked=s}
  function pon(v){store.set('sonido',v);if(!v)calla();pinta()}
  b.onclick=()=>pon(!si());addEventListener('storage',e=>{if(e.key==='sonido'||e.key===null){if(!si())calla();pinta()}});pinta();
  return{pico:s=>toca('pico',s),hecho:()=>toca('hecho'),alterna:()=>pon(!si()),
    // En la lista del móvil no está el altavoz
    enVista:()=>document.documentElement.classList.contains('lista')?`<h3>Sonido</h3><button>${si()?'Quitar':'Poner'} el sonido</button>`:'',
    parte:{html:`<section id="sonido"><h3>Sonido</h3><label><input type="checkbox" role="switch">Que el tablero suene</label><p>Bajito, y solo por lo que haces tú: al picar el suelo y al pasar una tarea a «Hecho». Las preguntas de tus IAs no suenan. Se recuerda en este navegador, y también se quita con el altavoz de arriba a la derecha.</p></section>`,
      lista(){$('#sonido input').onchange=e=>pon(e.target.checked);pinta()}}};
}
