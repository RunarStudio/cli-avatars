// node --test : cambiar el nombre de una tarea y duplicarla sin perder ni pisar nada. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'), REG = path.join(D, 'registro.md');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, JSON.stringify({ chatRegisterPath: REG }));
const { renombrar, duplicar, descopiar, update, state } = require('./server.js');
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8'), hay = () => fs.readdirSync(T).sort();
const nota = (t, mas = '', cuerpo = `# ${t}\n\nTexto.\n`) => fs.writeFileSync(f(t), `---\ntype: task\nid: a1b2c3d4\nstatus: active\ntoca: Me\npriority: medium\nnext: Algo\n${mas}---\n${cuerpo}`);
const tarea = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); return { c: r.status, s: r.stdout + r.stderr }; };
const falla = (fn, code) => ok.throws(fn, e => e.code === code);
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); fs.rmSync(REG, { force: true }); });

test('una IA que firmó con el nombre de antes la sigue encontrando', () => {
  nota('Montar pagos'); ok.equal(tarea('empezar', 'Claude', 'Montar pagos').c, 0);
  renombrar({ file: 'Montar pagos.md', title: 'Cobrar en la web' });
  const p = tarea('preguntar', 'Claude', 'Montar pagos', '¿Azul?'); ok.equal(p.c, 0, p.s); ok.match(p.s, /se llama ahora «Cobrar en la web»/); ok.match(lee('Cobrar en la web'), /pregunta: "¿Azul\?"/);
  const s = tarea('soltar', 'Claude', 'montar PAGOS', '--status', 'waiting'); ok.equal(s.c, 0, s.s); ok.match(lee('Cobrar en la web'), /status: waiting/); ok.doesNotMatch(lee('Cobrar en la web'), /\nia:/);
  ok.deepEqual(hay(), ['Cobrar en la web.md']);
});
test('el nombre de antes va por delante de un parecido, y detrás de una tarea que se llame así', () => {
  nota('Pagos'); nota('Pagos aplazados'); renombrar({ file: 'Pagos.md', title: 'Cobros' });
  ok.equal(tarea('empezar', 'Claude', 'Pagos').c, 0); ok.match(lee('Cobros'), /ia: Claude/); ok.doesNotMatch(lee('Pagos aplazados'), /ia: Claude/);
  nota('Pagos'); ok.equal(tarea('empezar', 'Cursor', 'Pagos').c, 0); ok.match(lee('Pagos'), /ia: Cursor/);
  update({ file: 'Pagos.md', set: { next: 'De la nueva' } }); ok.match(lee('Pagos'), /De la nueva/); ok.doesNotMatch(lee('Cobros'), /De la nueva/);
});
test('un trozo que vale para dos, contando los nombres de antes, no elige', () => {
  nota('Rediseño web'); nota('Pagos web'); renombrar({ file: 'Pagos web.md', title: 'Cobros' });
  const r = tarea('empezar', 'Claude', 'web'); ok.equal(r.c, 1); ok.match(r.s, /hay varias/);
});
test('dos cambios seguidos, y volver al primero', () => {
  nota('A'); renombrar({ file: 'A.md', title: 'B' }); renombrar({ file: 'B.md', title: 'C' }); ok.match(lee('C'), /antes: "A \| B"/); ok.match(lee('C'), /^# C$/m);
  for (const n of ['A', 'B', 'C']) ok.equal(tarea('empezar', 'Claude', n).c, 0, n);
  update({ file: 'A.md', set: { next: 'Desde otra pestaña' } }); ok.match(lee('C'), /Desde otra pestaña/);
  renombrar({ file: 'C.md', title: 'A' }); ok.deepEqual(hay(), ['A.md']); ok.match(lee('A'), /antes: "B \| C"/);
});
test('un nombre ocupado se rechaza y no cambia nada, tampoco si solo difiere en mayúsculas', () => {
  nota('Uno'); nota('Dos', '', '# Dos\nLo de Dos\n'); const a = lee('Uno'), b = lee('Dos');
  for (const t of ['Dos', 'DOS', 'Dos.', ' dos? ']) falla(() => renombrar({ file: 'Uno.md', title: t }), 409);
  ok.equal(lee('Uno'), a); ok.equal(lee('Dos'), b); ok.deepEqual(hay(), ['Dos.md', 'Uno.md']);
});
test('solo mayúsculas', () => { nota('revisar pr'); renombrar({ file: 'revisar pr.md', title: 'Revisar PR' }); ok.deepEqual(hay(), ['Revisar PR.md']); ok.match(lee('Revisar PR'), /^# Revisar PR$/m); update({ file: 'revisar pr.md', set: { next: 'Vale' } }); ok.match(lee('Revisar PR'), /next: Vale/); });
test('limpia lo que no cabe en un nombre de archivo', () => {
  nota('X'); ok.equal(renombrar({ file: 'X.md', title: ' ../../etc: ¿"Qué" <pasa>|? #1 [[y]]... ' }).file, '.. .. etc ¿ Qué pasa 1 y.md');
  falla(() => renombrar({ file: hay()[0], title: ' ?? ' }), 400); ok.equal(renombrar({ file: hay()[0], title: 'n'.repeat(300) }).file.length, 113);
  falla(() => renombrar({ file: '../registro.md', title: 'Z' }), 404); falla(() => renombrar({ file: 'No está.md', title: 'Z' }), 404);
});
test('una nota CRLF queda igual byte a byte, salvo su nombre', () => {
  const txt = '\uFEFF---\r\ntype: task\r\nid: a1b2c3d4\r\nstatus: active\r\ntoca: Me\r\ntags: [a,  b]\r\nnext: "Ver: esto"\r\n---\r\n# Vieja\r\n\r\n- [x] Uno  \r\n\tdos\n\r\n# Vieja\r\nVieja no es un título aquí\r\n\r\n\r\n';
  fs.writeFileSync(f('Vieja'), txt); renombrar({ file: 'Vieja.md', title: 'Nueva $& $1' });
  ok.equal(lee('Nueva $& $1'), txt.replace('"Ver: esto"\r\n', () => '"Ver: esto"\r\nantes: Vieja\r\n').replace('# Vieja', () => '# Nueva $& $1'));
});
test('un título propio de la nota no se toca', () => { nota('Y', '', '# Otro título\n'); renombrar({ file: 'Y.md', title: 'Z' }); ok.match(lee('Z'), /^# Otro título$/m); });
test('los enlaces de las otras notas la siguen; lo demás, igual', () => {
  nota('Vieja'); const txt = '---\r\ntype: task\r\nid: a1b2c3d4\r\nnext: "ver [[Vieja]]"\r\n---\r\n[[Vieja]] [[Vieja|esa]] ![[Vieja#Pasos]] [[Vieja.md]] [[Vieja casa]] Vieja\r\n'; fs.writeFileSync(f('Otra'), txt); nota('Sin enlaces'); const m = fs.statSync(f('Sin enlaces')).mtimeMs;
  ok.equal(renombrar({ file: 'Vieja.md', title: "L'altra $&" }).enlaces, 1);
  ok.equal(lee('Otra'), txt.replace(/\[\[Vieja(?! casa)/g, () => "[[L'altra $&")); ok.equal(fs.statSync(f('Sin enlaces')).mtimeMs, m);
});
test('con comillas simples en la cabecera, un apóstrofo no la rompe', () => { nota('Vieja'); fs.writeFileSync(f('Otra'), "---\ntype: task\nid: a1b2c3d4\nnext: 'ver [[Vieja]]'\n---\n[[Vieja]]\n"); renombrar({ file: 'Vieja.md', title: "L'altra" }); ok.equal(lee('Otra'), "---\ntype: task\nid: a1b2c3d4\nnext: 'ver [[Vieja]]'\n---\n[[L'altra]]\n"); });
test('lo que no es UTF-8 no se reescribe', () => {
  nota('Vieja'); const raro = Buffer.concat([Buffer.from('[[Vieja]] '), Buffer.from([0xe9, 0x0a])]); fs.writeFileSync(f('Latina'), raro); const r = renombrar({ file: 'Vieja.md', title: 'Nueva' }); ok.equal(r.enlaces, 0); ok.equal(r.sin, 1); ok.deepEqual(fs.readFileSync(f('Latina')), raro);
  fs.writeFileSync(f('Mala'), Buffer.concat([Buffer.from(lee('Nueva')), Buffer.from([0xe9])])); const b = fs.readFileSync(f('Mala')); falla(() => renombrar({ file: 'Mala.md', title: 'Buena' }), 422); ok.deepEqual(fs.readFileSync(f('Mala')), b);
});
test('si un paso falla a medias, la nota sigue entera y no queda otra', t => {
  nota('Vieja', '', '# Vieja\nTodo\n'); const antes = lee('Vieja'), err = c => Object.assign(Error(c), { code: c }), bien = () => { t.mock.restoreAll(); ok.deepEqual(hay(), ['Vieja.md']); ok.equal(lee('Vieja'), antes); };
  t.mock.method(fs, 'unlinkSync', () => { throw err('EBUSY'); }); falla(() => renombrar({ file: 'Vieja.md', title: 'Nueva' }), 423); bien();
  const w = fs.writeFileSync; t.mock.method(fs, 'writeFileSync', (p, x, o) => { w(p, String(x).slice(0, 9), o); throw err('ENOSPC'); }); ok.throws(() => renombrar({ file: 'Vieja.md', title: 'Nueva' }), /ENOSPC/); bien();
  const l = fs.readFileSync; let n = 0; t.mock.method(fs, 'readFileSync', (p, o) => { if (p === f('Vieja') && ++n === 2) return o ? 'otra cosa' : Buffer.from('otra cosa'); return l(p, o); }); falla(() => renombrar({ file: 'Vieja.md', title: 'Nueva' }), 409); bien();
  const r = fs.renameSync; t.mock.method(fs, 'renameSync', (a, b) => { if (a === f('Vieja')) throw err('EPERM'); r(a, b); }); falla(() => renombrar({ file: 'Vieja.md', title: 'VIEJA' }), 423); bien();
});
test('el registro de chats vale con el nombre de antes, salvo que otra tarea se llame así', () => {
  const S = path.join(D, 'Claude', 'claude-code-sessions'); fs.mkdirSync(S, { recursive: true }); fs.writeFileSync(path.join(S, 'local_00000001-aaaa.json'), JSON.stringify({ sessionId: 'local_00000001-aaaa', title: 'Chat de pagos', lastActivityAt: 1 }));
  fs.writeFileSync(REG, '| Tarea | Chat |\n|---|---|\n| [[Vieja]] | Chat de pagos |\n'); const chat = t => state().tasks.find(x => x.title === t).chat?.title; nota('Vieja'); ok.equal(chat('Vieja'), 'Chat de pagos');
  const reg = fs.readFileSync(REG, 'utf8'); renombrar({ file: 'Vieja.md', title: 'Nueva' }); ok.equal(chat('Nueva'), 'Chat de pagos'); ok.equal(fs.readFileSync(REG, 'utf8'), reg); nota('Vieja'); ok.equal(chat('Nueva'), undefined); ok.equal(chat('Vieja'), 'Chat de pagos');
});
test('duplicar deja la original igual y copia solo el encargo', () => {
  const txt = '---\r\ntype: task\r\nid: a1b2c3d4\r\nstatus: done\r\ntoca: Claude\r\npriority: high\r\narea: "Web"\r\nnext: "Paso: ' + 'n'.repeat(700) + '"\r\ndue: 2026-01-02\r\ncreated: 2025-01-01\r\nia: Claude\r\nia_desde: 2026-12-25T10:00\r\nia_bot: X\r\npuente: Claude\r\nchat: local_00000001-aaaa\r\nequipo: Cursor\r\nrefs: PR:1\r\narchivos: a.md\r\npregunta: "¿Eh?"\r\nrespuestas: Sí\r\npregunta_de: Claude\r\nantes: Antigua\r\n---\r\n# Informe\r\n\r\nTexto con [x] suelto.\r\n\r\n- [x] Uno\r\n  1. [X] Dos\r\n- [ ] Tres\r\n- Chat: local_00000001-aaaa\r\n\r\n- 24/12 07:46: Hecho esto\r\n  y aquello\r\n- 25/12 07:46: Y lo otro\r\n';
  fs.writeFileSync(f('Informe'), txt); const r = duplicar({ file: 'Informe.md' }), c = lee('Informe (2)'); ok.equal(r.file, 'Informe (2).md'); ok.equal(lee('Informe'), txt);
  const hoy = /created: (\S+)/.exec(c)[1]; ok.notEqual(hoy, '2025-01-01'); const hora = /creada_hora: "(\d\d:\d\d)"/.exec(c)[1], id = /\nid: (\w{8})\r/.exec(c)[1]; ok.notEqual(id, 'a1b2c3d4');
  ok.equal(c, '---\r\ntype: task\r\nid: ' + id + '\r\nstatus: active\r\ntoca: Me\r\npriority: high\r\narea: "Web"\r\nnext: "Paso: ' + 'n'.repeat(700) + `"\r\ndue:\r\ncreated: ${hoy}\r\ncreada_por: Me\r\ncreada_hora: "${hora}"\r\n---\r\n# Informe (2)\r\n\r\nTexto con [x] suelto.\r\n\r\n- [ ] Uno\r\n  1. [ ] Dos\r\n- [ ] Tres\r\n`);
});
test('cada copia busca un nombre libre, contando los de antes', () => {
  nota('Tarea'); ok.equal(duplicar({ file: 'Tarea.md' }).file, 'Tarea (2).md'); ok.equal(duplicar({ file: 'Tarea (2).md' }).file, 'Tarea (3).md');
  renombrar({ file: 'Tarea (3).md', title: 'Otra' }); ok.equal(duplicar({ file: 'Tarea.md' }).file, 'Tarea (4).md');
  nota('Plan (2026)'); ok.equal(duplicar({ file: 'Plan (2026).md' }).file, 'Plan (2026) (2).md'); const l = 'l'.repeat(110); nota(l); ok.equal(duplicar({ file: l + '.md' }).file, 'l'.repeat(106) + ' (2).md');
});
test('deshacer una copia la quita solo si nadie la ha tocado', () => {
  nota('Tarea'); const { file } = duplicar({ file: 'Tarea.md' }); renombrar({ file, title: 'Mía' }); renombrar({ file: 'Mía.md', title: 'Tarea (2)' }); descopiar({ file }); ok.deepEqual(hay(), ['Tarea.md']);
  duplicar({ file: 'Tarea.md' }); update({ file, set: { next: 'Mío' } }); falla(() => descopiar({ file }), 409); ok.match(lee('Tarea (2)'), /next: Mío/); falla(() => descopiar({ file: 'Tarea.md' }), 409); ok.deepEqual(hay(), ['Tarea (2).md', 'Tarea.md']);
});
