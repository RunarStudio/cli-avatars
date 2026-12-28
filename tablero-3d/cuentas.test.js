// node --test : la barra de arriba solo enseña «Te tocan»; el resto de recuentos va en el popover.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

test('la barra deja solo Te tocan y el chevron; los demás recuentos viven en el popover', () => {
  const html = lee('index.html');
  ok.match(html, /id="tocan-grupo"/);
  ok.match(html, /id="cuentas-mas"/);
  ok.match(html, /id="cuentas-pop"/);
  ok.match(html, /id="counts"/);
  ok.match(html, /#cuentas-pop\{position:fixed;z-index:20/);
  ok.doesNotMatch(html, /<div id="cuentas"><button id="tocan"/);
  ok.match(html, /\$\('#counts'\)\.innerHTML=/);
  ok.match(html, /data-f="perm"/);
  ok.match(html, /TOP\.filter\(id=>id!=='mine'\)/);
});
test('el popover abre con hover, chevron y toque, y cada fila sigue filtrando', () => {
  const html = lee('index.html');
  ok.match(html, /pointerenter/);
  ok.match(html, /cuentas-mas/);
  ok.match(html, /pointer:coarse/);
  ok.match(html, /filtros\.pulsa\(b\.dataset\.f\)/);
  ok.match(html, /abre-bandeja/);
  ok.match(html, /cuentasPop\.abre\(\)/);
  const ban = lee('bandeja.js');
  ok.match(ban, /#counts'\)\.insertAdjacentHTML\('beforebegin'/);
  ok.doesNotMatch(ban, /#tocan'\)\.insertAdjacentHTML\('afterend'/);
});
