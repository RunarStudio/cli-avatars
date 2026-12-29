// node --test : mover varias tareas juntas y deshacerlo de una vez. Sin navegador ni servidor.
const test=require('node:test'),ok=require('node:assert/strict');
let mueve,deshace,acomoda;test.before(async()=>{({mueve,deshace}=await import('./grupo.js'));({acomoda}=await import('./orden.js'))});
const t=(file,prio='high')=>({file,title:file,prio}),copia=x=>JSON.parse(JSON.stringify(x));
// Un servidor de mentira: guarda la prioridad y dice que no a las de «no»
const casa=(slots,no=[])=>({slots,cambia:x=>x.prio==='low'?{}:{prio:'low'},async escribe(x,set,nota){if(no.includes(x.file)){nota.falla?.('no hay permiso');return false}const antes=x.prio;x.prio=set.prio;nota.apunta?.({prio:antes});return true}});
// Las de l caen en la columna B a partir de «en»; dentro ya hay x (0) e y (1)
const slot=(l,en,otros=[{f:'x',i:0},{f:'y',i:1}])=>{const r=acomoda({otros,n:l.length,en}),s=i=>({c:'B',i});return{van:Object.fromEntries(l.map((x,k)=>[x.file,s(r.suelto[k])])),corren:Object.fromEntries(Object.entries(r.corren).map(([f,i])=>[f,s(i)]))}};
const inicio=()=>({a:{c:'A',i:0},b:{c:'A',i:2},c:{c:'A',i:3},x:{c:'B',i:0},y:{c:'B',i:1}});
test('van juntas, en su orden, y las de allí se corren',async()=>{const s=inicio(),l=[t('a'),t('b'),t('c')],r=await mueve(l,slot(l,1),casa(s));
  ok.deepEqual([s.x.i,s.a.i,s.b.i,s.c.i,s.y.i],[0,1,2,3,4]);ok.deepEqual(l.map(x=>x.prio),['low','low','low']);ok.equal(r.n,3);ok.equal(r.mal.length,0)});
test('un «Deshacer» las devuelve todas a su sitio exacto',async()=>{const s=inicio(),antes=copia(s),l=[t('a'),t('b'),t('c')],d=casa(s),r=await mueve(l,slot(l,1),d);
  ok.deepEqual(await deshace(r,{...d,tarea:f=>l.find(x=>x.file===f)}),[]);ok.deepEqual(s,antes);ok.deepEqual(l.map(x=>x.prio),['high','high','high'])});
test('si una no se puede guardar, se dice cuál y las demás se quedan movidas',async()=>{const s=inicio(),l=[t('a'),t('b'),t('c')],d=casa(s,['b']),r=await mueve(l,slot(l,1),d);
  ok.deepEqual(r.mal,[{file:'b',titulo:'b',por:'no hay permiso'}]);ok.deepEqual(s.b,{c:'A',i:2});ok.equal(s.a.c+s.c.c,'BB');ok.equal(r.n,2);
  await deshace(r,{...d,tarea:f=>l.find(x=>x.file===f)});ok.deepEqual(s,inicio())});
test('si no se guarda ninguna, nadie se ha corrido',async()=>{const s=inicio(),l=[t('a'),t('b')],r=await mueve(l,slot(l,0),casa(s,['a','b']));ok.deepEqual(s,inicio());ok.equal(r.n,0);ok.equal(r.mal.length,2)});
test('dentro de su columna solo cambia el orden: no se guarda nada en las notas',async()=>{const s=inicio(),l=[t('x','low'),t('y','low')],d=casa(s);let n=0;s.z={c:'B',i:2};
  const r=await mueve(l,{van:{x:{c:'B',i:1},y:{c:'B',i:2}},corren:{z:{c:'B',i:0}}},{...d,escribe:async()=>{n++;return true}});ok.equal(n,0);ok.equal(r.n,2);ok.deepEqual([s.z.i,s.x.i,s.y.i],[0,1,2]);
  await deshace(r,{...d,tarea:()=>{}});ok.deepEqual([s.x.i,s.y.i,s.z.i],[0,1,2])});
test('unas de la columna y otras de fuera, a la vez',async()=>{const s=inicio(),l=[t('a'),t('y','low')],d=casa(s),va=slot(l,1,[{f:'x',i:0}]),r=await mueve(l,va,d);ok.equal(r.n,2);ok.deepEqual([s.x.i,s.a.i,s.y.i],[0,1,2]);
  await deshace(r,{...d,tarea:f=>l.find(x=>x.file===f)});ok.deepEqual(s,inicio())});
test('sin sitio pedido (aparcar, hecho) no se toca el de nadie',async()=>{const s=inicio(),l=[t('a'),t('b')],r=await mueve(l,undefined,casa(s));ok.equal(r.n,2);ok.deepEqual(s,inicio())});
test('al deshacer, la nota que ya no existe se dice y las demás vuelven',async()=>{const s=inicio(),l=[t('a'),t('b')],d=casa(s),r=await mueve(l,slot(l,2),d),mal=await deshace(r,{...d,tarea:f=>f==='a'?undefined:l.find(x=>x.file===f)});ok.equal(mal.length,1);ok.equal(mal[0].titulo,'a'.slice(0,-3));ok.deepEqual(s.b,{c:'A',i:2})});
test('al sacarlas de «Aparcado» el motivo se va y vuelve con ellas',async()=>{const l=[{...t('a'),status:'parked',aparque:'luego'},{...t('b'),status:'parked'}],pide=[];
  const d={slots:{},cambia:()=>({status:'active'}),async escribe(x,set,nota){pide.push(set);const prev={};for(const k in set){prev[k]=x[k];x[k]=set[k]}nota.apunta?.(prev);return true}},r=await mueve(l,null,d);
  ok.deepEqual(pide,[{status:'active',aparque:''},{status:'active'}]);await deshace(r,{...d,tarea:f=>l.find(x=>x.file===f)});ok.deepEqual(l.map(x=>[x.status,x.aparque]),[['parked','luego'],['parked',undefined]])});
