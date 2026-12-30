// Lo que sale de este PC hacia el móvil: comprimido una vez por contenido, y nada si el móvil ya lo tiene.
const zlib = require('zlib'), crypto = require('crypto');
const hechos = new Map();
function gzip(b) {
  const raw = Buffer.isBuffer(b) ? b : Buffer.from(String(b));
  const k = crypto.createHash('sha1').update(raw).digest('base64url');
  let g = hechos.get(k);
  if (!g) { g = zlib.gzipSync(raw); hechos.set(k, g); if (hechos.size > 120) hechos.delete(hechos.keys().next().value); }
  return g;
}
// Las tareas no se guardan en el móvil (no-store). El código con hash se queda un año. El resto del código pregunta si sigue igual.
module.exports = function ligero(q, c, h, b) {
  if (c !== 200) return [c, b];
  const raw = Buffer.isBuffer(b) ? b : Buffer.from(b == null ? '' : String(b));
  h.ETag = `"${crypto.createHash('sha1').update(raw).digest('base64url')}"`; h.Vary = 'Accept-Encoding';
  if (/^\/b\/[0-9a-f]{12}\//.test(q.url)) h['Cache-Control'] = 'public, max-age=31536000, immutable';
  else if (!q.url.startsWith('/api/')) h['Cache-Control'] = 'no-cache';
  if (q.headers['if-none-match'] === h.ETag) return [304, undefined];
  if (/\bgzip\b/.test(q.headers['accept-encoding'] || '') && !/^image/.test(h['Content-Type'])) { b = gzip(raw); h['Content-Encoding'] = 'gzip'; }
  return [c, b];
};
module.exports.gzip = gzip;
module.exports.hechos = hechos;
