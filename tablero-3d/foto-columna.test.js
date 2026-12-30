// node --test : qué entra en la foto de una columna. No abre ningún navegador.
const test=require('node:test'),ok=require('node:assert/strict'),fs=require('fs'),path=require('path'),lee=f=>import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(path.join(__dirname,f),'utf8')));
const zs=[{n:'mine',x:-15,z:3,w:10,d:4},{n:'mine',x:-15,z:7,w:10,d:9}];
test('a lo ancho, la columna y nada de la de al lado; a lo alto, del rótulo a la última fila',async()=>{const{marco}=await lee('foto-columna.js'),m=marco({zs,d:20,margen:1.35});
  ok.ok(m.x0<=-16.35&&m.x0>-17);ok.ok(m.x1>-5&&m.x1<-4.825,'la siguiente empieza a .35');ok.ok(m.arriba>10*Math.sin(.98));ok.ok(m.abajo<-6*Math.sin(.98)&&m.abajo>-7)});
test('una caja muy alta no sale cortada',async()=>{const{marco}=await lee('foto-columna.js'),a=marco({zs,d:20}),b=marco({zs,d:20,cajas:[{z:-7,alto:12}]});ok.ok(b.arriba>a.arriba);ok.equal(a.abajo,b.abajo)});
test('ni se pasa de píxeles ni de lo que admite la gráfica, y no se deforma',async()=>{const{medida}=await lee('foto-columna.js');ok.deepEqual(medida({x0:0,x1:10,abajo:0,arriba:10}),[2000,2000]);
  const[w,h]=medida({x0:0,x1:10,abajo:0,arriba:400});ok.ok(w*h<=16e6);const[a,b]=medida({x0:0,x1:10,abajo:0,arriba:400},4096);ok.ok(b<=4096&&Math.abs(b/a-40)<.5)});
