// node --test : cada módulo de la página se puede leer. Si uno no parsea, «Ajustes» u otra parte no abre.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { archivos } = require('./pagina.js');

function parsea(nombre, fuente) {
  const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: fuente, encoding: 'utf8' });
  ok.equal(r.status, 0, nombre + '\n' + (r.stderr || r.stdout || ''));
}

test('cada módulo que carga la página se lee', () => {
  const l = archivos(__dirname).filter(([n]) => n.endsWith('.js')).map(([n]) => n);
  if (fs.existsSync(path.join(__dirname, 'sw.js'))) l.push('sw.js');
  const mods = [...new Set(l)].sort();
  ok.ok(mods.length > 100);
  ok.ok(mods.includes('ajustes.js'));
  for (const n of mods) parsea(n, fs.readFileSync(path.join(__dirname, n)));
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  let i = 0;
  for (const m of html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)) parsea('index.html#' + (++i), m[1]);
  ok.ok(i >= 1);
});

// Un `await` suelto deja pasar avisos (tamaño, puntero, teclado) cuando lo de más abajo aún no existe. En un guion clásico V8 no lo admite; dentro de una función async, sí.
test('la página no espera a nada mientras se monta', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const montaje = html.slice(html.indexOf('\nconst $=s=>'), html.indexOf('\nawait document.fonts.ready'));
  ok.match(montaje, /new ResizeObserver\(resize\)[\s\S]*const lista=crearLista\(/);
  ok.doesNotThrow(() => new (require('vm').Script)(montaje));
});
