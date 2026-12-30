// Qué columnas salen en la «Lista», en este navegador. Se elige en «Vista». En el 3D salen todas. La prueba columnas-lista.test.js.
import {conBarra} from './movil.js';
// Siempre queda una de las cinco; «Permanentes» sola no cuenta
const queda=(fuera,todas)=>todas.some(z=>z!=='permanentes'&&!fuera.includes(z));
export const sanea=(l,todas)=>{l=Array.isArray(l)?todas.filter(z=>l.includes(z)):[];return queda(l,todas)?l:[]};
export const cambia=(fuera,todas,z,ve)=>{const l=todas.filter(x=>x===z?!ve:fuera.includes(x));return queda(l,todas)?l:fuera};

export function crearColumnasLista({store,vista,zonas,esc,repinta}){
  const todas=Object.keys(zonas);let fuera=sanea(store.get('columnas-fuera'),todas);
  vista.suma('mi-columnas',{html:()=>`<h3>Columnas de la «Lista»</h3>${todas.filter(z=>z!=='permanentes'||!conBarra()).map(z=>{const ve=!fuera.includes(z);return`<label class="inter"><input type="checkbox" role="switch" data-k="${z}"${ve?' checked':''}${ve&&cambia(fuera,todas,z,false)===fuera?' disabled':''}>${esc(zonas[z].t)}</label>`}).join('')}<p>Solo en este navegador. En el 3D siguen todas, y los recuentos de arriba no cambian.</p>`,
    clic(){},escribe(e){fuera=cambia(fuera,todas,e.dataset.k,e.checked);store.set('columnas-fuera',fuera);repinta();vista.pinta()}});
  return{fuera:z=>fuera.includes(z),get lista(){return fuera},elegir:()=>vista.abre(true,'mi-columnas')};
}
