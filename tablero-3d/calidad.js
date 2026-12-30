// La calidad del dibujo: si el tablero va a tirones, baja un paso cada vez, y no vuelve a subir hasta recargar o cambiar de skin. Qué hay puesto lo dice «Rendimiento», en «Ajustes».
// Primero las sombras: es lo que más pesa en casi todas las skins, y los títulos siguen igual de nítidos
export const PASOS=['Completa','Sin sombras','Sin sombras y menos nítida','Sin sombras ni hierba alta, y menos nítida'];
const LENTO=42,VENTANA=1200,POCOS=8,ESPERA=4e3; // ms: menos de 24 por segundo. A 30, el tope de un iPhone en bajo consumo, no son tirones
const mediana=l=>[...l].sort((a,b)=>a-b)[l.length>>1];
// Solo cuentan fotogramas seguidos. Va a tirones si dos ventanas seguidas son lentas: un parón suelto no basta
export function crearMedidor(){let l=[],s=0,malas=0;
  return{olvida(){l=[];s=malas=0},corta(){l=[];s=0},
    suma(ms){l.push(ms);s+=ms;if(s<VENTANA||l.length<POCOS)return false;malas=mediana(l)>LENTO?malas+1:0;l=[];s=0;if(malas<2)return false;malas=0;return true}}}
// Lo menos nítido que deja leer los títulos
export const nitidez=(dpr,menos)=>{const n=Math.min(dpr,2);return!menos?n:n===2?1.4:n*.8};

export function crearCalidad({R,sol,store,skin,dpr=()=>devicePixelRatio,ahorra=()=>false,ahora=()=>performance.now()}){
  // bajo: cuánto ha bajado sola. nivel: lo que se ve; con el ahorro de batería, lo más bajo
  const m=crearMedidor();let bajo=0,desde=ahora()+ESPERA,sucio=true,hierba=null,de=null;
  const fija=()=>store.get('calidad','')==='completa',tope=()=>skin().siega?3:2;
  const ve=()=>ahorra()?tope():bajo;
  function baja(a){bajo=a;sucio=true;m.olvida();desde=ahora()+ESPERA}
  return{get nivel(){return ve()},get fija(){return fija()},
    pon(v){store.set('calidad',v?'completa':'');baja(0)},
    // El ahorro se ha puesto o quitado
    repasa(){sucio=true;m.olvida()},
    // Otra skin: empieza completa
    nueva(){baja(0)},
    // Un fotograma. seguido: lo pidió el anterior, ms después
    mira(seguido,ms){if(!seguido)return m.corta();if(ahorra()||fija()||bajo>=tope()||ahora()<desde)return;if(m.suma(ms))baja(bajo+1)},
    // Justo antes de dibujar: cambiar la nitidez borra el lienzo
    aplica(){if(!sucio)return;sucio=false;const nivel=ve(),n=nitidez(dpr(),nivel>1),s=skin();if(R.getPixelRatio()!==n)R.setPixelRatio(n);sol.castShadow=nivel<1;
      if(de&&(nivel<3||de!==s)){de.hierba=hierba;de.siega();de=null}if(nivel>2&&!de){de=s;hierba=s.hierba;s.hierba=0;s.siega()}}};
}
