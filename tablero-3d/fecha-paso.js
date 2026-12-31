// Si un texto dice una fecha clara: 31/12, 2027-01-15, «5 de enero», «mañana», «el lunes». Ante la duda, no: ni versiones, ni fracciones, ni una hora sola. Sin DOM: la prueba es fecha-paso.test.js.
const MESES='enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre',SUELTO='(?<![\\p{L}\\d./_-])',FIN='(?![\\p{L}\\d/_%]|[.,-]\\d)';
const existe=(d,m)=>m>0&&m<13&&d>0&&d<=new Date(2024,m,0).getDate();
const FORMAS=[
  [new RegExp(SUELTO+'(20\\d\\d)-(\\d\\d)-(\\d\\d)'+FIN,'gu'),m=>existe(+m[3],+m[2])],
  // 3/4 puede ser una fracción y 24/7 una costumbre: hace falta el año, un cero delante, «el» o que no haya otra lectura
  [new RegExp(SUELTO+'(\\d{1,2})/(\\d{1,2})(/(?:20)?\\d\\d)?'+FIN,'gu'),(m,s)=>existe(+m[1],+m[2])&&!!(m[3]||m[1][0]==='0'||m[2][0]==='0'||+m[1]>12&&m[0]!=='24/7'||/(?:^|[^\p{L}])(?:el|al|del|día|hasta|desde)\s+$/iu.test(s.slice(0,m.index)))],
  [new RegExp(SUELTO+'(\\d{1,2}|primero)\\s+de\\s+(?:'+MESES+')'+FIN,'giu'),m=>/^p/i.test(m[1])||m[1]>0&&m[1]<32],
  [/(?<!\p{L})(?:pasado\s+)?mañana(?!\p{L})/giu,(m,s)=>!/(?:^|[^\p{L}])(?:la|las|esta|cada|una|media|otra|toda)\s+$/iu.test(s.slice(0,m.index))],
  [/(?<!\p{L})(?:el|al|del|este|próximo)\s+(?:próximo\s+)?(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)(?!\p{L})/giu,()=>true]];
export function fechaEn(texto){const s=String(texto||'');for(const[re,vale]of FORMAS)for(const m of s.matchAll(re))if(vale(m,s))return m[0].replace(/\s+/g,' ');return''}
