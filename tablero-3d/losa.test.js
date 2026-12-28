// node --test : las permanentes se dibujan como placa baja de suelo, con pieza y material de cada skin.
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
  ok.match(html, /faceLosa\(t\)/);
  ok.match(html, /const faceLosa=t=>/);
  ok.match(html, /placa\(/);
  ok.match(html, /octa\(/);
  ok.match(html, /t\.permanente,t\.perm\?\.badge/);
  ok.match(html, /t\.permanente==='1'/);
  ok.match(html, /who,cima,pisos:\[\],canto:H\+\.02,losa:1/);
  ok.match(html, /cima\.add\(lid,top\)/);
  ok.doesNotMatch(html, /buildLosa[\s\S]{0,400}face\(t\)/);
});
test('cada skin trae geometría de placa, alto bajo, filo, collar y cara de suelo', () => {
  for (const f of ['skins.js', 'mazmorra.js', 'cyberpunk.js', 'playa.js']) {
    const s = lee(f);
    ok.match(s, /losa: placa/, f + ' losa');
    ok.match(s, /collar: placa/, f + ' collar');
    ok.match(s, /losaH: \.0/, f + ' losaH');
    ok.match(s, /losaFilo:/, f + ' losaFilo');
    ok.match(s, /matLosa:/, f + ' matLosa');
    ok.match(s, /matCollar:/, f + ' matCollar');
    ok.match(s, /caraLosa\(/, f + ' caraLosa');
  }
  ok.match(lee('skins.js'), /id: 'synthwave'[\s\S]*#231a3a[\s\S]*#f6ebff/);
  ok.match(lee('skins.js'), /id: 'pradera'[\s\S]*#676155[\s\S]*#f7f3e8/);
  ok.match(lee('mazmorra.js'), /#2f2c36/);
  ok.match(lee('mazmorra.js'), /#f3e3b8/);
  ok.match(lee('cyberpunk.js'), /#1c2331/);
  ok.match(lee('cyberpunk.js'), /#eaf6ff/);
  ok.match(lee('playa.js'), /#c7ab7c/);
  ok.match(lee('playa.js'), /#26190d/);
  ok.match(lee('playa.js'), /clave: 'losa'/);
});
test('la zona 3D sigue siendo la de siempre: una permanente no cambia de sitio por serlo', () => {
  const html = lee('index.html');
  ok.match(html, /const zoneOf=t=>t\.status==='done'\?'done':t\.status==='parked'\?'parked':t\.status==='waiting'\?'wait'/);
  ok.doesNotMatch(html, /zoneOf=t=>t\.permanente/);
});
