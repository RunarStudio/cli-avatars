// Botones «Buscar actualizaciones» y «Actualizar» de la ventana de ajustes. Actualizar trae lo nuevo y recarga la página, sin perder nada a medio escribir.
import {MOVIL,CAIDO} from './movil.js';
const CLAVE='actualizado',$=s=>document.querySelector(s),espera=ms=>new Promise(r=>setTimeout(r,ms)),cambios=n=>`${n} ${n>1?'cambios nuevos':'cambio nuevo'}`;

// say y post son los de la página; aMedias() dice qué se perdería al recargar; parar() deja de pedir datos mientras el servidor se reinicia
export function botonActualizar({say,post,aMedias,parar}){
  const mira=$('#buscar'),upd=$('#upd'),txt=$('#updt');let hay=false;
  // Con la ventana cerrada, el aviso sale en el tablero
  const di=(m,acts=[],ms=3e4)=>{txt.textContent=m;if(!$('#ajustes').open||acts.length){$('#ajustes').close();say(m,acts,ms)}};
  const pinta=ocupado=>{mira.disabled=ocupado;upd.disabled=ocupado||!hay;upd.classList.toggle('main',hay);mira.classList.toggle('main',!hay)};
  const fallo=e=>di(e instanceof TypeError?CAIDO:e.message);
  const recargar=msg=>{try{sessionStorage[CLAVE]=msg}catch{}location.reload()};
  mira.onclick=async()=>{
    pinta(true);txt.textContent='Buscando…';
    try{const r=await post('/api/buscar',{});hay=!!(r.cambios||r.reinicia);
      di(r.cambios?`Hay ${cambios(r.cambios)} en «${r.rama}».`:r.reinicia?`Ya tienes lo último de «${r.rama}», pero el tablero sigue con el código anterior. «Actualizar» lo reinicia.`:`No hay nada nuevo. Ya tienes lo último de «${r.rama}».`);
    }catch(e){hay=false;fallo(e)}finally{pinta(false)}
  };
  upd.onclick=async()=>{
    const m=aMedias();if(m)return di(`Antes de actualizar, ${m}.`);
    pinta(true);txt.textContent='Trayendo lo nuevo…';
    try{
      const r=await post('/api/actualizar',{}),n=r.cambios;hay=false;
      if(!n&&!r.reinicia)return di(`Ya tienes lo último de «${r.rama}».`);
      const msg=n?`Actualizado: ${cambios(n)} de «${r.rama}».`:`Ya tenías lo último de «${r.rama}»; el tablero se ha reiniciado para usarlo.`;
      if(r.reinicia){
        di('Lo nuevo ya está aquí. Reiniciando el tablero…',[],6e8);const seguir=parar();
        for(let i=0;;i++){await espera(500);try{if((await fetch('/api/state')).ok)break}catch{}
          if(i===40)di('Lo nuevo ya está descargado, pero el tablero no ha vuelto a arrancar. '+(MOVIL?'En tu PC, cierra':'Cierra')+' su ventana y ábrelo otra vez con «Abrir Tablero.cmd».',[],6e8)}
        seguir();
      }
      const q=aMedias();if(q)di(`${msg} Para verlo, ${q} y recarga.`,[['Recargar',()=>recargar(msg),1]],6e8);else recargar(msg);
    }catch(e){fallo(e)}finally{pinta(false)}
  };
  // Lo que dejó dicho la recarga de una actualización
  return()=>{let hecho='';try{hecho=sessionStorage[CLAVE]||'';delete sessionStorage[CLAVE]}catch{}if(hecho)say(hecho)};
}
