// node --test : tareas permanentes, los tres modos, racha, frontmatter, API y tarea.js. Carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn, spawnSync } = require('child_process');
const P = require('./permanentes.js');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const S = require('./server.js'), { update, create, state, parse, iteracion } = S;
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), de = t => state().tasks.find(x => x.title === t);
const nota = (t, mas = '') => fs.writeFileSync(f(t), `---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: Algo\n${mas}---\n# ${t}\n`);
const tarea = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); ok.equal(r.status, 0, r.stderr + r.stdout); return r.stdout; };
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

const HOY = '2026-12-28'; // lunes
test('weekdays: L·X·V, hoy, mañana y vencida', () => {
  const o = { permanente: '1', repite: 'weekdays', weekdays: '1,3,5', proxima: HOY };
  ok.equal(P.badge(o), 'L · X · V');
  ok.equal(P.cuando(o, HOY), 'Hoy');
  ok.equal(P.proximaDe({ ...o, iteraciones: [{ t: HOY + 'T10:00:00', por: 'Me' }] }, HOY, [{ t: HOY + 'T10:00:00', por: 'Me' }]), '2026-12-30');
  ok.equal(P.cuando({ ...o, proxima: '2026-12-29' }, HOY), 'Mañana');
  ok.equal(P.cuando({ ...o, proxima: '2026-12-27' }, HOY), 'Vencida hace 1 d');
  ok.equal(P.weekdaysTxt('L, X, V'), '1,3,5');
});
test('times_per_week: cuenta la semana de lunes a domingo y reprograma el lunes siguiente', () => {
  const o = { permanente: '1', repite: 'times_per_week', times_per_week: '3', proxima: '2027-01-03' };
  ok.equal(P.badge(o), '3×/sem');
  ok.equal(P.cuando(o, HOY), '0/3 esta semana');
  const una = P.completar(o, { por: 'Me', ahora: new Date(2026, 11, 28, 10, 0, 0) });
  ok.equal(una.veces, 1); ok.equal(una.racha, 1); ok.equal(P.hechasEnSemana(P.leeIter(una.set.iteraciones), HOY), 1);
  const dos = P.completar({ ...o, ...una.set }, { por: 'Claude', ahora: new Date(2026, 11, 29, 11, 0, 0) });
  const tres = P.completar({ ...o, ...dos.set }, { por: 'Me', ahora: new Date(2026, 11, 30, 12, 0, 0) });
  ok.equal(tres.veces, 3); ok.equal(tres.proxima, '2027-01-04');
  ok.equal(P.cuando({ ...o, ...tres.set }, '2026-12-30'), '3/3 esta semana');
});
test('every_n_days: la próxima es la última más N, y si se pasa se vence', () => {
  const o = { permanente: '1', repite: 'every_n_days', every_n_days: '4', proxima: HOY };
  ok.equal(P.badge(o), 'Cada 4 días');
  const r = P.completar(o, { por: 'Me', ahora: new Date(2026, 11, 28, 9, 0, 0) });
  ok.equal(r.proxima, '2027-01-01'); ok.equal(r.veces, 1); ok.equal(r.racha, 1);
  ok.equal(P.cuando({ ...o, proxima: '2026-12-26' }, HOY), 'Vencida hace 2 d');
});
test('la racha sube a tiempo y vuelve a 1 si llega tarde; el total siempre suma', () => {
  let o = { permanente: '1', repite: 'every_n_days', every_n_days: '2', proxima: '2026-12-28', racha: '0', veces: '0' };
  let r = P.completar(o, { ahora: new Date(2026, 11, 28, 8) }); ok.equal(r.racha, 1);
  r = P.completar({ ...o, ...r.set }, { ahora: new Date(2026, 11, 30, 8) }); ok.equal(r.racha, 2); ok.equal(r.veces, 2);
  r = P.completar({ ...o, ...r.set, proxima: '2026-12-31' }, { ahora: new Date(2027, 0, 3, 8) }); ok.equal(r.racha, 1); ok.equal(r.veces, 3);
});
test('completar no deja la permanente en done y no se puede dos veces el mismo día en weekdays', () => {
  const o = { permanente: '1', repite: 'weekdays', weekdays: '1,3,5', proxima: HOY, status: 'active' };
  const r = P.completar(o, { por: 'Me', nota: 'Hecho', ahora: new Date(2026, 11, 28, 10) });
  ok.equal(r.set.status, 'active'); ok.match(r.set.iteraciones, /Hecho/);
  ok.throws(() => P.completar({ ...o, ...r.set }, { ahora: new Date(2026, 11, 28, 18) }), e => e.code === 409);
});
test('frontmatter: ida y vuelta, notas viejas intactas y CRLF', () => {
  nota('Vieja'); const antes = lee('Vieja'); update({ file: 'Vieja.md', set: { next: 'Otro' } }); ok.match(lee('Vieja'), /next: Otro/); ok.doesNotMatch(lee('Vieja'), /permanente/);
  create({ title: 'Gym', set: { permanente: '1', repite: 'weekdays', weekdays: '1,3,5' } });
  const t = de('Gym'); ok.equal(t.permanente, '1'); ok.equal(t.perm.badge, 'L · X · V'); ok.ok(t.proxima);
  const txt = '\uFEFF---\r\ntype: task\r\nstatus: active\r\ntoca: Me\r\npermanente: 1\r\nrepite: every_n_days\r\nevery_n_days: 4\r\nproxima: 2026-12-28\r\n---\r\n# Agua\r\n';
  fs.writeFileSync(f('Agua'), txt); ok.equal(de('Agua').repite, 'every_n_days'); ok.equal(parse(lee('Agua')).o.every_n_days, '4');
});
test('update no deja pasar una permanente a Hecho; iteracion reprograma y deja historial', () => {
  create({ title: 'Gym', set: { permanente: '1', repite: 'weekdays', weekdays: '1,3,5' } });
  ok.throws(() => update({ file: 'Gym.md', set: { status: 'done' } }), e => e.code === 400);
  const r = iteracion({ file: 'Gym.md', nota: 'Series', por: 'Me' });
  ok.equal(de('Gym').status, 'active'); ok.equal(de('Gym').veces, '1'); ok.equal(de('Gym').iteraciones[0].nota, 'Series'); ok.ok(r.prev);
  update({ file: 'Gym.md', set: { permanente: '' } }); ok.equal(de('Gym').permanente, ''); ok.doesNotMatch(lee('Gym'), /permanente/);
});
test('tarea.js crea, configura, lista y marca una permanente', () => {
  const out = tarea('nueva', 'Claude', 'Correr', '--permanente', '--repite', 'times_per_week', '--times-per-week', '3');
  ok.match(out, /creada: Correr.md/);
  ok.match(tarea('lista'), /permanente: 3×\/sem/);
  tarea('hecha', 'Claude', 'Correr', '--nota', '5 km');
  ok.match(lee('Correr'), /5 km/); ok.match(lee('Correr'), /veces: 1/);
  tarea('permanente', 'Claude', 'Correr', '--repite', 'every_n_days', '--every-n-days', '4');
  ok.match(lee('Correr'), /every_n_days: 4/);
  const mal = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'soltar', 'Claude', 'Correr', '--status', 'done'], { env: process.env, encoding: 'utf8' });
  ok.equal(mal.status, 1); ok.match(mal.stderr, /permanente/);
});
test('la API /api/iteracion y /api/task escriben la permanente', async t => {
  create({ title: 'Leer', set: { permanente: '1', repite: 'every_n_days', every_n_days: '2' } });
  const port = await require('./puerto-libre.js').libre();
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', process.env.TABLERO_CONFIG], { env: process.env, stdio: 'pipe' });
  t.after(() => s.kill()); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (ruta, body) => new Promise((si, no) => { const q = http.request({ port, host: '127.0.0.1', method: 'POST', path: ruta, headers: { host: 'localhost:' + port, origin: 'http://localhost:' + port, 'content-type': 'application/json' } }, r => { let b = ''; r.on('data', x => b += x); r.on('end', () => si({ c: r.statusCode, j: JSON.parse(b) })); }); q.on('error', no); q.end(JSON.stringify(body)); });
  const a = await pide('/api/iteracion', { file: 'Leer.md', nota: 'Cap. 2' }); ok.equal(a.c, 200); ok.equal(a.j.veces, 1);
  const b = await pide('/api/task', { file: 'Leer.md', set: { status: 'done' } }); ok.equal(b.c, 400);
  const st = await new Promise((si, no) => http.get({ port, host: '127.0.0.1', path: '/api/state', headers: { host: 'localhost:' + port } }, r => { let b = ''; r.on('data', x => b += x); r.on('end', () => si(JSON.parse(b))); }).on('error', no));
  ok.equal(st.tasks.find(x => x.title === 'Leer').iteraciones[0].nota, 'Cap. 2');
});
