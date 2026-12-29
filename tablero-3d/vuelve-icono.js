// La moneda con ↻ de una tarea permanente: de pie en el borde de atrás de su placa, entre la chincheta y el «?», mirando a la cámara.
import * as T from 'three';
import {SKIN} from './skins.js';
const R=.33,CARA=new T.CircleGeometry(R,36).translate(0,0,.041),CANTO=new T.CylinderGeometry(R,R,.08,36).rotateX(Math.PI/2),hechas={};
function dibuja(filo){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=filo;g.fillRect(0,0,128,128);g.fillStyle='#fbf6e6';g.beginPath();g.arc(64,64,54,0,7);g.fill();
  g.strokeStyle=g.fillStyle='#1b2126';g.lineWidth=12;g.lineCap='round';g.beginPath();g.arc(64,66,27,-.15,4.75);g.stroke();g.beginPath();g.moveTo(60,20);g.lineTo(60,58);g.lineTo(88,39);g.fill();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
export function moneda(){const m=hechas[SKIN.id]??=(()=>{const filo=SKIN.losaFilo||'#585449',map=dibuja(filo);return[new T.MeshStandardMaterial({map,emissive:'#fff',emissiveMap:map,emissiveIntensity:.4,roughness:.6}),new T.MeshStandardMaterial({color:filo,roughness:.6})]})();
  const g=new T.Group(),a=new T.Mesh(CARA,m[0]),b=new T.Mesh(CANTO,m[1]);b.castShadow=true;for(const o of[a,b])o.raycast=()=>{};g.add(a,b);g.rotation.x=-.8;return g}
