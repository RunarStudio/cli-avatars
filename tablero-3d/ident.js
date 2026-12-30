// El «id» de una tarea: corto, al azar y para siempre, también si cambia de nombre. Nace con ella; una de antes lo recibe la próxima vez que se escriba en su nota, nunca por leerla.
const { randomInt } = require('crypto'), L = 'abcdefghijklmnopqrstuvwxyz0123456789';
// Empieza por letra: así ningún programa que lea la cabecera lo toma por un número
const nuevo = () => Array.from({ length: 8 }, (_, i) => L[randomInt(i ? 36 : 26)]).join('');
// «id:xxxx» en lugar del título
const pide = q => /^\s*id:\s*(\S+)\s*$/i.exec(q || '')?.[1].toLowerCase(), es = (o, id) => !!o?.id && o.id.toLowerCase() === id;
// La nota que se va a escribir, con el suyo. Si ya tiene, el que sea, o no se deja poner, tal cual
const crear = ({ parse, patch }) => txt => { const o = parse(txt)?.o; if (o?.type !== 'task' || o.id) return txt; try { return patch(txt, { id: nuevo() }); } catch { return txt; } };
module.exports = { nuevo, pide, es, crear };
