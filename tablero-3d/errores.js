// Los errores inesperados del servidor, para dárselos a un bot. Solo se guarda lo de FORMA, y cada cosa sale de una lista cerrada o son cifras: nunca el mensaje, que lleva títulos y rutas, ni la consulta de la dirección.
const fs = require('fs'), path = require('path'), os = require('os'), TOPE = 50, DIR = __dirname;
const TIPOS = ['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError'], DE_NODE = new Set([...Object.keys(os.constants.errno), 'EAI_AGAIN', 'ENOTFOUND']);
const FORMA = { ruta: /^(?:\/api\/[a-z/]{1,40}|proceso|otra|)$/, estado: /^(?:0|500)$/, tipo: new RegExp(`^(?:${TIPOS.join('|')})$`), codigo: /^[A-Z][A-Z0-9_]{1,60}$|^$/, sitio: /^[\w-]{1,60}(?:\.[\w-]+)?\.js:\d{1,6}:\d{1,6}$|^$/, version: /^[\w.-]{0,20}$/, node: /^v[\w.-]{1,30}$/, sistema: /^\w{2,12} \w{2,12} \d{0,4}(?:\.\d{1,5})?$/ };
const CLAVES = Object.keys(FORMA), clave = r => CLAVES.map(k => r[k]).join('\n'), vale = r => !!r && CLAVES.every(k => FORMA[k].test(String(r[k]))) && ['veces', 'primera', 'ultima'].every(k => Number.isSafeInteger(r[k]));

// Las direcciones que existen, leídas del propio servidor: una inventada es «otra»
let rutas; const ruta = u => { if (!u || u === 'proceso') return u || ''; rutas ??= new Set([...fs.readFileSync(path.join(DIR, 'server.js'), 'utf8').matchAll(/'(\/api\/[a-z/]+)\??'/g)].map(m => m[1])); const p = String(u).split('?')[0]; return rutas.has(p) ? p : 'otra'; };
const codigo = c => typeof c === 'string' && (DE_NODE.has(c) || /^ERR_[A-Z0-9_]{2,56}$/.test(c)) ? c : '';
// La primera línea de la pila que es de un archivo de esta carpeta: su nombre, línea y columna
function sitio(e) {
  for (const l of String(e?.stack || '').replace(String(e?.message || ''), '').split('\n')) {
    const i = l.indexOf(DIR + path.sep), m = i >= 0 && /^([\w.-]+\.js):(\d{1,6}):(\d{1,6})/.exec(l.slice(i + DIR.length + 1)); if (m && fs.existsSync(path.join(DIR, m[1]))) return m[0];
  }
  return '';
}
const aqui = () => { let version = ''; try { version = fs.readFileSync(path.join(DIR, 'VERSION'), 'utf8').trim(); } catch {} return { version: FORMA.version.test(version) ? version : '', node: process.version, sistema: `${process.platform} ${process.arch} ${/^\d{1,4}\.\d{1,5}/.exec(os.release())?.[0] || ''}` }; };
const hora = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', ' '), veces = n => n === 1 ? '1 vez' : `${n} veces`;
let perdidos = 0; // los que no se han podido guardar en este arranque

module.exports = function errores(guardado) {
  const lista = () => { try { return JSON.parse(fs.readFileSync(path.join(guardado.dir, 'errores.json'), 'utf8')).filter(vale); } catch { return []; } };
  // Nunca estorba: si no se puede guardar, lo que se pidió sigue igual. url: la de la petición, «proceso» si se cae, o nada
  function apunta(e, url) {
    try {
      const r = { ruta: ruta(url), estado: url && url !== 'proceso' ? 500 : 0, tipo: TIPOS.includes(e?.name) ? e.name : 'Error', codigo: codigo(e?.code), sitio: sitio(e), ...aqui() }, l = lista(), t = Date.now(), ya = l.find(x => clave(x) === clave(r)) || { ...r, veces: 0, primera: t };
      ya.veces++; ya.ultima = t; // el último, primero
      const d = guardado.carpeta(); guardado.escribe(path.join(d, 'errores.json'), JSON.stringify([ya, ...l.filter(x => x !== ya)].filter(vale).slice(0, TOPE).map(x => Object.fromEntries([...CLAVES, 'veces', 'primera', 'ultima'].map(k => [k, x[k]]))), null, 1));
    } catch { perdidos++; }
  }
  function informe() {
    const l = lista(), a = aqui(), de = x => `versión ${x.version || 'sin número'}, Node ${x.node}, ${x.sistema}`;
    return ['Informe de errores del Tablero 3D', `Ahora: ${de(a)}`, 'Sin mensajes, títulos, rutas de este equipo ni claves: cada error dice dónde está en el código.', '',
      ...(l.length ? l.flatMap((x, i) => [`${i + 1}. ${x.tipo}${x.codigo && ' ' + x.codigo}${x.sitio && ' en ' + x.sitio}`, `   ${x.ruta === 'proceso' ? 'El servidor se paró' : x.ruta ? `Al pedir ${x.ruta === 'otra' ? 'otra dirección' : x.ruta}, respuesta ${x.estado}` : 'Al guardar una versión, el rastro o una nota privada'}. ${veces(x.veces)}, ${hora(x.primera) === hora(x.ultima) ? hora(x.ultima) : `de ${hora(x.primera)} a ${hora(x.ultima)}`}.`, ...(de(x) === de(a) ? [] : [`   Con ${de(x)}`])]) : ['Ningún error apuntado.']),
      ...(perdidos ? ['', `Y ${veces(perdidos)} no se pudo guardar el error en el disco.`] : [])].join('\n') + '\n';
  }
  return { apunta, lista, informe };
};
