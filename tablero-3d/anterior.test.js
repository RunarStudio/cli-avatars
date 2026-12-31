// node --test : «Volver a …» en la tarea abierta.
const test=require('node:test'),ok=require('node:assert/strict');
const T=(...l)=>({l:new Map(l.map(f=>[f,{file:f,title:f.toUpperCase()}])),de(f){return this.l.get(f)}});
const crea=async s=>(await import('./anterior.js')).crearAnterior({esc:x=>x.replace(/</g,'&lt;'),tarea:f=>s.de(f)});

test('la primera tarea no tiene a dónde volver; después se va y se vuelve entre dos',async()=>{
  const a=await crea(T('a','b'));a.abre('a');ok.equal(a.html(),'');
  a.abre('b');ok.equal(a.file,'a');ok.match(a.html(),/Volver a «A»/);
  a.abre('a');ok.equal(a.file,'b');
});
test('cerrar y abrir la misma no la pierde',async()=>{
  const a=await crea(T('a','b'));a.abre('a');a.abre('b');a.abre(null);a.abre('b');ok.equal(a.file,'a');
});
test('sobrevive a un cambio de nombre y se va con la tarea',async()=>{
  const s=T('a','b'),a=await crea(s);a.abre('a');a.abre('b');
  s.l.delete('a');s.l.set('c',{file:'c',title:'<C>'});a.muda(f=>f==='a'?'c':f);ok.equal(a.file,'c');ok.match(a.html(),/&lt;C>/);
  s.l.delete('c');ok.equal(a.file,'');ok.equal(a.html(),'');
});
