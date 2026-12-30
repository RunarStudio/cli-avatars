// node --test : cuándo se cerró una tarea, y archivarla. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const S = require('./server.js'), { update, archivar, renombrar, duplicar, create, state } = S;
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), de = t => state().tasks.find(x => x.title === t);
const nota = (t, status, mas = '', cuerpo = `# ${t}\n\nTexto.\n`) => fs.writeFileSync(f(t), `---\ntype: task\nid: a1b2c3d4\nstatus: ${status}\ntoca: Me\npriority: medium\nnext: Algo\n${mas}---\n${cuerpo}`);
const tarea = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); ok.equal(r.status, 0, r.stderr); return r.stdout; };
const vieja = (t, d = '2026-03-04T05:06:07') => fs.utimesSync(f(t), new Date(d), new Date(d)), SELLO = /\ncerrada: "\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d"\n/, reciente = ms => Math.abs(Date.now() - ms) < 5000;
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

test('cerrar desde la página apunta cuándo; reabrir lo quita y deshacer lo devuelve', () => {
  nota('A', 'active'); const antes = lee('A'), { prev } = update({ file: 'A.md', set: { status: 'done' }, expect: { status: 'active' } });
  ok.match(lee('A'), SELLO); ok.ok(reciente(de('A').cierre)); ok.equal(de('A').aprox, false); ok.deepEqual(prev, { status: 'active', cerrada: '', toca_desde: '' });
  update({ file: 'A.md', set: prev }); ok.equal(lee('A'), antes);
  update({ file: 'A.md', set: { status: 'done', cerrada: '2026-01-02T03:04:05' } }); const cerrada = lee('A'), r = update({ file: 'A.md', set: { status: 'active' } });
  ok.doesNotMatch(lee('A'), /cerrada/); ok.equal(de('A').cierre, 0); update({ file: 'A.md', set: r.prev }); ok.equal(lee('A'), cerrada);
});
test('cambiar otra cosa de una hecha no mueve su fecha', () => {
  nota('A', 'done', 'cerrada: "2026-01-02T03:04:05"\n'); update({ file: 'A.md', set: { next: 'Otra', status: 'done' } }); ok.match(lee('A'), /cerrada: "2026-01-02T03:04:05"/); ok.equal(de('A').cierre, +new Date('2026-01-02T03:04:05'));
});
test('con tarea.js pasa lo mismo, también desde el equipo', () => {
  nota('A', 'active', 'ia: Claude\nequipo: Cursor\n'); tarea('soltar', 'Claude', 'A', '--status', 'done'); ok.match(lee('A'), SELLO);
  tarea('empezar', 'Claude', 'A'); ok.match(lee('A'), /status: active/); ok.doesNotMatch(lee('A'), /cerrada/);
  tarea('soltar', 'Cursor', 'A', '--status', 'done'); ok.match(lee('A'), SELLO);
});
test('una tarea que nace hecha también tiene fecha', () => { create({ title: 'A', set: { status: 'done' } }); ok.match(lee('A'), SELLO); create({ title: 'B' }); ok.doesNotMatch(lee('B'), /cerrada/); });
test('sin fecha vale la del último cambio, y leerla no toca la nota', () => {
  nota('A', 'done'); vieja('A'); const antes = lee('A'); ok.equal(de('A').cierre, +new Date('2026-03-04T05:06:07')); ok.equal(de('A').aprox, true); ok.equal(de('A').cerrada, ''); ok.equal(lee('A'), antes);
  nota('B', 'done', 'cerrada: ayer\n'); vieja('B'); ok.equal(de('B').aprox, true); nota('C', 'done', 'cerrada: 2026-01-02\n'); ok.equal(new Date(de('C').cierre).getDate(), 2); ok.equal(de('C').aprox, false);
});
test('escribir en una hecha sin fecha no la hace parecer recién cerrada', () => {
  const T0 = +new Date('2026-03-04T05:06:07'), igual = t => { ok.equal(de(t).cierre, T0); ok.equal(de(t).aprox, true); };
  nota('A', 'done'); vieja('A'); update({ file: 'A.md', set: { priority: 'high' } }); igual('A'); ok.match(lee('A'), /cerrada: "~2026-03-04T05:06:07"/);
  nota('B', 'done'); vieja('B'); S.text({ file: 'B.md', add: 'Una línea' }); igual('B');
  nota('C', 'done'); vieja('C'); nota('Cita', 'done', '', '[[C]]\n'); vieja('Cita'); renombrar({ file: 'C.md', title: 'D' }); igual('D'); igual('Cita');
  nota('E', 'done'); vieja('E'); const { prev } = update({ file: 'E.md', set: { status: 'active' } }); update({ file: 'E.md', set: prev }); igual('E');
  nota('F', 'done', 'pregunta: "¿Eh?"\n'); vieja('F'); S.contestada({ file: 'F.md', pregunta: '¿Eh?', linea: 'Sí' }); igual('F');
});
test('en una nota CRLF solo cambia lo que cambia', () => {
  const txt = '\uFEFF---\r\ntype: task\r\nid: a1b2c3d4\r\nstatus: active\r\ntags: [a,  b]\r\nnext: "Ver: esto"\r\n---\r\n# A\r\n\r\n- [x] Uno  \r\n\tdos\n\r\n'; fs.writeFileSync(f('A'), txt);
  update({ file: 'A.md', set: { status: 'done' } }); const s = /cerrada: "[^"]+"\r\n/.exec(lee('A'))[0]; ok.equal(lee('A'), txt.replace('status: active', 'status: done').replace('esto"\r\n', 'esto"\r\n' + s)); update({ file: 'A.md', set: { status: 'active' } }); ok.equal(lee('A'), txt);
});
test('una copia nace sin fecha de cierre', () => { nota('A', 'done', 'cerrada: "2026-01-02T03:04:05"\n'); duplicar({ file: 'A.md' }); ok.match(lee('A (2)'), /status: active/); ok.doesNotMatch(lee('A (2)'), /cerrada/); });
test('una fecha que no lo es no se escribe', () => { nota('A', 'done'); ok.throws(() => update({ file: 'A.md', set: { cerrada: 'ayer' } }), e => e.code === 400); });
test('archivar deja la tarea hecha y en su sitio; desarchivar la deja como estaba', () => {
  const txt = '---\r\ntype: task\r\nid: a1b2c3d4\r\nstatus: done\r\nnext: "Ver: esto"\r\ncerrada: "2026-01-02T03:04:05"\r\n---\r\n# A\r\nTexto\n'; fs.writeFileSync(f('A'), txt);
  const { prev } = update({ file: 'A.md', set: { archivada: '1' }, expect: { archivada: '' } }), s = /archivada: "\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d"\r\n/.exec(lee('A'))[0]; ok.equal(lee('A'), txt.replace('05"\r\n', '05"\r\n' + s)); ok.ok(de('A').archivada);
  update({ file: 'A.md', set: prev }); ok.equal(lee('A'), txt);
});
test('una archivada que vuelve a estar activa sale del archivo, la mueva quien la mueva', () => {
  const ARCH = 'cerrada: "2026-01-02T03:04:05"\narchivada: "2026-02-02T03:04:05"\n', fuera = () => ok.doesNotMatch(lee('A'), /cerrada|archivada/);
  nota('A', 'done', ARCH); const antes = lee('A'), { prev } = update({ file: 'A.md', set: { status: 'waiting' } }); fuera(); update({ file: 'A.md', set: prev }); ok.equal(lee('A').split('\n').sort().join(), antes.split('\n').sort().join());
  nota('A', 'done', ARCH); tarea('empezar', 'Claude', 'A'); ok.match(lee('A'), /status: active/); fuera();
  nota('A', 'done', ARCH + 'ia: Claude\nequipo: Cursor\n'); tarea('empezar', 'Cursor', 'A'); ok.match(lee('A'), /status: active/); fuera();
  nota('A', 'active', ARCH); update({ file: 'A.md', set: { status: 'done' } }); ok.doesNotMatch(lee('A'), /archivada/); ok.match(lee('A'), SELLO);
});
test('solo se archiva lo hecho', () => { nota('A', 'active'); update({ file: 'A.md', set: { archivada: '1' } }); ok.doesNotMatch(lee('A'), /archivada/); ok.throws(() => update({ file: 'A.md', set: { archivada: 'sí' } }), e => e.code === 400); });
test('varias de golpe: solo las hechas, y deshacer quita solo las de esa vez', () => {
  nota('A', 'done', 'cerrada: "2026-01-02T03:04:05"\n'); nota('B', 'done'); vieja('B'); nota('C', 'active'); nota('D', 'done', 'archivada: "2026-02-02T03:04:05"\n'); const a = lee('A'), c = lee('C'), d = lee('D');
  const r = archivar({ files: ['A.md', 'B.md', 'C.md', 'D.md', 'No está.md'] }); ok.deepEqual(r.files, ['A.md', 'B.md']); ok.equal(r.sin, 1); ok.equal(lee('C'), c); ok.equal(lee('D'), d); ok.equal(de('A').archivada, de('B').archivada); ok.equal(de('B').cierre, +new Date('2026-03-04T05:06:07'));
  renombrar({ file: 'B.md', title: 'B2' }); nota('E', 'done', 'archivada: "2026-02-02T03:04:05"\n'); const u = archivar({ files: [...r.files, 'E.md'], quita: r.sello }); ok.deepEqual(u.files, ['A.md', 'B.md']); ok.equal(lee('A'), a); ok.doesNotMatch(lee('B2'), /archivada/); ok.match(lee('E'), /archivada/);
  ok.throws(() => archivar({ files: 'A.md' }), e => e.code === 400);
});
test('una copia no nace archivada', () => { nota('A', 'done', 'archivada: "2026-02-02T03:04:05"\n'); duplicar({ file: 'A.md' }); ok.doesNotMatch(lee('A (2)'), /archivada/); });
