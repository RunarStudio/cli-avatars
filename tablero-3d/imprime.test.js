// node --test : la hoja de «Me toca»: lo que lleva cada tarea, y nada sin escapar.
const test=require('node:test'),ok=require('node:assert/strict');
test('título, prioridad, paso, fecha y pregunta; lo que falta no deja hueco',async()=>{globalThis.document={};const{hoja}=await import('./imprime.js'),esc=s=>s.replace(/</g,'&lt;');
  const h=hoja([{titulo:'Medir <Luna>',prioridad:'Alta',paso:'Mirar la foto',fecha:'3 ene',preguntas:['¿Así?']},{titulo:'Otra',prioridad:'',paso:'',fecha:'',preguntas:[]}],{esc,dia:'jueves'});
  for(const x of['Medir &lt;Luna>','Prioridad alta · Fecha límite: 3 ene','Mirar la foto','¿Así?','jueves · 2 tareas'])ok.ok(h.includes(x),x);
  ok.equal(h.split('Siguiente paso').length,2);ok.equal(h.split('Pregunta abierta').length,2);ok.ok(hoja([],{esc,dia:'x'}).includes('0 tareas'))});
