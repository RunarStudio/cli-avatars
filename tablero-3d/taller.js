// El taller: esculpe y pinta los cuerpos en un worker, para que la página no se pare. Lo abre avatares.js.
import { PIELES, figura } from './avatares.js';
import { conMemoria } from './escultor.js';
import * as A from './cuerpos1.js';
import * as B from './cuerpos2.js';
import * as C from './neon1.js';
import * as D from './neon2.js';
import * as E from './clasicos1.js';
import * as F from './clasicos2.js';

const CUERPOS = { ...A, ...B, ...C, ...D, ...E, ...F }, formas = {};
// Una geometría como datos sueltos, para mandarla sin copiarla
const plana = g => g && { index: g.index.array, attrs: Object.entries(g.attributes).map(([n, a]) => [n, a.array, a.itemSize]) };

onmessage = ({ data: { clave, cuerpo, piel } }) => {
  const hecho = CUERPOS[cuerpo] ? conMemoria(formas[cuerpo] ??= [], () => CUERPOS[cuerpo](PIELES[piel].piel)) : { figura: figura(piel) };
  const partes = [hecho.figura ?? hecho.t.geometria(true)].concat(hecho.objeto).map(plana);
  postMessage({ clave, partes }, partes.flatMap(p => p ? [p.index.buffer, ...p.attrs.map(a => a[1].buffer)] : []));
};
