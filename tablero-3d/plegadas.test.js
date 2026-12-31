const test=require('node:test'),assert=require('node:assert');
// Sin navegador: movil.js no se carga
const M=import('data:text/javascript,'+encodeURIComponent(require('fs').readFileSync(require('path').join(__dirname,'plegadas.js'),'utf8').replace(/^import .*$/m,'const telefono=()=>false;')));
const base={paso:3.28,borde:.32,zg:.35};

test('sin plegar, el tablero mide lo de siempre',async()=>{const{reparte}=await M;
  for(const cols of[1,2,3])for(const sin of[false,true]){const zw=cols*3.28+.32,W=zw*3+.7,{W:w,baja,r}=reparte({...base,l:[],cols,sin});
    assert.ok(Math.abs(w-W)<1e-9);assert.equal(baja,false);assert.deepEqual(['mine','claude','wait'].map(n=>r[n].x.toFixed(4)),[0,zw+.35,2*(zw+.35)].map(x=>x.toFixed(4)));
    if(sin){assert.ok(!r.parked);assert.equal(r.done.cols,cols*3);assert.ok(Math.abs(r.done.w-W)<1e-9)}
    else{assert.equal(r.parked.cols,cols*2);assert.ok(Math.abs(r.parked.w-(zw*2+.35))<1e-9);assert.equal(r.done.cols,cols);assert.ok(Math.abs(r.done.x-2*(zw+.35))<1e-9)}}});

test('el hueco se cierra y nada se pisa, con cualquier combinación',async()=>{const{reparte,TODAS,FINA,cabe}=await M;
  for(let m=0;m<32;m++){const l=TODAS.filter((_,i)=>m>>i&1);if(!cabe(l))continue;
    for(const cols of[2,3])for(const sin of[false,true]){const{W,r}=reparte({...base,l,cols,sin}),dice=JSON.stringify({l,cols,sin});
      for(const n of l.slice(0,3))if(['mine','claude','wait'].includes(n))assert.equal(r[n].w,FINA,dice);
      for(const fila of[['mine','claude','wait'],sin?['done']:['parked','done']]){let x=0;for(const n of fila){assert.ok(Math.abs(r[n].x-x)<1e-6,dice+n);x=r[n].x+r[n].w+.35;if(!r[n].fina)assert.ok(r[n].cols*3.28+.32<=r[n].w+1e-6,dice+n)}assert.ok(Math.abs(x-.35-W)<1e-6,dice)}}}});

test('siempre queda una de arriba, y lo guardado raro no cuenta',async()=>{const{alterna,sanea}=await M;
  assert.deepEqual(alterna([],'wait'),['wait']);assert.deepEqual(alterna(['wait'],'wait'),[]);
  const dos=['mine','wait'];assert.equal(alterna(dos,'claude'),dos);assert.deepEqual(alterna(dos,'done'),['mine','wait','done']);
  assert.deepEqual(sanea(['mine','claude','wait']),[]);assert.deepEqual(sanea('x'),[]);assert.deepEqual(sanea(['otra','done']),['done'])});
