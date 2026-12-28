// node --test : las permanentes se dibujan como losa pegada al suelo, con pieza y material de cada skin.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

test('build usa una losa baja si la tarea es permanente, y la caja de siempre si no', () => {
  const html = lee('index.html');
  ok.match(html, /if\(t\.permanente==='1'\)return buildLosa\(t\)/);
  ok.match(html, /function buildLosa\(t\)/);
  ok.match(html, /SKIN\.losaH/);
  ok.match(html, /SKIN\.matLosa/);
  ok.match(html, /G\.losa/);
  ok.match(html, /gTopLosa/);
  ok.match(html, /t\.permanente,t\.perm\?\.badge/);
  ok.match(html, /t\.permanente==='1'/);
  ok.match(html, /who,cima,pisos:\[\],canto:H\+\.02,losa:1/);
  ok.match(html, /cima\.add\(lid,top\)/);
});
test('cada skin trae geometría, alto, filo y material de losa', () => {
  for (const f of ['skins.js', 'mazmorra.js', 'cyberpunk.js', 'playa.js']) {
    const s = lee(f);
    ok.match(s, /losa:/, f + ' losa');
    ok.match(s, /losaH:/, f + ' losaH');
    ok.match(s, /losaFilo:/, f + ' losaFilo');
    ok.match(s, /matLosa:/, f + ' matLosa');
  }
  ok.match(lee('skins.js'), /id: 'synthwave'[\s\S]*losa: slab/);
  ok.match(lee('skins.js'), /id: 'pradera'[\s\S]*losa: slab/);
  ok.match(lee('mazmorra.js'), /emissive: '#6a4a12'/);
  ok.match(lee('cyberpunk.js'), /losaFilo: '#e3ea2a'/);
  ok.match(lee('playa.js'), /clave: 'losa'/);
  ok.match(lee('cyberpunk.js'), /emissive: '#1a3a28'/);
});
test('la zona 3D sigue siendo la de siempre: una permanente no cambia de sitio por serlo', () => {
  const html = lee('index.html');
  ok.match(html, /const zoneOf=t=>t\.status==='done'\?'done':t\.status==='parked'\?'parked':t\.status==='waiting'\?'wait'/);
  ok.doesNotMatch(html, /zoneOf=t=>t\.permanente/);
});
