// node --test : dos bots el mismo día en la misma tarea, y quién la tuvo antes.
const test=require('node:test'),ok=require('node:assert/strict');
const D=864e5,f=(ia,bot,desde,o={})=>({ia,bot,desde,...o}),t=(...firmas)=>({firmas});
test('dos bots con nombre el mismo día; sin nombre, o el mismo dos veces, no',async()=>{const{firmantes}=await import('./quien-antes.js');
  ok.deepEqual(firmantes(t(f('Cursor','Lente',5),f('Grok','Eco',9)),0,D),['Cursor · Lente','Grok · Eco']);
  ok.deepEqual(firmantes(t(f('Claude','',5),f('Claude','Órbita',9)),0,D),[]);ok.deepEqual(firmantes(t(f('Claude','Órbita',5),f('Claude','órbita',9)),0,D),[]);
  ok.deepEqual(firmantes(t(f('Cursor','Lente',5),f('Grok','Eco',D+1)),0,D),[]);ok.deepEqual(firmantes({},0,D),[])});
test('antes la tuvo: el último distinto del que la tiene',async()=>{const{anterior}=await import('./quien-antes.js');
  ok.equal(anterior(t(f('Claude','Brasa',1),f('Cursor','Lente',2),f('Grok','Eco',3,{viva:1}))).bot,'Lente');
  ok.equal(anterior(t(f('Cursor','Lente',1),f('Grok','Eco',2),f('Grok','Eco',3,{viva:1}))).bot,'Lente');
  ok.equal(anterior(t(f('Claude','',1),f('Claude','Brasa',2,{viva:1}))),null);ok.equal(anterior(t(f('Claude','',1))),null);ok.equal(anterior({}),null)});
