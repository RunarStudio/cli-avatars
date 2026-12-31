// node --test : el servidor junta el JS y el CSS, el hash cambia con el código y si falla se sirve la página suelta.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { arma, crear, modulo } = require('./paquetes.js');

test('reescribe imports y exports de un módulo', () => {
  const s = modulo("import {a as b} from './x.js';\nexport function f(){return b}\nexport const n=1;\n", '__req');
  ok.match(s, /__req\("x\.js"\)/); ok.match(s, /const b=__m1\["a"\]/); ok.match(s, /function f/); ok.match(s, /__exp\.f=f/); ok.match(s, /__exp\.n=n/);
  ok.doesNotMatch(s, /^export /m);
});

test('un export const con varios nombres los exporta todos', () => {
  const s = modulo('export const HUECO = 1.18, PASO = HUECO + 2, FOSA = { w: 3, d: 4 };\n', '__req');
  ok.match(s, /__exp\.HUECO=HUECO/); ok.match(s, /__exp\.PASO=PASO/); ok.match(s, /__exp\.FOSA=FOSA/);
});

test('un const en varias líneas no se parte', () => {
  const s = modulo("export const caja = {\n  id: 1\n};\n", () => '');
  ok.match(s, /const caja = \{\n  id: 1\n\};/);
  ok.ok(s.trim().endsWith('__exp.caja=caja;'));
});

test('la página de verdad se junta y el hash cambia si cambia un módulo', t => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const a = arma(__dirname, html);
  ok.ok(a.modulos.length > 100); ok.ok(a.hojas.length > 20);
  ok.doesNotMatch(a.js, /from '\.\//); ok.match(a.js, /from 'three'|__three/);
  ok.match(a.css, /url\(\//);
  const p = crear({ dir: __dirname });
  const h1 = p.html(html); ok.match(h1, /\/b\/[0-9a-f]{12}\/tablero\.js/); ok.doesNotMatch(h1, /href="skins\.css"/);
  ok.match(h1, /import '\.\/primera\.js'/); ok.doesNotMatch(h1, /from 'three'/);
  const hash = p.estado().hash; ok.equal(p.archivo('/b/' + hash + '/tablero.js').t, 'text/javascript');
  ok.match(p.archivo('/b/' + hash + '/tablero.js').b.toString(), /from '\/primera\.js'/);
  ok.equal(p.archivo('/b/000000000000/tablero.js'), null);
  ok.ok(!a.modulos.includes('mazmorra.js')); ok.ok(!a.modulos.includes('ajustes.js')); ok.ok(!a.modulos.includes('consumo-ui.js'));
  ok.match(a.js, /parte-mazmorra\.js|parte-ajustes\.js/);
  ok.equal(p.archivo('/b/' + hash + '/parte-ajustes.js').t, 'text/javascript');
  ok.doesNotMatch(p.archivo('/b/' + hash + '/tablero.js').b.toString(), /__def\("mazmorra\.js"/);
});

test('si no puede juntar, devuelve la página de siempre', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paq-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html><link rel="stylesheet" href="a.css"><script type="module">import x from \'./a.js\'</script></html>');
  fs.writeFileSync(path.join(dir, 'a.css'), 'b{}'); fs.writeFileSync(path.join(dir, 'a.js'), 'export default 1');
  const p = crear({ dir });
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok.equal(p.html(html), html); ok.ok(p.estado().fallo);
});

test('un módulo nuevo que la página importa entra solo', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paq-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html><head><link rel="stylesheet" href="a.css"></head><script type="module">import {n} from \'./a.js\';</script></html>');
  fs.writeFileSync(path.join(dir, 'a.css'), 'b{color:red}'); fs.writeFileSync(path.join(dir, 'a.js'), "import {z} from './b.js'; export const n=z;");
  fs.writeFileSync(path.join(dir, 'b.js'), 'export const z=2;');
  const a = arma(dir, fs.readFileSync(path.join(dir, 'index.html'), 'utf8'));
  ok.deepEqual(a.modulos.sort(), ['a.js', 'b.js']); ok.match(a.js, /__def\("b\.js"/);
});

test('lo que un módulo cambia después lo ven los demás, también un paquete aparte', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paq-')), pon = (f, s) => fs.writeFileSync(path.join(dir, f), s);
  t.after(() => { fs.rmSync(dir, { recursive: true, force: true }); for (const k of ['__tableroHechos', '__tableroReq', '__visto']) delete globalThis[k]; });
  pon('index.html', `<html><head><link rel="stylesheet" href="a.css"></head><script type="module">import * as T from 'three';
import {SKIN,ponSkin} from './skins.js';
import * as todo from './skins.js';
import {normal} from './normal.js';
const aparte=await import('./ajustes.js');
const lee=()=>[SKIN.id,todo.SKIN.id,normal(),aparte.puesta(),aparte.TEMA].join();
globalThis.__visto={lee,ponSkin,ponTema:aparte.ponTema};</script></html>`);
  pon('a.css', 'b{}');
  pon('skins.js', "export const SKINS = { a: { id: 'a' }, b: { id: 'b' } };\nexport let SKIN = SKINS.a;\nexport function ponSkin(id) { SKIN = SKINS[id]; if (SKIN === SKINS.b) return SKIN.id; }\n");
  pon('normal.js', "import {SKIN} from './skins.js';\nexport const normal = () => SKIN.id;\n");
  pon('ajustes.js', "import {SKIN} from './skins.js';\nexport let TEMA = 'claro';\nexport const puesta = () => SKIN.id;\nexport function ponTema(x) { TEMA = x; }\n");
  const a = arma(dir, fs.readFileSync(path.join(dir, 'index.html'), 'utf8'));
  ok.ok(a.modulos.includes('normal.js')); ok.ok(!a.modulos.includes('ajustes.js'));
  const suelto = s => s.replace(/from '(three|\/primera\.js)'/g, "from './tres.mjs'").replaceAll('/b/HASH/parte-ajustes.js', './parte.mjs');
  pon('tres.mjs', 'export const nada = 0;'); pon('tablero.mjs', suelto(a.js)); pon('parte.mjs', suelto(a.partes['ajustes.js']));
  await import(require('url').pathToFileURL(path.join(dir, 'tablero.mjs')));
  const { lee, ponSkin, ponTema } = globalThis.__visto;
  ok.equal(lee(), 'a,a,a,a,claro');
  ponSkin('b'); ponTema('oscuro'); ok.equal(lee(), 'b,b,b,b,oscuro');
  ponSkin('a'); ok.equal(lee(), 'a,a,a,a,oscuro');
});
