// Botón «Actualizar»: trae lo último de la rama y recarga la página, sin perder nada a medio escribir.
const CLAVE='actualizado',btn=document.querySelector('#upd'),espera=ms=>new Promise(r=>setTimeout(r,ms));

// say y post son los de la página; aMedias() dice qué se perdería al recargar; parar() deja de pedir datos mientras el servidor se reinicia
export function botonActualizar({say,post,aMedias,parar}){
  let hecho='';try{hecho=sessionStorage[CLAVE]||'';delete sessionStorage[CLAVE]}catch{}
  if(hecho)say(hecho);
  const recargar=msg=>{try{sessionStorage[CLAVE]=msg}catch{}location.reload()};
  btn.onclick=async()=>{
    const m=aMedias();if(m)return say(`Antes de actualizar, ${m}.`);
    btn.disabled=true;btn.textContent='Actualizando…';say('Buscando lo último de tu rama…',[],6e8);
    try{
      const r=await post('/api/actualizar',{}),n=r.cambios;
      if(!n&&!r.reinicia)return say(`Ya tienes lo último de «${r.rama}».`);
      const msg=n?`Actualizado: ${n} ${n>1?'cambios nuevos':'cambio nuevo'} de «${r.rama}».`:`Ya tenías lo último de «${r.rama}»; el tablero se ha reiniciado para usarlo.`;
      if(r.reinicia){
        say('Lo nuevo ya está aquí. Reiniciando el tablero…',[],6e8);const seguir=parar();
        for(let i=0;;i++){await espera(500);try{if((await fetch('/api/state')).ok)break}catch{}
          if(i===40)say('Lo nuevo ya está descargado, pero el tablero no ha vuelto a arrancar. Cierra su ventana y ábrelo otra vez con «Abrir Tablero.cmd».',[],6e8)}
        seguir();
      }
      const q=aMedias();if(q)say(`${msg} Para verlo, ${q} y recarga.`,[['Recargar',()=>recargar(msg),1]],6e8);else recargar(msg);
    }catch(e){say(e instanceof TypeError?'El servidor local no responde. Vuelve a abrir «Abrir Tablero.cmd».':e.message,[],3e4)}
    finally{btn.disabled=false;btn.textContent='Actualizar'}
  };
}
