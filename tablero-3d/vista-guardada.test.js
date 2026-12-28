// node --test : la vista que se guarda y cómo se repone con datos raros, otra ventana u otro tablero. Sin navegador.
const test=require('node:test'),ok=require('node:assert/strict');
let resume,repon,crearVistaGuardada;test.before(async()=>{({resume,repon,crearVistaGuardada}=await import('./vista-guardada.js'))});
const lay={w:20,d:20},V={az:.2,el:.9,zoom:2.5,cx:3,cz:-2},bien={az:.2,el:.9,zoom:2.5,entero:false,x:.1,z:8};
test('ida y vuelta: el mismo ángulo, zoom y sitio',()=>{const d=JSON.parse(JSON.stringify(resume(V,false,{x:4,z:-3},lay)));ok.deepEqual(repon(d,lay,.7),{az:.2,el:.9,zoom:2.5,entero:false,x:4,z:-3})});
test('centrada no guarda sitio: vale para cualquier tablero',()=>{const d=resume({...V,cx:0,cz:0},true,{x:1,z:1},lay);ok.equal('x'in d,false);ok.deepEqual(repon(d,lay,.4),{az:.2,el:.9,zoom:2.5,entero:true})});
test('lo que no vale no se usa',()=>{for(const d of[null,undefined,0,'x',[],{},{...bien,az:null},{...bien,el:'0.9'},{...bien,zoom:NaN},{...bien,zoom:Infinity}])ok.equal(repon(d,lay,.7),null)});
test('lo que se sale se recorta',()=>{const r=repon({...bien,az:9,el:0,zoom:900},lay,.7);ok.deepEqual([r.az,r.el,r.zoom],[.75,.5,6]);ok.equal(repon({...bien,zoom:.1},lay,.7).zoom,.7)});
test('un sitio raro no impide el ángulo y el zoom',()=>{for(const x of[null,'a',NaN]){const r=repon({...bien,x},lay,.7);ok.equal(r.zoom,2.5);ok.equal('x'in r,false)}});
test('más filas: sigue mirando a la misma altura desde arriba',()=>{ok.equal(repon(bien,{w:20,d:30},.7).z,8-15)});
test('el tablero encogió: al borde con cajas, no al suelo vacío',()=>{const r=repon({...bien,z:19},{w:20,d:10},.7);ok.equal(r.z,3.5);ok.equal(r.x,2);const s=repon({...bien,x:3,z:-40},lay,.7);ok.deepEqual([s.x,s.z],[8.5,-8.5])});
test('el estanque de los libres también vale',()=>{const libres={x:12,z:-8,w:4,d:5};ok.equal(repon({...bien,x:.7,z:4},lay,.7,libres).x,14);const r=repon({...bien,x:.9,z:7},lay,.7,libres);ok.deepEqual([r.x,r.z],[14.5,-4.5])});
test('guarda una vez al descansar, y un salto no se guarda',t=>{t.mock.timers.enable({apis:['setTimeout']});const oye={};globalThis.addEventListener=(e,f)=>oye[e]=f;const v={...V},l=[],g=crearVistaGuardada({V:v,store:{set:(k,x)=>l.push([k,x])},saca:()=>v.zoom});
  for(let i=0;i<50;i++){v.zoom=1+i/100;g.apunta();t.mock.timers.tick(16)}ok.equal(l.length,0);t.mock.timers.tick(600);ok.deepEqual(l,[['vista',1.49]]);
  v.zoom=2;g.apunta();v.cx=9;t.mock.timers.tick(700);ok.equal(l.length,1);v.zoom=3;g.apunta();oye.pagehide();ok.equal(l.length,2);oye.pagehide();ok.equal(l.length,2);delete globalThis.addEventListener});
