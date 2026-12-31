// node --test : qué firma deja la tarea en solo lectura.
const test=require('node:test'),ok=require('node:assert/strict');globalThis.document={head:{insertAdjacentHTML(){}}};
const H=36e5,T=1e12,f=(o)=>({ia:'Grok',bot:'Eco',desde:T-5*H,...o});
test('viva y sin caducar; la renovación cuenta',async()=>{const{firmaViva}=await import('./ocupada.js');
  ok.equal(firmaViva({firmas:[f({viva:1,firma:T-H})]},4*H,T).bot,'Eco');ok.equal(firmaViva({firmas:[f({viva:1})]},4*H,T),null);ok.equal(firmaViva({firmas:[f({fin:T-H})]},4*H,T),null);ok.equal(firmaViva({},4*H,T),null)});
test('solo con el interruptor, y «Editar igualmente» vale para esa firma',async()=>{const{crearOcupada}=await import('./ocupada.js'),hace=(v,solo={si:false},ed=false)=>crearOcupada({store:{get:()=>v},solo,limite:()=>4*H,esc:s=>s,editando:()=>ed}),t={file:'a.md',firmas:[{ia:'Grok',bot:'Eco',desde:Date.now()-H,viva:1}]};
  ok.equal(hace(false).de(t),null);ok.equal(hace(true,{si:true}).de(t),null);ok.equal(hace(true,undefined,true).de(t),null,'a medias no se corta');const o=hace(true);ok.equal(o.de(t).bot,'Eco');o.libera(t);ok.equal(o.de(t),null);ok.ok(o.de({...t,firmas:[{ia:'Grok',bot:'Eco',desde:Date.now()-H/2,viva:1}]}))});
