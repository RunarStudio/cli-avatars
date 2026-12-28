// El sonido del tablero, hecho aquí, sin archivos de audio. index.html llama a pico(golpe) y a hecho(); el interruptor y el botón de silencio también son de aquí.
// Una skin nueva trae su entrada en SONIDOS, y la que no la tenga suena como Pradera.
import {SKIN} from './skins.js';
import {MOVIL} from './movil.js';
import {PALETA,PERFILES,perfilDe,ponPerfil} from './microsonidos.js';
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
  cyberpunk:{
    // Chapa, rejilla, circuito y agua: seco y metálico, con chispas detrás
    pico({de,n},{tono,ruido}){const k=azar(.96,1.05),q=n??de,chapa=(l,v=1)=>{for(const[f,d,a]of l)tono(0,{de:f*k,a:f*k*.985,dura:d,v:a*v})},bajo=(f,v)=>tono(0,{de:f*k,a:f*.4,dura:.13,v}),
      chispas=(m,v=.14)=>caen(m,.03,.3,t=>ruido(t,{tipo:'highpass',de:azar(4200,7000),dura:azar(.008,.02),v:azar(v*.5,v)}));
      if(q==='agua'||q==='charco'){const c=q==='charco';tono(0,{de:(c?330:200)*k,a:(c?1100:700)*k,dura:c?.07:.11,v:c?.35:.5});ruido(.005,{tipo:'bandpass',de:c?3000:1300,a:c?1200:450,dura:c?.17:.28,v:.35});return caen(c?6:4,.08,.4,t=>c?ruido(t,{tipo:'bandpass',de:azar(2400,4200),q:3,dura:.02,v:azar(.08,.18)}):tono(t,{de:azar(420,700),a:azar(900,1300),dura:.06,v:.13}))}
      if(q==='koi'){for(const[t,f]of[[0,1],[.07,.75],[.14,1.5],[.2,1]])tono(t,{forma:'square',de:740*f*k,a:740*f*k*azar(.7,1.4),dura:.05,v:.11,filtro:3000});tono(.04,{de:196,a:587,dura:.5,v:.34});return tono(.1,{de:294,a:880,dura:.42,v:.18})}
      if(q==='piedra'){chapa([[690,.3,.24],[1130,.24,.18],[1790,.16,.12],[2870,.09,.08]]);bajo(150,.5);return chispas(6)}
      if(q==='mine'){chapa([[820,.15,.22],[1390,.12,.17],[2310,.08,.1]]);bajo(145,.6);return chispas(6)}
      if(q==='wait'){chapa([[1240,.3,.17],[1870,.24,.13],[3120,.14,.07]]);bajo(120,.35);return caen(4,.05,.22,t=>tono(t,{de:azar(1100,1900),dura:.05,v:azar(.05,.1)}))}
      if(q==='claude'){bajo(135,.5);ruido(0,{tipo:'bandpass',de:2600,q:2,dura:.04,v:.4});chispas(9,.2);return[1,.5,1.5].forEach((m,i)=>tono(.05+i*.05,{forma:'square',de:880*m*k,dura:.028,v:.05,filtro:3600}))}
      if(q==='parked'){chapa([[410,.08,.24],[660,.06,.14]]);bajo(120,.6);ruido(0,{de:1500,a:260,dura:.2,v:.45});return caen(7,.08,.4,t=>ruido(t,{tipo:'bandpass',de:azar(900,1900),q:3,dura:.03,v:azar(.1,.22)}))}
      if(q==='done'){chapa([[2050,.07,.18],[3380,.05,.11]]);bajo(170,.5);ruido(0,{tipo:'highpass',de:2400,dura:.03,v:.35});return caen(6,.07,.34,t=>tono(t,{de:azar(2400,4300),dura:.022,v:azar(.05,.12)}))}
      bajo(130,.75);ruido(0,{de:1900,a:300,dura:.12,v:.5});chispas(4);caen(6,.08,.36,t=>ruido(t,{tipo:'bandpass',de:azar(700,1700),q:2.5,dura:.024,v:azar(.12,.28)}))},
    // Cuatro notas en menor sobre un bajo que se abre, con el eco de la calle
    hecho(_,{tono}){tono(0,{forma:'sawtooth',de:73.42,a:73.8,dura:.9,v:.36,filtro:420});for(const[eco,v]of[[0,.22],[.24,.08],[.48,.03]])[587.33,440,698.46,880].forEach((n,i)=>{const l=i===3,t=.02+eco+i*.12;tono(t,{forma:'triangle',de:n,dura:l?.6:.18,v:v*1.5});tono(t,{forma:'square',de:n*1.004,dura:l?.4:.1,v:v*.35,filtro:2400})})},
  },
  playa:{
    // Arena que se hunde y vuelve a caer; más sorda si está mojada, y madera hueca en la tarima
    pico({de,n},{tono,ruido}){const k=azar(.95,1.06),q=n??de,granos=(m,hasta,v,f=4200)=>caen(m,.06,hasta,t=>ruido(t,{tipo:'bandpass',de:azar(f*.7,f*1.4),q:1.6,dura:azar(.02,.05),v:azar(v*.4,v)})),
      golpe=(f,g,v=.7)=>{tono(0,{de:f*k,a:f*.4,dura:.13,v});ruido(0,{de:g*k,a:190,dura:.17,v:.6})};
      if(q==='agua'||q==='charco'){const c=q==='charco';tono(0,{de:(c?190:250)*k,a:(c?620:900)*k,dura:.1,v:.45});ruido(.005,{tipo:'bandpass',de:c?1100:1700,a:c?380:560,dura:c?.42:.28,v:.36});if(c)ruido(.12,{tipo:'bandpass',de:3400,a:1500,q:.6,dura:.5,v:.12});return caen(5,.12,.45,t=>tono(t,{de:azar(560,900),a:azar(1200,1800),dura:.045,v:.12}))}
      if(q==='piedra'){for(const[f,d,v]of[[1420,.09,.18],[2230,.06,.12]])tono(0,{de:f*k,a:f*k*.98,dura:d,v});tono(0,{forma:'triangle',de:230*k,a:130,dura:.08,v:.45});return granos(4,.3,.2,3000)}
      if(q==='parked'){for(const[f,d,v]of[[240,.13,.55],[610,.07,.22]])tono(0,{forma:'triangle',de:f*k,a:f*k*.82,dura:d,v});ruido(0,{tipo:'bandpass',de:1500*k,q:1.5,dura:.05,v:.5});return caen(5,.08,.34,t=>tono(t,{forma:'triangle',de:azar(700,1300),a:560,dura:.022,v:azar(.05,.13)}))}
      if(q==='castillo'){golpe(105,700,.45);ruido(.05,{tipo:'bandpass',de:4600,a:2300,q:.7,dura:1.1,v:.26});return granos(12,1.2,.16,3600)}
      if(q==='mojada'){golpe(150,620);ruido(.02,{tipo:'bandpass',de:950*k,a:280,q:2.2,dura:.16,v:.4});return granos(3,.3,.12,1300)}
      if(q==='ceniza'){golpe(115,800,.6);return granos(6,.4,.14,1500)}
      golpe(q==='campo'?118:128,q==='campo'?1100:800);ruido(.02,{tipo:'bandpass',de:5200*k,a:2600,q:.7,dura:.3,v:.2});granos(9,.5,.15)},
    // Cinco notas de tambor metálico, con la ola que se retira
    hecho(_,{tono,ruido}){ruido(0,{tipo:'bandpass',de:700,a:2600,q:.6,dura:1.1,v:.16});[587.33,739.99,880,739.99,1174.66].forEach((n,i)=>{const t=[0,.14,.21,.35,.46][i],l=i===4;for(const[m,v,d]of[[1,.36,1],[2.01,.17,.6],[3.02,.07,.35]])tono(t,{de:n*m*1.012,a:n*m,dura:(l?.7:.26)*d,v})})},
  },
};

/* ---------- la mesa: donde se mezcla. Vale también para un OfflineAudioContext, y así se mide sin altavoces ---------- */
const VOLUMEN=.22;
export function mesa(ctx){
  const sale=ctx.createGain(),blanco=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),x=blanco.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
  sale.gain.value=VOLUMEN;sale.connect(ctx.destination);
  // Una voz: todo lo de un sonido, que se puede cortar junto
  return{voz(){const v=ctx.createGain(),t0=ctx.currentTime+.005;v.connect(sale);
    const pon=(f,t,{dura,v:alto,sube=.003,tipo='lowpass',filtro,q=.7,de,a})=>{const g=ctx.createGain(),fin=t+dura;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(alto,t+sube);g.gain.exponentialRampToValueAtTime(1e-4,fin);
      let n=f;if(filtro){const b=ctx.createBiquadFilter();b.type=tipo;b.Q.value=q;b.frequency.setValueAtTime(filtro,t);if(f.buffer&&a)b.frequency.exponentialRampToValueAtTime(a,fin);n=f.connect(b)}n.connect(g).connect(v);f.start(t,...(f.buffer?[azar(0,.5)]:[]));f.stop(fin+.02)};
    return{calla(){const t=ctx.currentTime;v.gain.setValueAtTime(1,t);v.gain.linearRampToValueAtTime(0,t+.025)},corta:()=>v.disconnect(),
      tono(t,o){const f=ctx.createOscillator();t+=t0;f.type=o.forma||'sine';f.frequency.setValueAtTime(o.de,t);if(o.a)f.frequency.exponentialRampToValueAtTime(o.a,t+o.dura);pon(f,t,o)},
      ruido(t,o){const f=ctx.createBufferSource();f.buffer=blanco;pon(f,t+t0,{...o,filtro:o.de})}}}};
}

/* ---------- cuándo suena ---------- */
export function crearSonido({store}){
  let ctx,m,voz,micro,duerme=0;const perfil=()=>perfilDe(store),si=()=>perfil()!=='silencioso',GESTOS=['pointerup','touchend','click','keydown'];
  // El navegador solo deja sonar tras un clic; el primero abre la mesa, que se apaga cuando no suena nada
  const siesta=()=>{clearTimeout(duerme);duerme=setTimeout(()=>ctx.suspend(),2500)};
  function abre(){if(!si())return;if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return cierra();if(navigator.audioSession)navigator.audioSession.type='ambient';ctx=new A;m=mesa(ctx)}ctx.resume().then(()=>{cierra();siesta()},()=>{})}
  const cierra=()=>GESTOS.forEach(g=>removeEventListener(g,abre,true));GESTOS.forEach(g=>addEventListener(g,abre,true));
  async function lista(){if(!ctx||!si()||document.hidden)return false;clearTimeout(duerme);const t=performance.now();if(ctx.state!=='running')await ctx.resume().catch(()=>{});siesta();
    return ctx.state==='running'&&si()&&!document.hidden&&performance.now()-t<300}
  // Un sonido corta al anterior: muchos golpes seguidos no se suman. Los cortos van por su lado y no cortan ni el golpe ni «Hecho»
  async function toca(que,dato){if(await lista()){voz?.calla();voz=m.voz();(SONIDOS[SKIN.id]?.[que]??SONIDOS.pradera[que])(dato,voz)}}
  async function breve(que){if(await lista()){micro?.calla();micro=m.voz();PALETA[perfil()][que](micro)}}
  const calla=()=>{voz?.corta();micro?.corta();voz=micro=null};document.addEventListener('visibilitychange',()=>{if(document.hidden)calla()});

  $('#shuffle').insertAdjacentHTML('afterend','<button id="silencio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path class="on" d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5m0-5l-5 5"/></svg></button>');
  document.head.insertAdjacentHTML('beforeend',`<style>#silencio{position:absolute;right:12px;top:54px;z-index:1;width:44px;height:40px;padding:0;display:grid;place-items:center;background:var(--slab)}#silencio:hover{background:var(--alza)}#silencio svg{width:22px;height:22px;fill:none;stroke:var(--ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#silencio path:first-child{fill:var(--ink)}#silencio[aria-pressed=true] .on,#silencio[aria-pressed=false] .off{display:none}#silencio[aria-pressed=true]{color:var(--mute)}#silencio[aria-pressed=true] svg{opacity:.6}
#sonido p{margin:10px 0 0;color:var(--mute);font-size:14px}#sonido .lados{grid-template-columns:repeat(3,1fr)}@media(max-width:560px){#sonido .lados{grid-template-columns:1fr}}</style>`);
  const b=$('#silencio');
  function pinta(){const s=si();b.setAttribute('aria-pressed',!s);b.setAttribute('aria-label','Silenciar el tablero');b.title=s?'Silenciar el tablero (tecla M)':'Volver a poner el sonido (tecla M)';const i=$(`#sonido [value=${perfil()}]`);if(i){i.checked=true;$('#sonido [role=status]').textContent=PERFILES[perfil()][1]}}
  function pon(v){store.set('sonido',v);if(!v)calla();pinta()}
  // Elegir uno lo enseña. El clic ya ha pasado cuando llega el cambio: la mesa se abre aquí
  function elige(p){ponPerfil(store,p);if(p==='silencioso')calla();else{abre();breve('guardar')}pinta()}
  b.onclick=()=>pon(!si());addEventListener('storage',e=>{if(e.key==='sonido'||e.key==='sonido-perfil'||e.key===null){if(!si())calla();pinta()}});pinta();
  return{pico:s=>toca('pico',s),hecho:()=>toca('hecho'),breve,alterna:()=>pon(!si()),
    // En la lista del móvil no está el altavoz
    enVista:()=>document.documentElement.classList.contains('lista')?`<h3>Sonido</h3><button>${si()?'Quitar':'Poner'} el sonido</button>`:'',
    parte:{html:`<section id="sonido"><h3 id="sonido-t">Sonido</h3><div class="lados" role="radiogroup" aria-labelledby="sonido-t">${Object.entries(PERFILES).map(([p,[t]])=>`<label><input type="radio" name="sonido" value="${p}">${t}</label>`).join('')}</div><p role="status"></p><p>Suena bajito lo que haces tú. Picar el suelo y pasar una tarea a «Hecho» suenan como la skin que tengas. Se recuerda en este navegador, y se quita al momento con el altavoz${MOVIL?'':' o la tecla M'}.</p></section>`,
      lista(){$('#sonido .lados').onchange=e=>elige(e.target.value);pinta()}}};
}
