// node --test : el «id» de cada tarea: quién lo recibe, quién no, y que las órdenes con «id:» aguantan un cambio de nombre.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'); fs.mkdirSync(T);
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const s = require('./server.js'), { nuevo } = require('./ident.js'), f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), id = t => /^id: (\S+)$/m.exec(lee(t))?.[1];
const nota = (t, mas = '') => fs.writeFileSync(f(t), `---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: Algo\n${mas}---\n# ${t}\n`), corre = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { encoding: 'utf8' });
test.beforeEach(() => { for (const n of fs.readdirSync(T)) fs.rmSync(path.join(T, n), { recursive: true }); });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('corto, distinto y nunca un número', () => { const l = Array.from({ length: 2000 }, nuevo); ok.equal(new Set(l).size, 2000); for (const x of l) ok.match(x, /^[a-z][a-z0-9]{7}$/); });
test('una nueva nace con él; cambiar de nombre lo conserva y duplicar da otro', () => {
  s.create({ title: 'Una' }); const a = id('Una'); ok.match(a, /^[a-z][a-z0-9]{7}$/);
  s.renombrar({ file: 'Una.md', title: 'Otra' }); ok.equal(id('Otra'), a); s.duplicar({ file: 'Otra.md' }); ok.match(id('Otra (2)'), /^\w{8}$/); ok.notEqual(id('Otra (2)'), a); ok.equal(id('Otra'), a);
});
test('una de antes lo recibe al escribir en ella, nunca por mirarla, y lo demás no cambia', () => {
  nota('Vieja'); nota('Quieta'); const antes = lee('Vieja'); s.state(); corre('lista'); corre('lista', 'Claude'); ok.equal(lee('Vieja'), antes);
  s.update({ file: 'Vieja.md', set: { next: 'Otro' } }); const a = id('Vieja'); ok.match(a, /^\w{8}$/); ok.equal(lee('Vieja'), antes.replace('Algo', 'Otro').replace('\n---\n#', `\nid: ${a}\n---\n#`));
  s.text({ file: 'Vieja.md', add: 'x' }); ok.equal(id('Vieja'), a); ok.equal(id('Quieta'), undefined);
  nota('Sin nombre fijo'); s.renombrar({ file: 'Sin nombre fijo.md', title: 'Con él' }); ok.match(id('Con él'), /^\w{8}$/);
});
test('un «id» que ya estaba en la nota se respeta; una nota que no es tarea, también', () => {
  nota('Mía', 'id: 2024-Nota\n'); s.update({ file: 'Mía.md', set: { next: 'x' } }); ok.equal(id('Mía'), '2024-Nota'); ok.equal(corre('empezar', 'Claude', 'id:2024-nota').stdout, 'firmada: Mía\n');
  nota('A'); const apunte = '---\ntype: nota\n---\n[[A]]\n'; fs.writeFileSync(f('Apunte'), apunte); s.renombrar({ file: 'A.md', title: 'B' }); ok.equal(lee('Apunte'), apunte.replace('A', 'B'));
});
test('la página no puede ponerlo ni cambiarlo', () => { nota('A'); ok.throws(() => s.update({ file: 'A.md', set: { id: 'zzzzzzzz' } }), /no permitido/); ok.throws(() => s.create({ title: 'C', set: { id: 'zzzzzzzz' } }), /no permitido/); });
test('las órdenes con «id:» siguen valiendo tras cambiar de nombre, también si otra coge el viejo', () => {
  s.create({ title: 'Añadir «ñ»' }); const a = 'id:' + id('Añadir «ñ»'); s.renombrar({ file: 'Añadir «ñ».md', title: 'Nuevo nombre' }); s.create({ title: 'Añadir «ñ»' });
  for (const [orden, sale] of [[['empezar', 'Claude', a], 'firmada: Nuevo nombre\n'], [['soltar', 'Claude', a.toUpperCase(), '--nota', 'Hecho'], 'soltada: Nuevo nombre\n'], [['respuestas', 'Claude', a], 'No hay respuestas esperando a Claude.\n']]) { const r = corre(...orden); ok.equal(r.stderr, ''); ok.equal(r.stdout, sale); }
  ok.match(corre('preguntar', 'Claude', a, '¿Sí?').stdout, /^pregunta en: Nuevo nombre\n/); ok.match(corre('permanente', 'Claude', a, '--weekdays', '1').stdout, /^permanente: Nuevo nombre\n/); ok.match(corre('hecha', 'Claude', a).stdout, /^hecha esta vez: Nuevo nombre\n/);
});
test('repetido, desconocido o en la papelera: lo dice y no adivina', () => {
  nota('A', 'id: abcd1234\n'); nota('B', 'id: abcd1234\n'); const antes = lee('A') + lee('B'); let r = corre('empezar', 'Claude', 'id:abcd1234'); ok.equal(r.status, 1); ok.match(r.stderr, /2 notas con id:abcd1234.*A \| B/); ok.equal(lee('A') + lee('B'), antes);
  r = corre('empezar', 'Claude', 'id:nohay123'); ok.equal(r.status, 1); ok.match(r.stderr, /no hay ninguna tarea con id:nohay123/);
  nota('C', 'id: cccc1234\n'); s.papelera.elimina({ file: 'C.md' }); r = corre('empezar', 'Claude', 'id:cccc1234'); ok.equal(r.status, 1); ok.match(r.stderr, /«C» está en la papelera/);
});
