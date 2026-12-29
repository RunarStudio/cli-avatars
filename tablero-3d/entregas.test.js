// node --test : una respuesta del móvil espera en la nota y se entrega una sola vez, a la IA o en el PC. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const S = require('./server.js'), { renombrar, duplicar, papelera, update, state, entregas: { guarda, cambia } } = S;
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), de = t => state().tasks.find(x => x.title === t), esperan = t => de(t).entregas.filter(e => !e.fin);
const nota = (t, mas = '', nl = '\n') => fs.writeFileSync(f(t), `---\ntype: task\nstatus: waiting\ntoca: Me\nnext: Algo\n${mas}---\n# ${t}\n\nTexto.\n`.replace(/\n/g, nl));
const orden = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); return { c: r.status, o: r.stdout, e: r.stderr }; };
const Q = 'pregunta: "¿Rojo o azul?"\nrespuestas: Rojo | Azul\npregunta_de: "Cursor@2026-12-25T10:00"\n', BOT = 'grok_1a2b3c4d5e';
const aCursor = (mas = {}) => ({ file: 'A.md', pregunta: '¿Rojo o azul?', q: '¿Rojo o azul?', de: 'Cursor', para: 'Cursor', ia: 'Cursor', l: 'Cursor', s: 'Azul', ...mas });
const aBot = (mas = {}) => ({ file: 'A.md', para: BOT, ia: 'Grok', l: 'Grok · Nora', bot: 'Nora', s: 'Sigue tú', ...mas });
const es = c => e => e.code === c;
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

test('guardar cierra la pregunta, deja su línea y espera con su IA, su pregunta y su hora', () => {
  for (const nl of ['\n', '\r\n']) {
    nota('A', Q, nl); guarda(aCursor({ s: 'Azul: "sí"\ny grande' })); const [e] = esperan('A'), t = de('A');
    ok.equal(t.duda, null); ok.deepEqual([e.ia, e.para, e.q, e.s, e.de], ['Cursor', 'Cursor', '¿Rojo o azul?', 'Azul: "sí"\ny grande', 'Cursor']); ok.ok(Math.abs(Date.now() - e.t) < 5000);
    ok.match(t.body.replace(/\r/g, ''), /- \d\d\/\d\d \d\d:\d\d: Cursor preguntó: «¿Rojo o azul\?» Respuesta, a Cursor, desde el móvil: Azul: "sí"\n  y grande\n$/); ok.equal(lee('A').includes('\r\n'), nl === '\r\n');
    ok.equal(require('./cabecera.js').mira(fs.readFileSync(f('A'))), null);
  }
});
test('la IA la recoge con tarea.js una sola vez, y el tablero dice quién y cuándo', () => {
  nota('A', Q); guarda(aCursor()); const r = orden('respuestas', 'Cursor'); ok.equal(r.c, 0, r.e); ok.match(r.o, /«A»/); ok.match(r.o, /¿Rojo o azul\?/); ok.match(r.o, /Azul/);
  const [e] = de('A').entregas; ok.deepEqual([e.fin.via, e.fin.por], ['ia', 'Cursor']); ok.ok(Math.abs(Date.now() - e.fin.t) < 9000); ok.deepEqual(esperan('A'), []);
  const otra = orden('respuestas', 'Cursor'); ok.equal(otra.c, 0); ok.doesNotMatch(otra.o, /Azul/); ok.throws(() => cambia({ file: 'A.md', ids: [e.id], que: 'abrir' }), es(409));
});
test('abierta en el PC, la IA ya no la recibe; si no salió, vuelve a esperar', () => {
  nota('A', Q); const { id } = guarda(aCursor()); cambia({ file: 'A.md', ids: [id], que: 'abrir' }); ok.equal(de('A').entregas[0].fin.via, 'pc'); ok.doesNotMatch(orden('respuestas', 'Cursor').o, /Azul/);
  ok.throws(() => cambia({ file: 'A.md', ids: [id], que: 'abrir' }), es(409)); cambia({ file: 'A.md', ids: [id], que: 'soltar' }); ok.equal(esperan('A').length, 1); ok.match(orden('respuestas', 'Cursor').o, /Azul/);
  ok.throws(() => cambia({ file: 'A.md', ids: [id], que: 'soltar' }), es(409)); // la que recogió una IA no vuelve
});
test('una segunda respuesta antes de recogerla: van las dos, en orden, y manda la última', () => {
  nota('A', Q); guarda(aCursor()); ok.throws(() => guarda(aCursor({ s: 'Rojo' })), es(409)); ok.equal(esperan('A').length, 1); // la misma pregunta, desde otro aparato
  guarda(aCursor({ pregunta: undefined, q: '', de: '', s: 'Mejor rojo' })); const { o } = orden('respuestas', 'Cursor'); ok.ok(o.indexOf('Azul') < o.indexOf('Mejor rojo')); ok.match(o, /la última/); ok.deepEqual(esperan('A'), []);
});
test('la de un bot es de ese bot', () => {
  nota('A'); guarda(aBot()); ok.match(lee('A'), /: Para Grok · Nora, desde el móvil: Sigue tú\n$/);
  for (const a of [[], ['--bot', 'Otro']]) { const r = orden('respuestas', 'Grok', ...a); ok.doesNotMatch(r.o, /Sigue tú/); ok.match(r.o, /--bot "Nora"/); } ok.equal(esperan('A').length, 1);
  ok.doesNotMatch(orden('respuestas', 'Cursor').o, /Nora|Sigue/); ok.match(orden('respuestas', 'Grok', 'A', '--bot', 'nora').o, /Sigue tú/); ok.equal(de('A').entregas[0].fin.por, 'Grok · Nora');
});
test('«lista» y «empezar» avisan, y no la dan por recogida', () => {
  nota('A', Q); guarda(aCursor()); nota('B'); const l = orden('lista', 'Cursor').o; ok.match(l, /respuestas Cursor "A"/); ok.doesNotMatch(l, /respuestas Cursor "B"/); ok.doesNotMatch(orden('lista', 'Claude').o, /respuestas/);
  ok.match(orden('empezar', 'Cursor', 'A').o, /respuestas Cursor "A"/); ok.equal(esperan('A').length, 1); ok.doesNotMatch(orden('empezar', 'Cursor', 'B').o, /respuestas/);
  update({ file: 'A.md', set: { status: 'done' } }); ok.match(orden('lista', 'Cursor').o, /respuestas Cursor "A"/); // cerrada, y sigue sin leerse
});
test('sigue a la tarea: renombrada, en la papelera y de vuelta. Una copia nace sin ella', () => {
  nota('A', Q); guarda(aCursor()); renombrar({ file: 'A.md', title: 'Nueva' }); duplicar({ file: 'Nueva.md' }); ok.deepEqual(de('Nueva (2)').entregas, []); ok.equal(esperan('Nueva').length, 1);
  const { id } = papelera.elimina({ file: 'Nueva.md' }); ok.doesNotMatch(orden('respuestas', 'Cursor').o, /Azul/); ok.equal(orden('respuestas', 'Cursor', 'Nueva').c, 1);
  papelera.restaura({ id }); ok.match(orden('respuestas', 'Cursor', 'A').o, /Azul/); // con el nombre de antes
});
test('quitarla devuelve la pregunta, si no hay ya otra', () => {
  nota('A', Q); let { id } = guarda(aCursor()); cambia({ file: 'A.md', ids: [id], que: 'quitar' }); let t = de('A'); ok.deepEqual([t.pregunta, t.respuestas, t.pregunta_de], ['¿Rojo o azul?', 'Rojo | Azul', 'Cursor@2026-12-25T10:00']); ok.deepEqual(t.entregas, []); ok.match(t.body, /quitada antes de que la recogiera Cursor/);
  ({ id } = guarda(aCursor())); update({ file: 'A.md', set: { pregunta: '¿Otra?', pregunta_de: 'Cursor' } }); cambia({ file: 'A.md', ids: [id], que: 'quitar' }); ok.equal(de('A').pregunta, '¿Otra?');
});
test('si el móvil repite el envío porque se cortó la conexión, se guarda una vez', () => {
  nota('A'); for (let i = 0; i < 2; i++) guarda(aBot({ id: 'movil-123' })); ok.equal(esperan('A').length, 1); nota('B', Q); for (let i = 0; i < 2; i++) guarda(aCursor({ file: 'B.md', id: 'movil-456' })); ok.equal(esperan('B').length, 1);
});
test('lo que no vale no toca la nota', () => {
  nota('A', Q); const antes = lee('A'); for (const m of [{ s: ' ' }, { s: 'x'.repeat(3001) }, { ia: 'Otra' }, { para: '../x' }]) ok.throws(() => guarda(aCursor(m)), es(400)); ok.throws(() => cambia({ file: 'A.md', ids: ['x'], que: 'abrir' }), es(409)); ok.throws(() => cambia({ file: 'A.md', ids: [], que: 'bailar' }), es(400)); ok.equal(lee('A'), antes);
  nota('B', 'entregas: roto\n'); ok.deepEqual(de('B').entregas, []); ok.throws(() => update({ file: 'A.md', set: { entregas: 'x' } }), es(400));
});
test('quedan las tres últimas entregadas, y ninguna que espere se pierde', t => {
  const ya = Date.now; t.after(() => { Date.now = ya; }); Date.now = () => 1.8e12; // en el mismo milisegundo
  nota('A'); const l = []; for (let i = 0; i < 6; i++) l.push(guarda(aBot({ s: 'n' + i })).id); for (const id of l.slice(0, 5)) cambia({ file: 'A.md', ids: [id], que: 'abrir' }); ok.deepEqual(de('A').entregas.map(e => e.s), ['n2', 'n3', 'n4', 'n5']);
});
