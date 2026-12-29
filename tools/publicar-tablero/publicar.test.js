// node --test : lo que se lleva al repositorio público y todo lo que lo para. Con dos repositorios de usar y tirar, sin remoto.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'publicar-'))), nulo = path.join(D, 'nada'), CASA = path.join(D, 'casa'); fs.writeFileSync(nulo, ''); fs.mkdirSync(CASA);
Object.assign(process.env, { HOME: CASA, USERPROFILE: CASA, GIT_CONFIG_GLOBAL: nulo, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@example.com', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@example.com' });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { examina, copia } = require('./publicar.js'), git = (d, ...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8' }).trim();
const pon = (d, o) => { for (const [f, s] of Object.entries(o)) { const p = path.join(d, f); if (s === null) fs.rmSync(p); else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); } } };
const guarda = (d, m = 'x') => { git(d, 'add', '-A'); git(d, 'commit', '-qm', m, '--allow-empty'); return git(d, 'rev-parse', 'HEAD'); };
const T = o => Object.fromEntries(Object.entries(o).map(([k, v]) => ['tablero-3d/' + k, v])), lee = (d, f) => fs.readFileSync(path.join(d, f), 'utf8'), hay = (d, f) => fs.existsSync(path.join(d, f));
let n = 0, molde;
// Cada prueba, con su copia del mismo par
function par() {
  molde ??= crea(); const [origen, clon, palabras] = ['o', 'c', 'p'].map(x => path.join(D, x + ++n)); fs.cpSync(molde.origen, origen, { recursive: true }); fs.cpSync(molde.clon, clon, { recursive: true }); fs.copyFileSync(molde.palabras, palabras); return { ...molde, origen, clon, palabras };
}
function crea() {
  const O = path.join(D, 'origen'), C = path.join(D, 'clon'); for (const d of [O, C]) { fs.mkdirSync(d); git(d, 'init', '-q', '-b', 'main'); }
  const comun = { 'server.js': 'uno\n', 'viejo.js': 'viejo\n', 'Con espacio ñ.cmd': 'a\r\nb\r\n' };
  pon(O, { ...T({ ...comun, 'README.md': 'nuestro\n', '.gitignore': 'config.json\n' }), 'secreto-de-fuera.txt': 'no se copia\n' }); const base = guarda(O);
  pon(C, { ...comun, 'README.md': 'público\n', '.gitignore': 'config.json\nThumbs.db\n', LICENSE: 'MIT\n', 'tasks/Ejemplo.md': 'ejemplo\n', 'docs/foto.txt': 'solo suyo\n' }); const raiz = guarda(C);
  pon(O, T({ 'server.js': 'dos\n', 'viejo.js': null, 'nuevo/hoja.js': 'nuevo\n', 'README.md': 'nuestro, más largo\n', VERSION: '0.2.0\n', 'CHANGELOG.md': '# Cambios\n\n## 0.2.0\n- Algo nuevo\n\n## 0.1.0\n- Lo primero\n' })); guarda(O);
  const palabras = path.join(D, 'palabras'); fs.writeFileSync(palabras, '# privada\nBot Secreto\nAna\n'); return { origen: O, clon: C, palabras, raiz, base };
}
const para = (o, re) => { const r = examina(o); ok.ok(r.errores.some(e => re.test(e)), `${re} en ${JSON.stringify(r.errores)}`); ok.throws(() => copia(r)); ok.equal(git(o.clon, 'status', '--porcelain'), ''); };

test('sin copiar no toca nada; al copiar entran los nuevos, se van los borrados y lo suyo se queda', () => {
  const o = par(), r = examina(o); ok.deepEqual(r.errores, []); ok.deepEqual([r.nuevos.sort(), r.cambian, r.borran], [['CHANGELOG.md', 'VERSION', 'nuevo/hoja.js'], ['server.js'], ['viejo.js']]); ok.equal(git(o.clon, 'status', '--porcelain'), '');
  const antes = git(o.clon, 'rev-parse', 'HEAD'); copia(r); ok.equal(lee(o.clon, 'server.js'), 'dos\n'); ok.equal(lee(o.clon, 'nuevo/hoja.js'), 'nuevo\n'); ok.ok(!hay(o.clon, 'viejo.js')); ok.ok(!hay(o.clon, 'secreto-de-fuera.txt'));
  for (const [f, s] of [['README.md', 'público\n'], ['LICENSE', 'MIT\n'], ['tasks/Ejemplo.md', 'ejemplo\n'], ['docs/foto.txt', 'solo suyo\n'], ['.gitignore', 'config.json\nThumbs.db\n'], ['Con espacio ñ.cmd', 'a\r\nb\r\n']]) ok.equal(lee(o.clon, f), s, f);
  ok.deepEqual([git(o.clon, 'rev-parse', 'HEAD'), git(o.clon, 'tag'), git(o.clon, 'diff', '--cached', '--name-only')], [antes, '', '']);
});
test('avisa de lo suyo que aquí cambió, de lo que tocaron allí y de lo que solo está allí', () => {
  const o = par(); pon(o.clon, { 'server.js': 'a mano\n' }); guarda(o.clon); const a = examina(o).avisos; ok.ok(a.some(x => /README\.md/.test(x) && /diff/.test(x))); ok.ok(!a.some(x => /\.gitignore/.test(x))); ok.ok(a.some(x => /server\.js/.test(x) && /allí/.test(x))); ok.ok(a.some(x => /docs\/foto\.txt/.test(x)));
});
test('la siguiente vez compara con el commit que se publicó', () => {
  const o = par(), r = examina(o); copia(r); guarda(o.clon, `0.2.0\n\nOrigen: ${r.commit}`); git(o.clon, 'tag', 'v0.2.0'); let s = examina(o); ok.deepEqual([s.errores, s.nuevos, s.cambian, s.borran], [[], [], [], []]); ok.ok(!s.avisos.some(x => /README/.test(x)));
  pon(o.origen, T({ '.gitignore': 'config.json\nprivado.json\n', 'server.js': 'tres\n' })); guarda(o.origen); s = examina(o); ok.ok(s.avisos.some(x => /\.gitignore/.test(x))); ok.ok(s.errores.some(e => /0\.2\.0/.test(e)));
});
test('se niega: clon con cambios, otro repositorio, una carpeta de dentro, o cambios sin guardar aquí', () => {
  let o = par(); pon(o.clon, { 'suelto.txt': 'x' }); let r = examina(o); ok.ok(r.errores.some(e => /sin guardar/.test(e))); ok.throws(() => copia(r));
  para({ ...(o = par()), raiz: 'f'.repeat(40) }, /no es el repositorio público/i); para({ ...o, clon: o.origen }, /no es el repositorio público/i); r = examina({ ...o, clon: path.join(o.clon, 'tasks') }); ok.ok(r.errores.length); ok.throws(() => copia(r)); r = examina({ ...o, clon: path.join(D, 'no-existe') }); ok.ok(r.errores.length);
  pon(o.origen, T({ 'server.js': 'a medias\n' })); para(o, /tablero-3d.*sin guardar/);
});
test('se niega con una palabra prohibida, también en el nombre, con otra forma o en una imagen; la lista no puede faltar', () => {
  const l = {}; for (const [f, s] of [['a.js', 'uno\n// el bot-secretó dice\n'], ['BotSecreto.js', 'x'], ['b.webp', Buffer.from('\0\x01xmp BOT SECRETO\0')], ['c.md', 'Hola, Ana.']]) l[f] = s;
  let o = par(); pon(o.origen, T(l)); guarda(o.origen); for (const re of [/^a\.js:2:/, /^BotSecreto\.js:/, /^b\.webp:/, /^c\.md:1:/]) para(o, re);
  o = par(); pon(o.origen, T({ 'a.js': 'La ventana manual\n' })); guarda(o.origen); ok.deepEqual(examina(o).errores, []);
  para({ ...o, palabras: path.join(D, 'falta.txt') }, /lista/); fs.writeFileSync(o.palabras, '# nada\n\n'); para(o, /lista/);
});
test('se niega con rutas de un PC, correos y claves; los de ejemplo pasan', () => {
  const l = {}; for (const s of ['C:\\Users\\pepa\\notas', '/home/pepa/x', '/Users/pepa/x', 'pepa@correo.es', 'ghp_' + 'a1B2'.repeat(9), 'sk-ant-' + 'a1B2'.repeat(6), '-----BEGIN OPENSSH PRIVATE KEY-----', 'escritorio.tail1234.ts.net']) l['f' + Object.keys(l).length + '.js'] = s;
  let o = par(); pon(o.origen, T(l)); guarda(o.origen); const { errores } = examina(o); for (const f in l) ok.ok(errores.some(e => e.startsWith(f + ':1:')), l[f]); para(o, /f0/);
  o = par(); pon(o.origen, T({ 'a.js': 'pepa.perez@example.com git@github.com https://tu-pc.tu-red.ts.net' })); guarda(o.origen); ok.deepEqual(examina(o).errores, []);
});
test('se niega con una versión ya publicada, mal escrita o sin su entrada', () => {
  let o = par(); git(o.clon, 'tag', 'v0.2.0'); para(o, /0\.2\.0.*ya/); for (const [v, re] of [['0.3.0', /CHANGELOG/], ['dos', /VERSION/]]) { o = par(); pon(o.origen, T({ VERSION: v })); guarda(o.origen); para(o, re); }
  o = par(); pon(o.origen, T({ 'CHANGELOG.md': '## 0.2.0\n\n## 0.1.0\n- x\n' })); guarda(o.origen); para(o, /CHANGELOG/);
});
test('la orden: dice los comandos y sin --copiar no toca nada; un parámetro mal escrito no se ignora', () => {
  const o = par(), corre = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'publicar.js'), ...a], { encoding: 'utf8' }); let r = corre(); ok.equal(r.status, 1); r = corre(o.clon, '--copiarr'); ok.equal(r.status, 1); ok.match(r.stderr, /--copiarr/); r = corre(o.clon, '--copiar'); ok.equal(r.status, 1); ok.equal(git(o.clon, 'status', '--porcelain'), '');
  const { comandos } = examina(o); ok.match(comandos[0], /tag -a v0\.1\.0 [0-9a-f]{40}/); ok.match(comandos.join('\n'), /commit -m "0\.2\.0" -m "Origen: [0-9a-f]{40}"/); ok.match(comandos.at(-1), /push origin main v0\.1\.0 v0\.2\.0$/);
});
