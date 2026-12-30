// Una escritura con la misma clave no se aplica dos veces, tampoco si el servidor se reinicia.
const fs = require('fs'), path = require('path');
const TOPE = 400, VIDA = 7 * 864e5;

function crear({ dir, ahora = Date.now }) {
  const file = path.join(dir, 'idem.json');
  let mapa = {};
  try { mapa = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { mapa = {}; }
  const limpia = () => {
    const t = ahora(), ids = Object.keys(mapa);
    for (const k of ids) if (!mapa[k] || t - mapa[k].t > VIDA) delete mapa[k];
    const queda = Object.keys(mapa).sort((a, b) => mapa[a].t - mapa[b].t);
    while (queda.length > TOPE) delete mapa[queda.shift()];
  };
  const guardaDisco = () => { limpia(); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(mapa)); };
  return {
    clave(j, q) {
      const k = String(j?.idem || q?.headers?.['idempotency-key'] || '').trim();
      return /^[\w.-]{8,80}$/.test(k) ? k : '';
    },
    lee(k) { limpia(); return k && mapa[k] ? mapa[k].r : undefined; },
    pon(k, r) { if (!k) return; mapa[k] = { t: ahora(), r }; guardaDisco(); },
  };
}
module.exports = { crear };
