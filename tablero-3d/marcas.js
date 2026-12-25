// Las etiquetas de una nota, lado servidor: «a | b», sin repetir ninguna. «Bug» y «bug» son la misma; la ñ cuenta.
const LARGO = 40, TOPE = 12;
const llano = s => s.normalize('NFD').replace(/[\u0300-\u0302\u0308]/g, '').toLowerCase();
const una = s => [...s.replace(/\s+/g, ' ').replace(/^[\s#]+/, '')].slice(0, LARGO).join('').trim();
const limpias = v => [...new Map(v.split('|').map(una).filter(Boolean).reverse().map(e => [llano(e), e])).values()].reverse();
// Escritas a mano como lista de una línea: [a, "b, c"]
const enLinea = v => [...v.slice(1, -1).matchAll(/\s*("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,]+)\s*(?:,|$)/g)].map(m => m[1]);
// Lo escrito a mano, sin el comentario de YAML: { v, nota, abierta }. abierta: la lista sigue en la línea de abajo. «#web» suelta es una etiqueta
function parte(s) {
  let q = '', antes = '', i = 0;
  for (; i < s.length; i++) {
    const c = s[i], sola = !antes || '[,|'.includes(antes);
    if (q) { if (q === '"' && c === '\\' || q === "'" && c === q && s[i + 1] === q) i++; else if (c === q) q = ''; continue; }
    if (c === '#' && /^\s?$/.test(s[i - 1] ?? '') && (!sola || /^\s?$/.test(s[i + 1] ?? ''))) break;
    if (sola && /["']/.test(c)) q = c; if (c.trim()) antes = c;
  }
  const v = s.slice(0, i).trim(); return { v, nota: s.slice(i).trim(), abierta: v[0] === '[' && (!!q || antes !== ']') };
}
module.exports = { TOPE, limpias, enLinea, parte };
