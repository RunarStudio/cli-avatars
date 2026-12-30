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
test('proyecto: un nombre corto, sin huecos de más', () => {
  const { file: f } = create({ title: 'De un proyecto' }), antes = lee(f); pon(f, { proyecto: '  Mapa   del cielo: fase 2 ' }); ok.equal(de(f).proyecto, 'Mapa del cielo: fase 2'); pon(f, { proyecto: 'x'.repeat(60) }); ok.equal(de(f).proyecto.length, 40); pon(f, { proyecto: '' }); ok.equal(lee(f), antes);
});
test('el color de un proyecto sale de su nombre, dé igual cómo se escriba', async () => {
  const { colorProyecto } = await import('./distintivos.js'); ok.deepEqual(colorProyecto('Lanzamiento'), colorProyecto(' lanzamiento ')); const l = [...'abcdefghijklmnop'].map(n => colorProyecto('Proyecto ' + n)); ok.ok(l.every(x => /^#/.test(x.c))); ok.ok(new Set(l.map(x => x.c + x.trozos)).size > 7);
});
test('trabajo o personal, y nada más', () => {
  const { file: f } = create({ title: 'De trabajo' }), antes = lee(f); pon(f, { ambito: 'trabajo' }); ok.equal(de(f).ambito, 'trabajo'); mal(f, { ambito: 'ocio' }); pon(f, { ambito: '' }); ok.equal(lee(f), antes);
  fs.writeFileSync(path.join(T, f), antes.replace('\n---\n', '\nambito: "Personal"\n---\n')); ok.equal(de(f).ambito, 'personal'); fs.writeFileSync(path.join(T, f), antes.replace('\n---\n', '\nambito: ocio\n---\n')); ok.equal(de(f).ambito, '');
});
test('talla: S, M o L, también escrita en minúscula', () => {
  const { file: f } = create({ title: 'Con talla' }), antes = lee(f); pon(f, { talla: 'l' }); ok.match(lee(f), /^talla: L$/m); ok.equal(de(f).talla, 'L'); mal(f, { talla: 'XL' }); pon(f, { talla: '' }); ok.equal(lee(f), antes);
});
test('silenciada: se pone, se quita y una copia nace sin ella', () => {
  const { file: f } = create({ title: 'Callada' }), antes = lee(f); pon(f, { silenciada: '1' }); ok.equal(de(f).silenciada, '1'); ok.equal(de(duplicar({ file: f }).file).silenciada, ''); pon(f, { silenciada: '' }); ok.equal(lee(f), antes);
});
test('recordar: una hora de verdad, con «~» cuando ya ha llegado', () => {
  const { file: f } = create({ title: 'Recordada' }), antes = lee(f); for (const v of ['2026-12-30T18:00', '~2026-12-30T18:00']) { pon(f, { recordar: v }); ok.equal(de(f).recordar, v); }
  mal(f, { recordar: 'mañana' }); mal(f, { recordar: '2026-13-40T18:00' }); ok.throws(() => pon(f, { recordar: '' }, { recordar: '2026-12-30T18:00' }), e => e.code === 409); ok.equal(de(duplicar({ file: f }).file).recordar, ''); pon(f, { recordar: '' }); ok.equal(lee(f), antes);
});
test('una nota con todo eso sigue valiendo para «tarea.js», y una copia nace sin lo que es de la otra', () => {
  const { file: f } = create({ title: 'Con todo', set: { favorita: '1' } }); ok.match(lee(f), /^favorita: 1$/m);
  tarea('empezar', 'Claude', 'Con todo'); tarea('soltar', 'Claude', 'Con todo', '--next', 'Seguir'); ok.match(tarea('lista', 'Claude'), /Con todo/); const o = parse(lee(f)).o; ok.equal(o.favorita, '1'); ok.equal(o.next, 'Seguir');
  ok.equal(parse(lee(duplicar({ file: f }).file)).o.favorita || '', '');
});
