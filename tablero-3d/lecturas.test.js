// node --test : la última lectura y la última actividad de cada IA. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), F = path.join(D, 'lecturas.json');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
const { state, firma, update, stamp } = require('./server.js'), HORA = 36e5, hora = ms => stamp(new Date(Date.now() - ms)), ms = t => +new Date(t), de = ia => state().actividad[ia];
const nota = (t, o = {}) => fs.writeFileSync(path.join(T, t + '.md'), `---\ntype: task\nstatus: active\ntoca: Me\n${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}\n`).join('')}---\n# ${t}\n`);
const tarea = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }), reciente = t => ok.ok(Math.abs(Date.now() - t) < 2 * 6e4, t);
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.rmSync(F, { recursive: true, force: true }); fs.mkdirSync(T); });

test('«lista» con nombre apunta la lectura de esa IA; sin él, o con otro, sale la misma lista', () => {
  nota('A'); const antes = fs.readFileSync(path.join(T, 'A.md'), 'utf8'), sin = tarea('lista'), raro = tarea('lista', 'Pepe'); ok.equal(fs.existsSync(F), false); ok.match(sin.stdout, /^A \| /); ok.deepEqual([raro.stdout, raro.status], [sin.stdout, 0]);
  const con = tarea('lista', 'claude'); ok.deepEqual([con.stdout, con.stderr, con.status], [sin.stdout, '', 0]); reciente(de('Claude').leyo); ok.equal(de('Cursor').leyo, 0); ok.equal(de('Claude').hizo, 0);
  tarea('lista', 'Cursor'); reciente(de('Claude').leyo); reciente(de('Cursor').leyo); ok.equal(fs.readFileSync(path.join(T, 'A.md'), 'utf8'), antes); ok.deepEqual(fs.readdirSync(D).filter(f => /tmp/.test(f)), []);
});
test('otra carpeta de tareas tiene sus lecturas', () => { const o = path.join(D, 'otras'); tarea('lista', 'Grok', '--tasks', o); ok.ok(fs.existsSync(F)); ok.equal(de('Grok').leyo, 0); });
test('si no se puede escribir, o el archivo está roto, la lista sale igual', () => {
  nota('A'); fs.mkdirSync(F); let r = tarea('lista', 'Claude'); ok.deepEqual([r.status, r.stderr], [0, '']); ok.match(r.stdout, /^A/); ok.equal(de('Claude').leyo, 0); ok.deepEqual(fs.readdirSync(D).filter(f => /tmp/.test(f)), []);
  for (const x of ['{', 'null', '[]', '{"' + T + '":3}']) { fs.rmSync(F, { recursive: true, force: true }); fs.writeFileSync(F, x); ok.equal(de('Claude').leyo, 0); ok.equal(tarea('lista', 'Claude').status, 0); reciente(de('Claude').leyo); }
});
test('actividad: firmar, renovar, soltar y preguntar; no lo que hace el dueño', () => {
  const t = hora(3 * HORA), u = hora(2 * HORA), q = hora(HORA); nota('A', { ia: 'Claude', ia_desde: t }); ok.equal(de('Claude').hizo, ms(t));
  firma({ file: 'A.md', en: '', hora: ms(t), que: 'renovar' }); ok.equal(de('Claude').hizo, ms(t)); update({ file: 'A.md', set: { ia: '' } }); ok.equal(de('Claude').hizo, ms(t));
  nota('B', { equipo: 'Claude@' + u }); ok.equal(de('Claude').hizo, ms(u)); nota('C', { pregunta: '¿Sí?', pregunta_de: 'Claude@' + q }); ok.equal(de('Claude').hizo, ms(q)); ok.equal(de('Grok').hizo, 0);
  tarea('empezar', 'Cursor', 'C'); reciente(de('Cursor').hizo); nota('D', { ia: 'Grok', ia_desde: '2099-01-01T10:00' }); ok.equal(de('Grok').hizo, 0);
});
test('una ojeada: solo la unidad mayor, y «sin datos»', async () => { const { breve } = await import('./actividad.js'); ok.deepEqual([0, 1e12 - 1, 1e12 - 5 * 6e4, 1e12 - 3.9 * HORA, 1e12 - 51 * HORA].map(t => breve(t, 1e12)), ['sin datos', 'ahora', 'hace 5 min', 'hace 3 h', 'hace 2 días']); });
test('en un teléfono, en dos trozos cortos', async () => { const { corta } = await import('./actividad.js'); ok.deepEqual(corta({ hizo: 1e12 - 5 * 6e4, leyo: 1e12 - 2 * HORA }, 1e12), ['5 min', '· leyó 2 h']); ok.deepEqual(corta({}, 1e12), ['sin actividad', '· sin leer']); ok.deepEqual(corta({ hizo: 1e12, leyo: 1e12 }, 1e12), ['ahora', '· leyó ahora']); });
