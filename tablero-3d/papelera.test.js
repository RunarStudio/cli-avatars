// node --test : la papelera. Una nota eliminada vuelve con los mismos bytes, y si algo falla a medias siempre está en algún sitio. Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'); fs.mkdirSync(T);
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const s = require('./server.js'), { papelera, versiones, create, text, update, renombrar } = s, { elimina, restaura, borra, lista } = papelera;
const R = path.join(D, '.respaldo'), P = () => path.join(R, fs.readdirSync(R)[0], 'papelera'), de = f => path.join(T, f), hay = f => fs.existsSync(de(f)), CR = '---\r\ntype: task\r\nstatus: done\r\nia: Claude\r\nia_desde: 2026-12-25T10:00\r\n---\r\n# Año ñ\r\nhola\r\n\r\n';
const con = (o, fn) => { const v = {}; for (const k in o) { v[k] = fs[k]; fs[k] = (...a) => o[k](v[k], ...a); } try { return fn(); } finally { Object.assign(fs, v); } }, falla = (code, m = code) => { throw Object.assign(new Error(m), { code }); };
const enPapelera = f => { try { return fs.readdirSync(P()).some(d => fs.existsSync(path.join(P(), d, f))); } catch { return false; } };

test('eliminar y restaurar: los mismos bytes, la misma fecha y sus versiones', () => {
  fs.writeFileSync(de('Año ñ.md'), CR); const t = new Date(2026, 5, 1); fs.utimesSync(de('Año ñ.md'), t, t);
  const { id } = elimina({ file: 'Año ñ.md' }); ok.equal(hay('Año ñ.md'), false); const [x] = lista(); ok.deepEqual([x.id, x.title], [id, 'Año ñ']); ok.ok(Math.abs(Date.now() - x.t) < 5000);
  ok.equal(restaura({ id }).file, 'Año ñ.md'); ok.equal(fs.readFileSync(de('Año ñ.md'), 'utf8'), CR); ok.equal(+fs.statSync(de('Año ñ.md')).mtime, +t); ok.deepEqual([lista(), fs.readdirSync(P())], [[], []]);
  const f = create({ title: 'Con historia' }).file; text({ file: f, old: '# Con historia\n', body: '# Con historia\nuna\n' }); const v = versiones.lista(f).l; ok.equal(v.length, 1);
  const e = elimina({ file: f }); create({ title: 'Con historia' }); ok.deepEqual(versiones.lista(f).l, []); // la nueva no hereda
  const r = restaura({ id: e.id }).file; ok.equal(r, 'Con historia (2).md'); ok.deepEqual(versiones.lista(r).l.map(x => x.v), v.map(x => x.v)); ok.match(fs.readFileSync(de(f), 'utf8'), /# Con historia\n$/); ok.ok(!fs.readFileSync(de(f), 'utf8').includes('una'));
});
test('con el nombre cogido, también en mayúsculas, nunca va encima', () => {
  const a = elimina({ file: create({ title: 'Cogida' }).file }).id; create({ title: 'COGIDA' }); create({ title: 'Cogida (2)' }); ok.equal(restaura({ id: a }).file, 'Cogida (3).md');
});
test('si otro la cambió antes, no se elimina', () => {
  const f = create({ title: 'Firmada' }).file; update({ file: f, set: { ia: 'Claude', ia_desde: '2026-12-25T10:00' } }, { ia: 'Claude', bot: '' });
  ok.throws(() => elimina({ file: f, expect: { ia_desde: '', equipo: '', pregunta: '' } }), e => e.code === 409); ok.ok(hay(f)); elimina({ file: f, expect: { ia_desde: '2026-12-25T10:00', equipo: '', pregunta: '' } }); ok.ok(!hay(f));
});
test('entre dos discos, y si algo falla a medias, la nota está siempre en algún sitio', () => {
  const lejos = { renameSync: (r, a, b) => path.dirname(a) !== path.dirname(b) && !a.endsWith('.tmp') ? falla('EXDEV') : r(a, b) }, f = create({ title: 'Lejos' }).file, b = fs.readFileSync(de(f)), err = console.error; console.error = () => {};
  try {
    const { id } = con(lejos, () => elimina({ file: f })); ok.ok(!hay(f) && enPapelera(f)); con(lejos, () => restaura({ id })); ok.ok(fs.readFileSync(de(f)).equals(b));
    for (const code of ['EBUSY', 'EPERM']) { ok.throws(() => con({ unlinkSync: () => falla(code) }, () => elimina({ file: f })), e => e.code === 423); ok.ok(hay(f)); ok.ok(!enPapelera(f)); }
    ok.throws(() => con({ writeFileSync: () => falla('ENOSPC') }, () => elimina({ file: f }))); ok.ok(fs.readFileSync(de(f)).equals(b)); ok.deepEqual(lista().filter(x => x.title === 'Lejos'), []);
    // lo copiado sale distinto: no se quita la de verdad
    ok.throws(() => con({ writeFileSync: (r, a, x, o) => r(a, Buffer.isBuffer(x) ? x.subarray(0, 5) : x, o) }, () => elimina({ file: f }))); ok.ok(fs.readFileSync(de(f)).equals(b)); ok.ok(!enPapelera(f));
    const x = elimina({ file: f }).id; ok.throws(() => con({ writeFileSync: () => falla('ENOSPC') }, () => restaura({ id: x }))); ok.ok(enPapelera(f)); ok.ok(!hay(f)); ok.throws(() => con({ unlinkSync: () => falla('EBUSY') }, () => restaura({ id: x })), e => e.code === 423); ok.ok(enPapelera(f)); ok.ok(!hay(f));
    restaura({ id: x }); ok.ok(fs.readFileSync(de(f)).equals(b));
  } finally { console.error = err; }
});
test('borrar para siempre: solo las que se piden, y nada de fuera de la papelera', () => {
  const [a, b, c] = ['Uno', 'Dos', 'Tres'].map(t => elimina({ file: create({ title: t }).file }).id), otras = lista().length - 3; ok.deepEqual(borra({ ids: [a, c, '..', '../versiones', '', null, a] }), { n: 2, sin: 5 }); ok.equal(lista().length, otras + 1); ok.ok(lista().some(x => x.id === b)); ok.ok(fs.existsSync(path.join(P(), '..', 'versiones')));
  for (const id of ['..', '../versiones', '', undefined, a]) ok.throws(() => restaura({ id }), e => e.code === 404); ok.throws(() => borra({}), e => e.code === 400); ok.throws(() => elimina({ file: '../config.json' }), e => e.code === 404);
});
test('«tarea.js» dice que está en la papelera, también con un nombre de antes, y no firma otra que se le parece', () => {
  const f = create({ title: 'Compra' }).file, n = renombrar({ file: f, title: 'Compras' }).file; elimina({ file: n }); create({ title: 'Compras del mes' });
  for (const q of ['Compras', 'compra']) { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'empezar', 'Claude', q], { env: process.env, encoding: 'utf8' }); ok.equal(r.status, 1); ok.match(r.stderr, /papelera/); ok.doesNotMatch(r.stderr, /no existe/); }
  ok.ok(!fs.readFileSync(de('Compras del mes.md'), 'utf8').includes('ia:')); const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'empezar', 'Claude', 'Nada de nada'], { env: process.env, encoding: 'utf8' }); ok.match(r.stderr, /no existe/);
});
