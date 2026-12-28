// El rastro de luz de quien va andando a una tarea: por donde pisa, del color de su IA. Al llegar, o si no llega, se borra.
import * as T from 'three';
import {camino} from './paseo.js';
const CADA=.12,ANCHO=.09,LUZ=.52,BORRA=800,MAX=700;
export function crearEstelas(scene,IA){const vivas=new Map();
  function nueva(a){const g=new T.BufferGeometry(),i=[];g.setAttribute('position',new T.BufferAttribute(new Float32Array(MAX*6),3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(new Float32Array(MAX*8),4).setUsage(T.DynamicDrawUsage));for(let n=0;n<MAX-1;n++){const k=n*2;i.push(k,k+1,k+2,k+1,k+3,k+2)}g.setIndex(i);g.setDrawRange(0,0);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:LUZ,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.frustumCulled=false;m.raycast=()=>{};scene.add(m);return{m,c:new T.Color(IA[a.bot.ia]),n:0,l:[]}}
  // Cada punto se gira hacia el siguiente: así dobla las esquinas sin romperse
  function pinta(e,i){const p=e.l[i],a=e.l[i-1]??p,b=e.l[i+1]??p,dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,q=e.m.geometry.attributes,x=-dz/L*ANCHO,z=dx/L*ANCHO,k=Math.min(1,i/6);
    q.position.setXYZ(i*2,p.x+x,camino.y+.015,p.z+z);q.position.setXYZ(i*2+1,p.x-x,camino.y+.015,p.z-z);for(const j of[i*2,i*2+1])q.color.setXYZW(j,e.c.r,e.c.g,e.c.b,k)}
  return{
    pisa(a){let e=vivas.get(a);if(!e||e.fin)vivas.set(a,e=nueva(a));const{x,z}=a.raiz.position,u=e.l.at(-1);if(e.l.length>=MAX||u&&Math.hypot(x-u.x,z-u.z)<CADA)return;e.l.push({x,z});const n=e.l.length;if(n>1)pinta(e,n-2);pinta(e,n-1);const q=e.m.geometry;q.attributes.position.needsUpdate=q.attributes.color.needsUpdate=true;q.setDrawRange(0,(n-1)*6)},
    // Como tick(): 0 si queda alguno
    tick(now,calma){for(const[a,e]of vivas){if(!e.fin&&(calma||!a.viaje||!a.raiz.parent))e.fin=now;if(!e.fin)continue;const k=calma?0:1-(now-e.fin)/BORRA;e.m.material.opacity=LUZ*Math.min(1,k);if(k<=0){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();vivas.delete(a)}}return vivas.size?0:Infinity}}}
