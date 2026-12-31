// node --test : el dato secundario de la caja.
const test=require('node:test'),ok=require('node:assert/strict');
const crea=async p=>(await import('./dato-caja.js')).crearDatoCaja({store:{get:(k,d)=>p??d},prioridades:{high:'Alta'}});
const t={proyecto:'Planetario',priority:'high',status:'active'};

test('sin elegir, lo de siempre',async()=>ok.equal((await crea()).texto(t,'Claude · Trazo','Trazo'),'Claude · Trazo'));
test('proyecto, bot o prioridad',async()=>{
  ok.equal((await crea('proyecto')).texto(t,'x','Trazo'),'Planetario');ok.equal((await crea('bot')).texto(t,'x','Trazo'),'Trazo');ok.equal((await crea('prioridad')).texto(t,'x','Trazo'),'Alta');
});
test('sin ese dato, o ya hecha, queda lo de siempre',async()=>{
  ok.equal((await crea('proyecto')).texto({...t,proyecto:''},'Claude',''),'Claude');ok.equal((await crea('bot')).texto(t,'Claude',''),'Claude');ok.equal((await crea('prioridad')).texto({...t,status:'done'},'Sin chat',''),'Sin chat');
});
test('líneas de la nota: sin contar las vacías ni el título',async()=>{
  const{lineas}=await import('./dato-caja.js'),d=await crea('lineas');
  ok.equal(lineas('\n# Planetario\n\nUna\n\n- dos\n## tres\n'),3);ok.equal(d.texto({...t,body:'# T\nUna'},'x',''),'1 línea');ok.equal(d.texto({...t,body:'Una\ndos'},'x',''),'2 líneas');ok.equal(d.texto({...t,body:'# T\n'},'x',''),'Nota vacía');
  ok.notEqual(d.sig({body:'a'}),d.sig({body:'a\nb'}));ok.equal((await crea('bot')).sig({body:'a'}),(await crea('bot')).sig({body:'a\nb'}));
});
