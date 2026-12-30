import test from 'node:test';
import ok from 'node:assert/strict';
import {anchas,enTiras,escala,LADO} from './reparto.js';
const M={alto:.32,paso:2.18,cabeza:2.2},suyas={mine:[4,3,2],claude:[1,1,1],wait:[5,4,2],parked:5,done:6};

test('una columna larga va a dos cajas de ancho en un teléfono de pie, y una corta a una',()=>{
  for(const px of[360,390,430])ok.equal(anchas(px,21),2,px);
  ok.equal(anchas(390,4),1);ok.equal(anchas(390,5),2);ok.equal(anchas(390,0),1);
  ok.equal(anchas(320,21),1); // dos ya no se leerían
  ok.equal(anchas(752,21),4)}); // tumbado

test('cada columna crece sola: la casi vacía no hereda el largo de las otras',()=>{
  const{zs}=enTiras(suyas,M),fin=n=>Math.max(...zs.filter(q=>q.n===n).map(q=>q.z+q.d));
  ok.ok(fin('claude')<fin('mine'));ok.ok(fin('mine')<fin('wait'));
  ok.deepEqual(zs.slice(0,3).map(q=>q.n),['mine','claude','wait']);ok.equal(zs[3].p,1)}); // las skins cuentan con ese orden

test('lo aparcado y lo hecho llenan el hueco de las cortas, sin pisar a nadie',()=>{
  const{zs,calles,fondo}=enTiras(suyas,M);ok.deepEqual(calles,{parked:1,done:0});
  for(const c of[0,1,2]){const l=zs.filter(q=>q.c===c).sort((a,b)=>a.z-b.z);for(let i=1;i<l.length;i++)ok.ok(l[i].z>=l[i-1].z+l[i-1].d)}
  ok.equal(fondo,Math.max(...zs.map(q=>q.z+q.d)));
  ok.deepEqual(enTiras({mine:[1,1,1],claude:[1,1,1],wait:[1,1,1],parked:1,done:1},M).calles,{parked:0,done:2})});

test('no cambian de calle porque crezca una columna, y sin lo aparcado no hay hueco suyo',()=>{
  ok.deepEqual(enTiras({...suyas,claude:[9,9,9]},M,{parked:1,done:0}).calles,{parked:1,done:0});
  const r=enTiras({...suyas,parked:0},M);ok.equal(r.zs.some(q=>q.n==='parked'),false);ok.equal(r.calles.done,1)});

test('las cajas llenan el ancho y ninguna se sale por los lados',()=>{
  const v={alto:680,bajo:66,el:1.3,fov:30,tope:68};
  for(const ancho of[360,390]){const u=escala({...v,ancho,cajas:2}),y=(1-2*66/680)*Math.tan(Math.PI/12),abajo=u*(Math.sin(1.3)+y*Math.cos(1.3))/Math.sin(1.3);ok.ok(Math.abs(abajo*6.28-(ancho-LADO*2))<.01);ok.ok(u>50)}
  ok.equal(escala({...v,ancho:390,cajas:1}),68)});
