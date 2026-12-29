// Lo que sale de este PC hacia el móvil: comprimido, y nada si el móvil ya lo tiene.
const zlib = require('zlib'), crypto = require('crypto');
// Las tareas no se guardan en el móvil (no-store); el código de la página sí, y pregunta cada vez si sigue igual
module.exports = function ligero(q, c, h, b) {
  if (c !== 200) return [c, b];
  h.ETag = `"${crypto.createHash('sha1').update(b).digest('base64url')}"`; h.Vary = 'Accept-Encoding';
  if (!q.url.startsWith('/api/')) h['Cache-Control'] = 'no-cache';
  if (q.headers['if-none-match'] === h.ETag) return [304, undefined];
  if (/\bgzip\b/.test(q.headers['accept-encoding']) && !/^image/.test(h['Content-Type'])) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; }
  return [c, b];
};
