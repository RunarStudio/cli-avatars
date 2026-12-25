// Las etiquetas de una nota, lado servidor: «a | b», sin repetir ninguna. «Bug» y «bug» son la misma; la ñ cuenta.
const LARGO = 40, TOPE = 12;
const llano = s => s.normalize('NFD').replace(/[\u0300-\u0302\u0308]/g, '').toLowerCase();
const una = s => [...s.replace(/\s+/g, ' ').replace(/^[\s#]+/, '')].slice(0, LARGO).join('').trim();
const limpias = v => [...new Map(v.split('|').map(una).filter(Boolean).reverse().map(e => [llano(e), e])).values()].reverse();
// Escritas a mano como lista de una línea: [a, "b, c"]
const enLinea = v => [...v.slice(1, -1).matchAll(/\s*("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,]+)\s*(?:,|$)/g)].map(m => m[1]);
module.exports = { TOPE, limpias, enLinea };
