// «Lo acabas de tocar»: un aro fino, claro y quieto en el borde de arriba de la última caja que el dueño abrió, movió o guardó. Una a la vez.
import * as T from 'three';
export const DURA=4000,FUNDE=600;
// Cuánto se ve, de 0 a 1, y en cuántos ms hace falta otro fotograma; con calma no se funde
export function luz(ms,calma){if(ms>=DURA)return[0,Infinity];const k=calma?1:Math.min(1,(DURA-ms)/FUNDE);return[k,calma?Infinity:k<1?0:DURA-FUNDE-ms+1]}
// Un aro alrededor de una caja. capas: [separación, grosor, color, opacidad, altura]
export function aro(BW,BD,capas){
  const marco=(w,d,r)=>{const s=new T.Shape(),x=-w/2,y=-d/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
  const forma=(m,g)=>{const s=marco(BW+m+g,BD+m+g,.2);s.holes.push(marco(BW+m,BD+m,.16));return new T.ShapeGeometry(s,5).rotateX(-Math.PI/2)};
  // Blanco con su filo oscuro debajo: se lee igual sobre césped, arena o neón
  const capa=([m,g,color,opacity,y])=>{const o=new T.Mesh(forma(m,g),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}));o.userData.op=opacity;o.position.y=y;o.renderOrder=3;o.raycast=()=>{};return o};
  const g=new T.Group();g.visible=false;g.add(...capas.map(capa));return g}
export function crearTocada(scene,{BW,BD,caja,despierta}){let file='',t=0,fin=0;
  const g=aro(BW,BD,[[.06,.24,'#101418',.55,0],[.1,.14,'#ffffff',1,.01]]);scene.add(g);
  const enLista=()=>{for(const e of document.querySelectorAll('#lista .tar'))e.classList.toggle('tocada',e.dataset.f===file)};
  return{
    marca(f){if(!f)return;file=f;t=performance.now();clearTimeout(fin);fin=setTimeout(()=>{file='';enLista();despierta()},DURA);enLista();despierta()},
    muda(c){file=c(file)},
    // Como tick(): 0 mientras se apaga
    tick(now,calma){const b=file&&caja(file),[k,pide]=b?luz(now-t,calma):[0,Infinity];g.visible=k>0;if(!g.visible)return Infinity;
      g.position.copy(b.p);g.position.y+=b.v.h+.16;g.rotation.copy(b.v.g.rotation);g.scale.setScalar(b.s);for(const o of g.children)o.material.opacity=o.userData.op*k;return pide}}}
