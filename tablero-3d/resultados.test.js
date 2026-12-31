// node --test : pasar por los resultados, y dar la vuelta en las puntas.
const test=require('node:test'),ok=require('node:assert/strict');
test('siguiente y anterior, con vuelta',async()=>{const{paso}=await import('./resultados.js'),l=['a','b','c'];
  ok.equal(paso(l,'a',1),'b');ok.equal(paso(l,'c',1),'a');ok.equal(paso(l,'a',-1),'c');ok.equal(paso(l,'b',-1),'a')});
test('sin ninguno aún, o si el de antes ya no está: el primero o el último',async()=>{const{paso}=await import('./resultados.js'),l=['a','b','c'];
  ok.equal(paso(l,'',1),'a');ok.equal(paso(l,'z',-1),'c');ok.equal(paso(['a'],'a',1),'a');ok.equal(paso([],'',1),undefined)});
