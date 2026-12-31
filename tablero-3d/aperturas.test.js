// node --test : la última vez que se abrió, y las abiertas hoy que siguen igual.
const test=require('node:test'),ok=require('node:assert/strict');
const T=+new Date(2026,11,31,12,0),H=36e5;
test('la de antes es la que se cuenta, y la primera de hoy no se mueve',async()=>{const{apunta}=await import('./aperturas.js');
  let d=apunta({},'a.md',T-30*H);ok.deepEqual(d['a.md'],{u:T-30*H,a:0,p:T-30*H});
  d=apunta(d,'a.md',T-H);ok.deepEqual(d['a.md'],{u:T-H,a:T-30*H,p:T-H});
  d=apunta(d,'a.md',T);ok.deepEqual(d['a.md'],{u:T,a:T-H,p:T-H})});
test('lo de hace más de 90 días se olvida',async()=>{const{apunta}=await import('./aperturas.js');
  ok.deepEqual(Object.keys(apunta({'v.md':{u:T-91*864e5,a:0,p:0},'n.md':{u:T-H,a:0,p:T-H}},'a.md',T)),['n.md','a.md'])});
test('abierta hoy y sin cambios: si la nota cambia después, deja de serlo',async()=>{const{igual}=await import('./aperturas.js'),x={u:T,a:0,p:T-H};
  ok.equal(igual(x,T-2*H,T),true);ok.equal(igual(x,T-H/2,T),false);ok.equal(igual(x,T-2*H,T+24*H),false);ok.equal(igual(undefined,1,T),false)});
test('cuándo fue, dicho corto',async()=>{const{cuandoFue}=await import('./aperturas.js');
  ok.equal(cuandoFue(T-2e4,T),'hace un momento');ok.equal(cuandoFue(T-5*6e4,T),'hace 5 min');ok.match(cuandoFue(T-3*H,T),/^hoy, 0?9:00$/);ok.match(cuandoFue(T-24*H,T),/^ayer, 12:00$/);ok.match(cuandoFue(T-72*H,T),/^el 28 dic/)});
