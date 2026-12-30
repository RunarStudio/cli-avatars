// node --test : qué captura va en la caja y dónde cabe. No abre ningún navegador.
const test=require('node:test'),ok=require('node:assert/strict'),fs=require('fs'),path=require('path'),lee=()=>import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(path.join(__dirname,'capturas.js'),'utf8')));
const f=(cita,x={})=>({cita,tipo:'imagen',estado:'ok',...x});
test('la última que se adjuntó; ni una que falta, ni una nota, ni una imagen del proyecto',async()=>{const{ultima}=await lee();
  ok.equal(ultima({archivos:[f('adjuntos/2026-12-02-101010-aaaaaa.png'),f('adjuntos/2026-12-20-101010-bbbbbb.jpg'),f('adjuntos/2026-12-29-101010-cccccc.jpg',{estado:'falta'}),f('adjuntos/Otra.md',{tipo:'md'}),f('src/z.png')]}).cita,'adjuntos/2026-12-20-101010-bbbbbb.jpg');ok.equal(ultima({archivos:[f('src/z.png')]}),null);ok.equal(ultima({}),null)});
test('cuanto más sitio, mayor; si taparía algo, no va',async()=>{const{sitio}=await lee(),sola=sitio(996,464,[[45,20,500,130]]),dos=sitio(996,464,[[45,20,900,130],[45,160,800,130]]);
  ok.equal(sola[3],230);ok.ok(dos[3]<230&&dos[1]>=290);ok.equal(sitio(996,464,[[45,360,900,100]]),null);
  for(const o of[[[45,20,900,130]],[[45,368,640,104]],[[700,392,200,80]]]){const s=sitio(996,464,o);if(s)for(const[a,b,c,d]of o)ok.ok(a>=s[0]+s[2]||a+c<=s[0]||b>=s[1]+s[3]||b+d<=s[1])}});
