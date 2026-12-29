// node --test : la marca de la página cambia con sus archivos, no se lee de más y todo lo que carga la página se sirve.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { archivos, crearPagina } = require('./pagina.js');

function monta(t, viejo = () => false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pagina-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const pon = (f, s) => { fs.writeFileSync(path.join(dir, f), s); fs.utimesSync(path.join(dir, f), hora / 1e3, ++hora / 1e3); };
  let hora = 1e12, reloj = 0, lecturas = 0, miradas = 0;
  pon('index.html', '<html lang="es"><link rel="stylesheet" href="a.css"><script type="module">import {x} from \'./a.js\'</script>'); pon('a.css', 'b{background:url(c.webp)}'); pon('c.webp', 'x'); pon('a.js', "const y=()=>import('./b.js')"); pon('b.js', '1'); pon('server.js', '1');
  const p = crearPagina({ dir, viejo, ahora: () => reloj, disco: { ...fs, readFileSync: (...a) => (lecturas++, fs.readFileSync(...a)), readdirSync: (...a) => (miradas++, fs.readdirSync(...a)) } });
  return { dir, pon, p, pasa: ms => reloj += ms, cuenta: () => [lecturas, miradas] };
}
test('sigue lo que carga la página, y nada más', t => { const { dir } = monta(t); ok.deepEqual(archivos(dir).map(([f]) => f), ['a.css', 'a.js', 'b.js', 'c.webp', 'index.html']); });
test('cambia con un archivo de la página, no con los demás', t => {
  const { pon, p, pasa } = monta(t), a = p.estado().pagina; ok.match(a, /^[0-9a-f]{12}$/);
  pon('server.js', '2'); pasa(31e3); ok.equal(p.estado().pagina, a);
  pon('b.js', '2'); pasa(31e3); const b = p.estado().pagina; ok.notEqual(b, a);
  pon('b.js', '1'); pasa(31e3); ok.equal(p.estado().pagina, a, 'mismo contenido, misma marca');
});
test('sin cambios no lee, y no mira el disco en cada estado', t => {
  const { p, pasa, cuenta } = monta(t); p.estado(); const [l, m] = cuenta(); for (let i = 0; i < 7; i++) { pasa(4e3); p.estado(); } ok.deepEqual(cuenta(), [l, m]);
  pasa(4e3); p.estado(); ok.deepEqual(cuenta(), [l, m + 1]);
});
test('la pestaña lleva la marca de lo que se le sirve, aunque acabe de cambiar', t => {
  const { pon, p } = monta(t), a = p.estado().pagina; pon('a.js', '3'); const h = p.html(); ok.ok(!h.includes(a)); ok.ok(h.includes(`<html data-pagina="${p.estado().pagina}" lang="es">`));
});
test('dice si el servidor sigue con código anterior', t => { let v = false; const { pon, p, pasa } = monta(t, () => v); ok.equal(p.estado().reinicia, false); v = true; pon('server.js', '2'); pasa(31e3); ok.equal(p.estado().reinicia, true); });
test('todo lo que carga la página de verdad está en server.js', () => {
  const s = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8'), listas = [...s.matchAll(/if \(\/(\^\\\/\(.+?\$)\/\.test\(q\.url\)/g)].map(m => new RegExp(m[1])), l = archivos(__dirname).map(([f]) => f).filter(f => f !== 'index.html');
  ok.ok(l.length > 100); ok.deepEqual(l.filter(f => !s.includes(`'/${f}'`) && !listas.some(r => r.test('/' + f))), []);
});
