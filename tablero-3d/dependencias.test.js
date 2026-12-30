// node --test : a quién espera una tarea sigue siendo verdad al renombrar, eliminar, restaurar y duplicar, y un círculo ni se crea ni cuelga nada. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const { renombrar, duplicar, update, papelera, state, parse } = require('./server.js');
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), linea = t => /^espera:.*$/m.exec(lee(t))?.[0];
const nota = (t, mas = '', nl = '\n') => fs.writeFileSync(f(t), `---\ntype: task\nid: a1b2c3d4\nstatus: active\ntoca: Me\n${mas && mas + '\n'}---\n# ${t}\n`.replace(/\n/g, nl));
const pon = (t, ...l) => update({ file: t + '.md', set: { espera: l.map(x => `[[${x}]]`).join(' ') } });
const una = t => state().tasks.find(x => x.title === t), ve = t => una(t).esperas.map(e => [e.n, e.f, e.como]);
const tarea = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); return { c: r.status, s: r.stdout + r.stderr }; };
const falla = (fn, code, re = /./) => ok.throws(fn, e => e.code === code && re.test(e.message));
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); fs.rmSync(path.join(D, '.respaldo'), { recursive: true, force: true }); });

test('se guarda como una lista de enlaces y al quitar la última se va la línea', () => {
  nota('A'); nota('B: no'); fs.renameSync(f('B: no'), f('B')); nota('C');
  pon('C', 'A', 'B', 'a'); ok.equal(linea('C'), 'espera: ["[[A]]", "[[B]]"]'); ok.deepEqual(ve('C'), [['A', 'A.md', 'abierta'], ['B', 'B.md', 'abierta']]);
  const { prev } = update({ file: 'C.md', set: { espera: '' }, expect: { espera: '[[A]] [[B]]' } }); ok.equal(linea('C'), undefined); ok.equal(prev.espera, '[[A]] [[B]]');
  falla(() => update({ file: 'C.md', set: { espera: '[[A]]' }, expect: { espera: '[[B]]' } }), 409);
});
test('escrita a mano, de cualquiera de las formas de Obsidian', () => {
  nota('A'); nota("L'altra"); nota('B');
  for (const [s, l] of [['espera: "[[A]]"', ['A']], ['espera: [[A]]', ['A']], ['espera: "[[A|la primera]], [[B#Pasos]]"', ['A', 'B']], ['espera:\n  - "[[A]]"\n  - "[[B]]"', ['A', 'B']], ['espera:\n- "[[A.md]]"', ['A']], ["espera: ['[[L''altra]]', '[[A]]']", ["L'altra", 'A']], ['espera: ["[[A]]",\n  "[[B]]"]', ['A', 'B']], ['espera: a', ['a']], ['espera: "[[A]]" # antes [[B]]', ['A']], ['espera:', []], ['espera: []', []], ['espera: "[[carpeta/A]]"', ['A']]])
    { nota('Z', s); ok.deepEqual(una('Z').esperas.map(e => e.n), l, s); ok.ok(una('Z').esperas.every(e => e.f), s); }
  nota('Z', 'espera:\n  - "[[A]]"\n  - "[[B]]"\nnext: Algo', '\r\n'); pon('Z', 'B'); ok.equal(lee('Z'), '---\r\ntype: task\r\nid: a1b2c3d4\r\nstatus: active\r\ntoca: Me\r\nespera: ["[[B]]"]\r\nnext: Algo\r\n---\r\n# Z\r\n');
});
test('sigue a la otra cuando cambia de nombre, también con un apóstrofo', () => {
  nota('A'); nota("L'uno"); nota('Z'); pon('Z', 'A', "L'uno"); renombrar({ file: 'A.md', title: "D'Artagnan" });
  ok.equal(linea('Z'), `espera: ["[[D'Artagnan]]", "[[L'uno]]"]`); ok.deepEqual(ve('Z').map(x => x[1]), ["D'Artagnan.md", "L'uno.md"]);
  nota('Y', "espera: '[[Z]]'"); renombrar({ file: 'Z.md', title: "Z'" }); ok.deepEqual(ve('Y').map(x => x[1]), ["Z'.md"]); // esa línea no se toca: se encuentra por el nombre de antes
});
test('en la papelera no cuenta, y al volver sí', () => {
  nota('A'); nota('Z'); pon('Z', 'A'); const { id } = papelera.elimina({ file: 'A.md' }); ok.deepEqual(ve('Z'), [['A', '', 'papelera']]); ok.equal(linea('Z'), 'espera: ["[[A]]"]');
  papelera.restaura({ id }); ok.deepEqual(ve('Z'), [['A', 'A.md', 'abierta']]); papelera.borra({ ids: [papelera.elimina({ file: 'A.md' }).id] }); ok.deepEqual(ve('Z'), [['A', '', 'falta']]);
});
test('eliminada la que espera, vuelve esperando aunque la otra haya cambiado de nombre', () => {
  nota('A'); nota('Z'); pon('Z', 'A'); const { id } = papelera.elimina({ file: 'Z.md' }); renombrar({ file: 'A.md', title: 'B' }); papelera.restaura({ id }); ok.deepEqual(ve('Z'), [['A', 'B.md', 'abierta']]);
});
test('una hecha cuenta como cumplida, archivada también', () => {
  nota('A'); nota('Z'); pon('Z', 'A'); update({ file: 'A.md', set: { status: 'done' } }); ok.equal(ve('Z')[0][2], 'hecha'); update({ file: 'A.md', set: { archivada: '1' } }); ok.equal(ve('Z')[0][2], 'hecha');
});
test('la copia espera a lo mismo, y nadie espera a la copia', () => {
  nota('A'); nota('Z'); nota('Y'); pon('Z', 'A'); pon('Y', 'Z'); const r = duplicar({ file: 'Z.md' }); ok.deepEqual(ve(r.file.slice(0, -3)), [['A', 'A.md', 'abierta']]); ok.deepEqual(ve('Y').map(x => x[1]), ['Z.md']);
});
test('ni a sí misma ni en círculo: se rechaza con los nombres y la nota no cambia', () => {
  for (const t of ['A', 'B', 'C', 'Libre']) nota(t); falla(() => pon('A', 'A'), 422, /sí misma/); pon('B', 'A'); pon('C', 'B'); const era = lee('A');
  falla(() => pon('A', 'Libre', 'C'), 422, /«A» espera a «C», «C» espera a «B» y «B» espera a «A»/); ok.equal(lee('A'), era);
  renombrar({ file: 'A.md', title: 'A2' }); falla(() => pon('A2', 'C'), 422, /«A2»/); update({ file: 'B.md', set: { status: 'done' } }); falla(() => pon('A2', 'C'), 422);
});
test('un círculo escrito a mano se dice, no cuelga, y se puede deshacer', () => {
  nota('A', 'espera: "[[C]]"'); nota('B', 'espera: "[[A]]"'); nota('C', 'espera: "[[B]]"'); nota('Sola', 'espera: "[[Sola]]"'); nota('Fuera', 'espera: "[[A]]"');
  ok.deepEqual(una('A').circulo, ['A', 'C', 'B']); ok.deepEqual(una('Sola').circulo, ['Sola']); ok.equal(una('Fuera').circulo, undefined);
  const l = tarea('lista', 'Claude'); ok.equal(l.c, 0); ok.match(l.s, /^A \|.*en círculo/m); nota('Libre'); pon('A', 'C', 'Libre'); pon('A', 'Libre'); ok.equal(una('A').circulo, undefined);
});
test('una lista demasiado larga se rechaza entera, no se corta', () => {
  const l = Array.from({ length: 21 }, (_, i) => 'Tarea ' + i + ' ' + 'n'.repeat(95)); for (const t of l) nota(t); nota('Z');
  falla(() => pon('Z', ...l), 400, /20/); ok.equal(linea('Z'), undefined); pon('Z', ...l.slice(0, 20)); ok.equal(ve('Z').length, 20); ok.ok(ve('Z').every(x => x[1])); falla(() => pon('Z', 'x'.repeat(9000)), 400);
});
test('no es una IA ni un paso: cambiarla no toca lo demás de la nota', () => { nota('A'); nota('Z', 'raro: "déjame"\nia: Claude\nia_desde: 2026-01-01T10:00'); const era = lee('Z'); pon('Z', 'A'); ok.equal(lee('Z').replace(/^espera:.*\n/m, ''), era); ok.ok(parse(lee('Z'))); });
test('«lista» dice a quién espera y «empezar» avisa y firma igual', () => {
  nota('A'); nota('B'); nota('Z'); nota('Y'); pon('Z', 'A', 'B'); pon('Y', 'A');
  ok.match(tarea('lista').s, /^Z \|.*espera a: «A», «B»/m); ok.doesNotMatch(tarea('lista').s, /^A \|.*espera/m);
  const e = tarea('empezar', 'Claude', 'Z'); ok.equal(e.c, 0); ok.match(e.s, /OJO.*«A».*«B»/); ok.match(e.s, /firmada: Z/); ok.match(lee('Z'), /ia: Claude/);
  update({ file: 'A.md', set: { status: 'done' } }); ok.match(tarea('lista').s, /^Z \|.*espera a: «B»/m); ok.doesNotMatch(tarea('empezar', 'Cursor', 'Y').s, /OJO/);
});
