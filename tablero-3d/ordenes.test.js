// node --test : «tarea.js ordenes»: todas o ninguna, con las mismas reglas que sueltas, y si algo falla a medias lo dice exacto.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), C = path.join(D, 'config.json'), f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8');
const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: C }, hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const nota = (t, mas = '') => fs.writeFileSync(f(t), `---\ntype: task\nid: ${t.toLowerCase().padEnd(8, 'x')}\nstatus: active\ntoca: Me\npriority: medium\n${mas}---\n# ${t}\n`);
// La escritura número N de una nota falla, como con el disco lleno
const falla = path.join(D, 'falla.js'); fs.writeFileSync(falla, "const fs=require('fs'),w=fs.writeFileSync;let n=0;fs.writeFileSync=(p,...a)=>{if(/\\.tmp-tablero$/.test(p)&&++n===+process.env.FALLA)throw Error('disco lleno');return w(p,...a)}");
const corre = (l, { args = [], ia = 'Claude', n } = {}) => spawnSync(process.execPath, [...(n ? ['-r', falla] : []), path.join(__dirname, 'tarea.js'), 'ordenes', ia, ...args], { env: { ...env, FALLA: n || 0 }, encoding: 'utf8', input: typeof l === 'string' || Buffer.isBuffer(l) ? l : JSON.stringify(l) });
const json = (l, o = {}) => { const r = corre(l, { ...o, args: ['--json', ...(o.args || [])] }), j = JSON.parse(r.stdout); ok.equal(r.status, j.ok ? 0 : 1); return j; };
// Todo lo que hay en el disco, para ver que no ha cambiado nada
const todo = () => fs.readdirSync(D, { recursive: true }).sort().map(n => { const p = path.join(D, n), s = fs.statSync(p); return [n, s.isFile() ? fs.readFileSync(p, 'utf8') : '', s.isFile() && s.mtimeMs]; });
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); fs.writeFileSync(C, '{}'); for (const n of ['permisos.json', '.respaldo']) fs.rmSync(path.join(D, n), { recursive: true, force: true }); });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('varias tareas de una vez, y una orden cuenta con las de antes', () => {
  nota('Una'); const r = corre([{ orden: 'empezar', tarea: 'id:unaxxxxx', next: 'Con «ñ» y "comillas"' }, { orden: 'nueva', tarea: 'Recién nacida', priority: 'high' }, { orden: 'preguntar', tarea: 'recién nacida', pregunta: '¿Sigo?', recomendada: 'Sí', otras: ['No', 'Luego'] }, { orden: 'soltar', tarea: 'Una', status: 'done', nota: 'Probado', next: '' }]);
  ok.equal(r.stderr, ''); ok.equal(r.status, 0); ok.match(r.stdout, /^1\. firmada: Una\n2\. creada: Recién nacida\.md\n3\. pregunta en: Recién nacida\n {3}Si te contesta.*\n4\. soltada: Una\n$/);
  ok.match(lee('Una'), /status: done/); ok.match(lee('Una'), /^next:$/m); ok.match(lee('Una'), /Cierre: Probado/); ok.match(lee('Recién nacida'), /respuestas: "Sí \(recomendada\) \| No \| Luego"/);
});
test('de un archivo, con BOM, y con el bot de la línea de órdenes para todas', () => {
  const l = path.join(D, 'lista.json'); fs.writeFileSync(l, '\uFEFF' + JSON.stringify([{ orden: 'nueva', tarea: 'A', puente: 'Claude' }, { orden: 'nueva', tarea: 'B', bot: 'Otro' }]));
  const j = json('', { ia: 'Grok', args: [l, '--bot', 'Bot Uno'] }); ok.deepEqual(j.hechas.map(x => [x.n, x.orden, x.tarea.title, x.tarea.ia_bot, x.tarea.puente]), [[1, 'nueva', 'A', 'Bot Uno', 'Claude'], [2, 'nueva', 'B', 'Otro', '']]); fs.rmSync(l);
});
test('si una no vale no se escribe nada, con las mismas reglas y permisos que sueltas', () => {
  nota('Una'); nota('Ajena', `ia: Cursor\nia_desde: ${hoy}\n`); nota('Repetida', 'permanente: 1\nrepite: weekdays\nweekdays: 1\nproxima: 2026-01-05\n'); nota('Con pregunta', `pregunta: ¿Eh?\npregunta_de: Cursor@${hoy}\n`); nota('Gemela', 'raro: 1\n'); fs.writeFileSync(f('Gemela dos'), lee('Gemela'));
  json([{ orden: 'empezar', tarea: 'Una' }]); const bien = { orden: 'soltar', tarea: 'Una', next: 'No debe quedar' }, antes = todo();
  for (const [x, por] of [[{ orden: 'empezar', tarea: 'Ajena' }, /la tiene Cursor/], [{ orden: 'soltar', tarea: 'Repetida', status: 'done' }, /permanente no pasa/], [{ orden: 'preguntar', tarea: 'Con pregunta', pregunta: '¿Y?' }, /sin contestar de Cursor/], [{ orden: 'soltar', tarea: 'Una', status: 'raro' }, /Valor no válido/], [{ orden: 'nueva', tarea: 'Una' }, /Ya hay una tarea/], [{ orden: 'hecha', tarea: 'Una' }, /no es permanente/], [{ orden: 'empezar', tarea: 'id:gemelaxx' }, /2 notas con id:gemelaxx.*Gemela dos/], [{ orden: 'empezar', tarea: 'Nadie' }, /no existe/], [{ orden: 'empezar', tarea: 'Una', puente: 'Claude' }, /--puente/]]) {
    const j = json([bien, x]); ok.equal(j.ok, false); ok.match(j.error, por); ok.match(j.error, /No se ha escrito nada$/); ok.deepEqual(j.hechas, []); ok.equal(j.fallo.n, 2); ok.deepEqual(j.sin_hacer.map(x => x.n), [1, 2]); ok.deepEqual(todo(), antes, x.tarea);
  }
  ok.equal(json([{ orden: 'nueva', tarea: 'Doble' }, { orden: 'nueva', tarea: 'Doble' }]).fallo.n, 2); ok.deepEqual(todo(), antes);
  fs.writeFileSync(path.join(D, 'permisos.json'), JSON.stringify({ [T]: { Claude: false } })); ok.match(json([bien, { orden: 'nueva', tarea: 'Vetada' }]).error, /no puede crear tareas/); ok.match(lee('Una'), /ia: Claude/); ok.ok(!fs.existsSync(f('Vetada')));
});
test('una lista mal escrita lo dice antes de mirar ninguna nota', () => {
  const x = { orden: 'empezar', tarea: 'A' }, antes = todo();
  for (const [l, por] of [['', /no es JSON/], ['{', /no es JSON/], ['{}', /tiene que ser \[/], [[], /tiene que ser \[/], [Buffer.from([0xff, 0xfe, 0x5b, 0]), /UTF-8/], [Array(51).fill(x), /son 51 órdenes y caben 50/], [[1], /orden 1: tiene que ser un objeto/], [[x, { orden: 'soltar' }], /orden 2: falta «tarea»/], [[{ ...x, estado: 'done' }], /«estado» no es de «empezar»/], [[{ ...x, next: null }], /«next» tiene que ser texto/], [[{ orden: 'soltar', tarea: 'A', prueba: 'no' }], /«prueba» es true o false/], ...['lista', 'respuestas', 'ordenes', 'toString', undefined].map(orden => [[{ orden, tarea: 'A' }], /no puede ir en una lista/])]) ok.match(json(l).error, por);
  ok.match(json('', { args: [path.join(D, 'no-esta.json')] }).error, /no puedo leer/); ok.deepEqual(todo(), antes);
});
test('si una escritura falla, para ahí y dice qué quedó hecho', () => {
  for (const n of ['A', 'B', 'C']) nota(n); const l = ['A', 'B', 'C'].map(tarea => ({ orden: 'empezar', tarea })); let j = json(l, { n: 2 });
  ok.match(j.error, /^orden 2 de 3, empezar «B»: disco lleno\. Hechas: 1\. Sin hacer: 2, 3$/); ok.deepEqual([j.hechas.map(x => x.n), j.fallo.n, j.fallo.a_medias, j.sin_hacer.map(x => x.n)], [[1], 2, false, [2, 3]]); ok.match(lee('A'), /ia: Claude/); ok.doesNotMatch(lee('B') + lee('C'), /ia:/);
  j = json([{ orden: 'soltar', tarea: 'A', nota: 'Fin' }, { orden: 'empezar', tarea: 'B' }], { n: 2 }); ok.match(j.error, /La 1 está a medias: soltada, pero sin su nota\. Hechas: ninguna\. Sin hacer: 2$/); ok.equal(j.fallo.a_medias, true); ok.doesNotMatch(lee('A'), /ia:|Fin/);
  const r = corre(l, { n: 2 }); ok.equal(r.stdout, '1. firmada: A\n'); ok.match(r.stderr, /^ERROR: orden 2 de 3/);
});
