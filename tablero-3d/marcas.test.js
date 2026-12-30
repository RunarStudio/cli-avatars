// node --test : las etiquetas de una nota, y fijarla. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const { update, duplicar, state } = require('./server.js');
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), de = t => state().tasks.find(x => x.title === t).etiquetas;
const nota = (t, mas = '', nl = '\n') => fs.writeFileSync(f(t), `---\ntype: task\nid: a1b2c3d4\nstatus: active\ntoca: Me\n${mas}next: "Ver: esto"\n---\n# ${t}\n\n- [ ] Uno  \n`.replace(/\n/g, nl)), pon = (t, etiquetas) => update({ file: t + '.md', set: { etiquetas } });
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

test('una etiqueta rara se lee como se escribió', () => {
  for (const e of ['diseño', 'rápido, y bien', 'dice "hola"', "l'app", 'C# y F#', '100 %: ya', '[ui, web]', '- guion', '\\ruta\\', '🎨 arte', 'true']) { nota('A'); pon('A', e); ok.equal(de('A'), e); ok.equal(lee('A').split('\n').length, 12); }
});
test('Bug y bug son la misma, con o sin tildes; la ñ cuenta', () => { nota('A'); pon('A', 'Bug |  bug | Diseño | diséño | caña | cana | #web | | a   b'); ok.equal(de('A'), 'Bug | Diseño | caña | cana | web | a b'); });
test('una muy larga se recorta, y demasiadas no se guardan', () => {
  nota('A'); pon('A', 'x'.repeat(39) + '🎨🎨'); ok.equal(de('A'), 'x'.repeat(39) + '🎨');
  const antes = lee('A'); ok.throws(() => pon('A', Array.from({ length: 13 }, (_, i) => 'e' + i).join(' | ')), e => e.code === 400); ok.equal(lee('A'), antes);
  const doce = Array.from({ length: 12 }, (_, i) => String(i).padStart(2, '0').repeat(20)).join(' | '); pon('A', doce); ok.equal(de('A'), doce);
});
test('poner y quitar en una nota CRLF no toca nada más', () => {
  nota('A', 'tags: [a,  b]\n', '\r\n'); const antes = lee('A'), { prev } = pon('A', 'ui | año'); ok.equal(lee('A'), antes.replace('esto"\r\n', 'esto"\r\netiquetas: "ui | año"\r\n')); update({ file: 'A.md', set: prev }); ok.equal(lee('A'), antes);
});
test('escritas a mano como lista también valen, y al cambiarlas no quedan restos', () => {
  nota('A', 'etiquetas: [ui, "web, movil", \'l\'\'app\']\n'); ok.equal(de('A'), "ui | web, movil | l'app");
  nota('B', 'etiquetas:\n  - ui\n  - "web: ya"\n'); const antes = lee('B'); ok.equal(de('B'), 'ui | web: ya'); update({ file: 'B.md', set: { etiquetas: 'ui' }, expect: { etiquetas: 'ui | web: ya' } }); ok.equal(lee('B'), antes.replace(/etiquetas:\n.*\n.*\n/, 'etiquetas: ui\n'));
  nota('B', 'etiquetas:\n- ui\n- web\n'); pon('B', ''); ok.doesNotMatch(lee('B'), /etiquetas|- ui|- web/); ok.match(lee('B'), /toca: Me\nnext/);
});
test('una copia se queda las etiquetas', () => { nota('A', 'etiquetas: "ui | año"\n'); duplicar({ file: 'A.md' }); ok.match(lee('A (2)'), /\netiquetas: "ui \| año"\n/); });
test('fijar apunta cuándo, desfijar la deja como estaba, y una copia nace sin fijar', () => {
  const pin = t => state().tasks.find(x => x.title === t).fijada; nota('A', '', '\r\n'); const antes = lee('A'), { prev } = update({ file: 'A.md', set: { fijada: '1' }, expect: { fijada: '' } });
  ok.match(pin('A'), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/); ok.equal(lee('A').replace(/fijada: .*\r\n/, ''), antes);
  update({ file: 'A.md', set: { status: 'done' } }); ok.ok(pin('A')); update({ file: 'A.md', set: { archivada: '1' } }); ok.ok(pin('A')); update({ file: 'A.md', set: { status: 'active' } });
  duplicar({ file: 'A.md' }); ok.doesNotMatch(lee('A (2)'), /fijada/); update({ file: 'A.md', set: prev }); ok.equal(lee('A').replace(/toca_desde: .*\r\n/, ''), antes);
  ok.throws(() => update({ file: 'A.md', set: { fijada: 'sí' } }), e => e.code === 400);
});
test('un comentario de YAML detrás no es parte de la etiqueta, y se queda al cambiarla', () => {
  for (const [v, e] of [['[ui, web] # las de siempre', 'ui | web'], ["['a # b', \"c]\", 'l''app'] # x", "a # b | c] | l'app"], ['ui # principal', 'ui'], ['"ui | web" # x', 'ui | web'], ['ui | #web', 'ui | #web'], ['[ui, #web]', 'ui | #web'], ['C#', 'C#'], ['# solo una nota', '']]) { nota('A', `etiquetas: ${v}\n`); ok.equal(de('A'), e, v); }
  nota('A', 'etiquetas: [ui, web] # las de siempre\n'); const { prev } = update({ file: 'A.md', set: { etiquetas: 'ui' }, expect: { etiquetas: 'ui | web' } }); ok.match(lee('A'), /\netiquetas: ui # las de siempre\nnext/); update({ file: 'A.md', set: prev }); ok.equal(de('A'), 'ui | web'); pon('A', ''); ok.doesNotMatch(lee('A'), /siempre/);
  nota('B', 'etiquetas: # mías\n  - ui # la buena\n  - "web # ya" # otra\n'); ok.equal(de('B'), 'ui | web # ya'); pon('B', 'ui | año'); ok.match(lee('B'), /toca: Me\netiquetas: "ui \| año" # mías\nnext/);
});
test('una lista entre corchetes en varias líneas se lee bien, y cambiarla se niega sin tocar la nota', () => {
  for (const nl of ['\n', '\r\n']) for (const v of ['[ui,\n  "web, movil", # nota ]\n  año]', '[ # nota\n  ui,\n  "web, movil",\n\n  año,\n  ] # fin']) {
    nota('A', `etiquetas: ${v}\n`, nl); const antes = lee('A'); ok.equal(de('A'), 'ui | web, movil | año'); ok.throws(() => pon('A', 'ui'), e => e.code === 422 && /varias líneas/.test(e.message)); ok.equal(lee('A'), antes);
    update({ file: 'A.md', set: { priority: 'high' } }); ok.equal(de('A'), 'ui | web, movil | año');
  }
});
