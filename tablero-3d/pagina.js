// La marca de los archivos de la página: si cambia, las pestañas abiertas son de antes. Y si el código del servidor ha cambiado desde que arrancó.
// Cada estado que se pide la lleva, así que solo mira las fechas cada 30 s, y solo lee si alguna es otra.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const CITAS = [/\bfrom\s*['"]\.\/([\w.-]+)['"]/g, /\bimport\s*\(?\s*['"]\.\/([\w.-]+)['"]/g, /<link rel="stylesheet" href="([\w.-]+)"/g, /\burl\(([\w-]+\.\w+)\)/g];

// Los de la página, empezando por index.html y siguiendo lo que cada uno carga: [nombre, contenido]
function archivos(dir, disco = fs) {
  const l = new Map([['index.html', null]]);
  for (const f of l.keys()) {
    let b; try { b = disco.readFileSync(path.join(dir, f)); } catch { l.delete(f); continue; }
    l.set(f, b); if (/\.(html|js|css)$/.test(f)) for (const re of CITAS) for (const [, c] of b.toString('utf8').matchAll(re)) if (!l.has(c)) l.set(c, null);
  }
  return [...l].sort(([a], [b]) => a < b ? -1 : 1);
}

function crearPagina({ dir, viejo, cada = 30e3, ahora = Date.now, disco = fs }) {
  let toca = -Infinity, fechas, marca = '', reinicia = false;
  const mira = () => disco.readdirSync(dir).filter(f => /(?<!\.test)\.(html|js|css|webp)$/.test(f)).map(f => { try { const s = disco.statSync(path.join(dir, f)); return [f, s.mtimeMs, s.size].join(); } catch { return f; } }).join('\n');
  function pon(ya) {
    if (!ya && ahora() < toca) return; toca = ahora() + cada;
    try {
      const f = mira(); if (f === fechas) return; fechas = f;
      const h = createHash('sha1'); for (const [n, b] of archivos(dir, disco)) h.update(n + '\0' + b.length + '\0').update(b); marca = h.digest('hex').slice(0, 12); reinicia = viejo();
    } catch (e) { console.error(e); }
  }
  return {
    estado() { pon(); return { pagina: marca, reinicia }; },
    // index.html con su marca puesta, para que la pestaña sepa cuál es la suya
    html() { pon(true); return disco.readFileSync(path.join(dir, 'index.html'), 'utf8').replace('<html ', `<html data-pagina="${marca}" `); },
  };
}
module.exports = { archivos, crearPagina };
