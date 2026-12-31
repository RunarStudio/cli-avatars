// node --test : marcar una pregunta como leída sin contestarla.
const test=require('node:test'),ok=require('node:assert/strict');
const crea=async(m={})=>({m,l:(await import('./leidas.js')).crearLeidas({store:{get:(k,d)=>m[k]??d,set:(k,v)=>m[k]=v}})});
const q=(...ids)=>({ids});

test('leída, y otra vez sin leer',async()=>{
  const{l}=await crea();ok.equal(l.tiene(q('a.md|x')),false);l.pon(q('a.md|x','c|x'),true);ok.equal(l.tiene(q('c|x')),true);
  l.pon(q('a.md|x','c|x'),false);ok.equal(l.tiene(q('c|x')),false);
});
test('otra pregunta en la misma tarea empieza sin leer, y va delante',async()=>{
  const{l}=await crea();l.pon(q('a.md|vieja'),true);ok.equal(l.tiene(q('a.md|nueva')),false);
  ok.deepEqual(l.ordena([q('a.md|vieja'),q('b'),q('a.md|nueva')]).map(x=>x.ids[0]),['b','a.md|nueva','a.md|vieja']);
});
test('sobrevive a un cambio de nombre y olvida las de hace meses',async()=>{
  const{m,l}=await crea(),{mudanza}=await import('./acciones.js');l.pon(q('a.md|x'),true,1);l.pon(q('a.md|y'),true,1+864e5);
  l.muda(mudanza('a.md','b.md').pasa);ok.equal(l.tiene(q('b.md|y')),true);
  l.pon(q('z'),true,1+61*864e5-1);ok.deepEqual(Object.keys(m.leidas).sort(),['b.md|y','z']);
});
test('la leída sigue contando como pregunta, detrás de las demás',async()=>{
  const{crearTurno}=await import('./turno.js'),q=(t,k)=>({ia:'Claude',ids:[k]}),T=['a','b'].map(f=>({file:f,priority:'high'}));
  const turno=crearTurno({zona:()=>'mine',preguntas:t=>[q(t,t.file)],leida:x=>x.ids[0]==='a'});
  ok.deepEqual(turno.lista(T).map(t=>t.file),['b','a']);ok.equal(turno.de(T[0]).por,'pregunta');ok.equal(turno.de(T[0]).leida,true);ok.equal(turno.de(T[1]).leida,undefined);
});
