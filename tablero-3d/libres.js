// «Ocultar los libres»: en el estanque quedan solo los que trabajan o preguntan. Se guarda en este navegador. Los de la lava se ven siempre, y las cuentas no cambian.
export function crearLibres({store,vista,poule,plano,despierta}){
  poule.oculta=!!store.get('ocultar-libres',false);
  vista.suma('mi-libres',{html(){if(plano())return'';const n=[...poule.plazas].filter(([id,s])=>poule.descansa(id,s)).length,si=poule.oculta;
      return`<h3>Bots libres</h3><label class="inter"><input type="checkbox" role="switch" data-k="libres"${si?' checked':''}>Ocultar los libres</label><p>${si?(n?n+(n===1?' oculto. ':' ocultos. '):'Ahora no hay nadie libre. '):''}Se ven los que trabajan, los que te preguntan y los que están en la lava.</p>`},
    clic(){},escribe(e){poule.oculta=e.checked;store.set('ocultar-libres',e.checked);despierta();vista.pinta()}})}
