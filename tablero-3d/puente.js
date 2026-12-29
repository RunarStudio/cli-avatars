// La luz de un puente: un Grok que dirige a Claude arde en naranja por un lado y en morado por el otro. avatares.js usa DUO, FILO y aura().
import * as T from 'three';

// Naranja de Claude y morado de Grok, sin mezclarse nunca: juntos darían un rosa sucio
export const DUO = { duoA: { value: new T.Color('#ff7a0c') }, duoB: { value: new T.Color('#8f2bff') } };
// En el cuerpo, sea cual sea: el canto de cada lado toma su color. Va en el material, después de "tono"
export const FILO = `if(puente>0.){vec3 np=normalize(normal);float canto=pow(1.-saturate(dot(np,normalize(vViewPosition))),1.5);
  outgoingLight=mix(outgoingLight,(np.x<0.?duoA:duoB)*1.35*tono,puente*canto*smoothstep(.08,.35,abs(np.x)));}`;

const plano = new T.PlaneGeometry(3.4, 3.4);
// Detrás, dos llamas que miran siempre a la cámara. nivel: 0 a 1; t: segundos, quieto sin animaciones
export function aura() {
  const m = new T.Mesh(plano, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...DUO, t: { value: 0 }, nivel: { value: 0 }, tono: { value: 1 } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;float k=length(modelMatrix[0].xyz);vec4 v=modelViewMatrix*vec4(0.,.7,0.,1.);v.xy+=p*k;v.xyz*=1.-.25*k/v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec2 p;uniform vec3 duoA,duoB;uniform float t,nivel,tono;
      float azar(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
      float nube(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+1.),f.x),f.y);}
      void main(){
        float corte=p.x+.07*sin(p.y*4.2-t*2.1)*smoothstep(.2,1.,p.y),lado=step(0.,corte),late=sin(t*2.6+lado*3.14159),alto=smoothstep(-.7,1.1,p.y);
        vec2 q=vec2(p.x*4.2+lado*17.,p.y*2.3-t*1.9);float n=nube(q)*.62+nube(q*2.3+7.)*.38;
        float d=length(p/vec2(.66,p.y>0.?.82:.7)),llama=d-(.06+.66*n*n+.06*late)*alto;
        float a=smoothstep(1.02,.84,llama),halo=.42*exp(-max(d-.8,0.)*4.)*smoothstep(1.7,1.,length(p)),hilo=smoothstep(.045,.0,abs(corte))*a;
        vec3 c=mix(duoA,duoB,lado);c=mix(c,vec3(1.,.93,.82),max(.2*smoothstep(.8,.4,llama),.85*hilo));
        gl_FragColor=vec4(c*tono,max(a*.94,halo)*nivel);
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = 1; m.raycast = () => {}; return m;
}
