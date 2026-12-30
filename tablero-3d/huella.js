// Huella barata de lo que puede cambiar el tablero: fechas y tamaños, sin leer ni interpretar las notas.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

function anda(dir, h, hondo) {
  let nombres; try { nombres = fs.readdirSync(dir); } catch { return; }
  for (const n of nombres.sort()) {
    if (n === '.' || n === '..') continue;
    const f = path.join(dir, n); let st; try { st = fs.statSync(f); } catch { continue; }
    if (st.isDirectory()) { if (hondo) anda(f, h, hondo - 1); continue; }
    h.update(n); h.update(String(st.mtimeMs)); h.update(String(st.size));
  }
}

function huella({ TASKS, REGISTER = '', extra = [] } = {}) {
  const h = crypto.createHash('sha1');
  anda(TASKS, h, 2);
  if (REGISTER) try { const st = fs.statSync(REGISTER); h.update(String(st.mtimeMs)); h.update(String(st.size)); } catch {}
  for (const d of extra) if (d) anda(d, h, 2);
  return h.digest('hex');
}

function vigila(dir, avisa) {
  try { return fs.watch(dir, { recursive: true }, () => avisa()); } catch { try { return fs.watch(dir, () => avisa()); } catch { return null; } }
}

module.exports = { huella, vigila };
