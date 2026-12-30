// node --test : lo que el dueño le pone a una tarea para organizarse, en su nota, en la página y en «tarea.js». Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'); fs.mkdirSync(T);
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const { update, create, renombrar, duplicar, state, parse } = require('./server.js'), lee = f => fs.readFileSync(path.join(T, f), 'utf8'), de = f => state().tasks.find(t => t.file === f), tarea = (...a) => execFileSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' });
const pon = (f, set, expect) => update({ file: f, set, expect }), mal = (f, set) => ok.throws(() => pon(f, set), e => e.code === 400, JSON.stringify(set));

test('favorita: se pone, se quita y no deja rastro', () => {
  const { file: f } = create({ title: 'Una' }), antes = lee(f); ok.equal(de(f).favorita, '');
  const { prev } = pon(f, { favorita: '1' }, { favorita: '' }); ok.match(lee(f), /^favorita: 1$/m); ok.equal(de(f).favorita, '1'); pon(f, prev, { favorita: '1' }); ok.equal(lee(f), antes); mal(f, { favorita: 'quizá' });
  fs.writeFileSync(path.join(T, f), antes.replace('\n---\n', '\nfavorita: true\n---\n')); ok.equal(de(f).favorita, '1'); pon(f, { favorita: '' }, { favorita: '1' }); ok.equal(lee(f), antes);
});
test('madre: una de verdad, un solo nivel, y sigue a la madre cuando cambia de nombre', () => {
  const m = create({ title: 'Madre' }).file, h = create({ title: 'Hija', set: { madre: '[[Madre]]' } }).file, otra = create({ title: 'Otra' }).file, no = (f, madre) => ok.throws(() => pon(f, { madre }), e => e.code === 422);
  ok.match(lee(h), /^madre: "\[\[Madre\]\]"$/m); ok.deepEqual(de(h).deMadre, { n: 'Madre', f: m }); ok.equal(de(otra).deMadre, undefined);
  no(otra, '[[Hija]]'); no(m, '[[Otra]]'); no(otra, '[[Otra]]'); no(otra, '[[No existe]]'); ok.throws(() => create({ title: 'Nieta', set: { madre: '[[Hija]]' } }), e => e.code === 422);
  const n = renombrar({ file: m, title: 'Madre nueva' }).file; ok.deepEqual(de(h).deMadre, { n: 'Madre nueva', f: n }); pon(h, { madre: '' }, { madre: '[[Madre nueva]]' }); ok.doesNotMatch(lee(h), /^madre/m); pon(n, { madre: '[[Otra]]' });
});
test('una nota con todo eso sigue valiendo para «tarea.js», y una copia nace sin lo que es de la otra', () => {
  const { file: f } = create({ title: 'Con todo', set: { favorita: '1' } }); ok.match(lee(f), /^favorita: 1$/m);
  tarea('empezar', 'Claude', 'Con todo'); tarea('soltar', 'Claude', 'Con todo', '--next', 'Seguir'); ok.match(tarea('lista', 'Claude'), /Con todo/); const o = parse(lee(f)).o; ok.equal(o.favorita, '1'); ok.equal(o.next, 'Seguir');
  ok.equal(parse(lee(duplicar({ file: f }).file)).o.favorita || '', '');
});
