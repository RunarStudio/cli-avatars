// node --test : las tareas de un bot, por columnas.
const test=require('node:test'),ok=require('node:assert/strict');
const zonas={mine:{t:'Me toca'},claude:{t:'IAs'},done:{t:'Hecho'}},T=(file,z,cerrada)=>({file,z,cerrada,bot:'Trazo'});
const agrupa=async l=>(await import('./de-bot.js')).porColumnas(l,{zonas,zonaDe:t=>t.z,suya:t=>t.bot==='Trazo'});

test('en el orden del tablero, sin columnas vacías ni tareas de otros',async()=>{
  const g=await agrupa([T('a','claude'),T('b','mine'),{file:'c',z:'mine',bot:'Eco'}]);
  ok.deepEqual(g.map(x=>[x.t,x.l.map(t=>t.file)]),[['Me toca',['b']],['IAs',['a']]]);
});
test('de las hechas, las ocho últimas, y cuántas son en total',async()=>{
  const[g]=await agrupa(Array.from({length:12},(_,i)=>T('h'+i,'done',`2026-12-${10+i}`)));
  ok.equal(g.n,12);ok.equal(g.l.length,8);ok.equal(g.l[0].file,'h11');
});
