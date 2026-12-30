// El enlace a los filtros puestos: …/#filtros=<uno>,<otro>&buscar=<texto>. Copiarlo, y ponerlos al llegar con uno.
import {llano} from './filtros.js';
const $=s=>document.querySelector(s),cifra=s=>encodeURIComponent(s.normalize('NFC')).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase()),lee=s=>s.replace(/(?:%[0-9a-f]{2})+/gi,x=>{try{return decodeURIComponent(x)}catch{return x}}).normalize('NFC');
export const enlaceFiltro=(loc,l,q)=>loc.origin+loc.pathname+'#'+[l.length&&'filtros='+l.map(cifra).join(','),q&&'buscar='+cifra(q)].filter(Boolean).join('&');
// Lo que pide una dirección: { l, q }, o nada si no es de filtros
export function deHash(hash){if(!/^#(filtros|buscar)=/.test(hash))return;const p=Object.fromEntries(hash.slice(1).split('&').map(x=>[x.split('=')[0],x.slice(x.indexOf('=')+1)]));
  const l=[...new Set((p.filtros||'').split(',').map(x=>lee(x).trim()).filter(Boolean).map(f=>/^[ep]:/.test(f)?llano(f):f))],q=lee(p.buscar||'').trim();return l.length||q?{l,q}:undefined}
// Los que hay, los que no existen aquí, y los que ahora no cumple ninguna tarea
export const reparte=(l,FIL,hay)=>{const r={pon:[],no:[],vacios:[]};for(const f of l)r[!Object.hasOwn(FIL,f)?'no':hay(f)?'pon':'vacios'].push(f);return r};

export function crearEnlaceFiltro({FIL,filtros,hay,say,despeja}){
  const b=document.createElement('button');b.id='penlacef';b.textContent='Copiar enlace';b.title=b.ariaLabel='Copiar enlace a este filtro';$('#filtrado').lastChild.before(b);
  b.onclick=async()=>{const{puestos,texto}=filtros,u=enlaceFiltro(location,puestos,texto);
    try{await navigator.clipboard.writeText(u)}catch{const i=document.createElement('input');i.readOnly=true;i.value=u;i.ariaLabel='Enlace a este filtro';i.onblur=()=>{i.replaceWith(b)};b.replaceWith(i);i.focus();i.select();return say('El navegador no me deja copiar. Te dejo el enlace seleccionado: cópialo tú.',[],8000)}
    say(`Enlace copiado: abre el tablero con este filtro puesto. Guárdalo en tus marcadores si lo usas a menudo.${texto?` Lleva escrito lo que buscas, «${texto}».`:''}`,[],8000)};
  const nombra=f=>Object.hasOwn(FIL,f)&&!/^[A-Z]/.test(f)?FIL[f][0]:f.replace(/^e:/,'#').replace(/^p:/,'proyecto ').normalize('NFC');
  // Pone unos filtros en lugar de los que había; lo que no existe se queda fuera y se dice
  function pon({l,q}){const r=reparte(l,FIL,hay),di=l=>l.map(f=>`«${nombra(f).replace(/^«|»$/g,'')}»`).join(', '),n=[r.no.length&&`No conozco ${di(r.no)}: lo dejo fuera del filtro.`,r.vacios.length&&`Ahora ninguna tarea es de ${di(r.vacios)}.`].filter(Boolean);
    filtros.pon(r.pon,q);if(n.length)say(n.join(' '),[],12000)}
  // Pone solo lo que trae el enlace. La dirección se queda limpia
  function llega(){const p=deHash(location.hash);if(!p)return false;history.replaceState(null,'',location.pathname+location.search);if(!despeja())return true;pon(p);return true}
  addEventListener('hashchange',llega);return{llega,pon,nombra}}
