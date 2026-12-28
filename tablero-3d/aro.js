// El aro que se abre en el suelo alrededor de una caja cuando llega andando quien va a trabajar en ella. Uno por llegada.
import * as T from 'three';
const DURA=550,CRECE=.62;
export function crearAros(scene,{BW,BD,IA}){const vivos=[];let geo;
  const marco=(w,d,r)=>{const s=new T.Shape(),x=-w/2,y=-d/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
  return{
    abre(a,now){geo??=(()=>{const s=marco(BW+.2,BD+.2,.24);s.holes.push(marco(BW+.02,BD+.02,.16));return new T.ShapeGeometry(s,6).rotateX(-Math.PI/2)})();
      const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:IA[a.bot.ia],transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));m.raycast=()=>{};m.renderOrder=1;scene.add(m);vivos.push({m,t:now,g:a.casa.g})},
    tick(now,calma){for(let i=vivos.length;i--;){const{m,t,g}=vivos[i],s=calma?1:Math.max(0,now-t)/DURA,k=1-(1-Math.min(1,s))**2;if(g.parent?.parent){g.getWorldPosition(m.position);m.position.y=.03}m.scale.set(1+CRECE/BW*k*2,1,1+CRECE/BD*k*2);m.material.opacity=.9*(1-Math.min(1,s))**1.3;if(s>=1){scene.remove(m);m.material.dispose();vivos.splice(i,1)}}return vivos.length?0:Infinity}}}
