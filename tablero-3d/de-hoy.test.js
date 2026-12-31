// node --test : las que pasaron hoy de las IAs a «Me toca», y las que estrenan siguiente paso.
const test=require('node:test'),ok=require('node:assert/strict');
const T=+new Date(2026,11,31,12,0),c=(de,a,t=T)=>({t,quien:'Claude',de,a}),con=(...columnasHoy)=>({status:'active',rastro:{columnasHoy}});
test('de las IAs a «Me toca», aunque luego se moviera; lo de otra columna u otro día no cuenta',async()=>{const{pasoAMi}=await import('./de-hoy.js');
  ok.equal(pasoAMi(con(c('IAs','Me toca'),c('Me toca','IAs')),T),true);ok.equal(pasoAMi(con(c('Aparcado','Me toca')),T),false);ok.equal(pasoAMi(con(c('IAs','Me toca',T-864e5)),T),false);ok.equal(pasoAMi({},T),false)});
test('siguiente paso cambiado hoy, y no en una hecha',async()=>{const{pasoNuevo}=await import('./de-hoy.js'),t=que=>({status:'active',rastro:{cambiosHoy:[{t:T,quien:'Claude',que}]}});
  ok.equal(pasoNuevo(t(['nota','siguiente paso']),T),true);ok.equal(pasoNuevo(t(['nota']),T),false);ok.equal(pasoNuevo({...t(['siguiente paso']),status:'done'},T),false)});
test('si no cabe, la marca callada se va antes y sin «+N»',async()=>{const{sitios}=await import('./caja-marcas.js'),mide=()=>200,l=[{txt:'Espera 2 h',prisa:2},{txt:'Vista hoy',prisa:8,calla:1}],s={x:0,techo:0,suelo:56,altos:[56],mide};
  ok.deepEqual(sitios(l,{...s,ancho:500}).marcas.map(m=>m.txt),['Espera 2 h','Vista hoy']);ok.deepEqual(sitios(l,{...s,ancho:300}).marcas.map(m=>m.txt),['Espera 2 h'])});
