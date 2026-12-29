// Los hilos de la tarea abierta: un arco desde su caja hasta cada una de las que espera. Solo los suyos.
import * as T from 'three';
export function crearHilos(scene,{BW}){
  const g=new T.Group();g.raycast=()=>{};scene.add(g);let visto='';
  const quita=()=>{for(const m of g.children){m.geometry.dispose();m.material.dispose()}g.clear()};
  // de: la caja abierta; a: [{b, color}]. Se rehace solo si algo se ha movido
  return{pinta(de,a){const p=b=>[b.p.x,b.p.y+b.v.h,b.p.z].map(n=>Math.round(n*50)/50),k=de?JSON.stringify([p(de),a.map(x=>[p(x.b),x.color])]):'';if(k===visto)return;visto=k;quita();if(!de)return;
    const s=p(de);for(const{b,color}of a){const e=p(b),x=e[0]-s[0],z=e[2]-s[2],l=Math.hypot(x,z),alto=Math.max(s[1],e[1])+.9+l*.16,borde=Math.min(BW*.32,l*.2),A=new T.Vector3(s[0]+x/l*borde,s[1],s[2]+z/l*borde),B=new T.Vector3(e[0]-x/l*.2,e[1]+.34,e[2]-z/l*.2);
      const c=new T.CubicBezierCurve3(A,new T.Vector3(A.x+x*.15,alto,A.z+z*.15),new T.Vector3(B.x-x*.15,alto,B.z-z*.15),B),mat=new T.MeshBasicMaterial({color}),tubo=new T.Mesh(new T.TubeGeometry(c,40,.055,8),mat),punta=new T.Mesh(new T.ConeGeometry(.2,.42,18),mat);
      punta.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),c.getTangent(1));punta.position.copy(B);const nudo=new T.Mesh(new T.SphereGeometry(.13,16,12),mat);nudo.position.copy(A);g.add(tubo,punta,nudo)}
    for(const m of g.children)m.raycast=()=>{}}};
}
