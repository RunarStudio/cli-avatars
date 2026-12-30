// node --test : qué cabecera está rota y cuál no, que un archivo a medio escribir no asuste, y que en una nota rota no se escribe.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-cab-')); process.env.HOME = process.env.USERPROFILE = D; process.env.TABLERO_TASKS_DIR = D; process.env.TABLERO_CONFIG = path.join(D, 'no.json');
const { mira, lee, crearVigia } = require('./cabecera.js'), s = require('./server.js');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const mal = (txt, linea, que) => { const m = mira(Buffer.from(txt)); ok.ok(m, 'tenía que avisar:\n' + txt); if (linea) ok.equal(m.linea, linea, m.que); if (que) ok.match(m.que, que); };
const bien = txt => ok.equal(mira(Buffer.from(txt)), null, txt);
const T = (h, c = '\n# T\n') => `---\ntype: task\n${h}\n---${c}`;

test('una nota corriente no avisa nunca', () => {
  for (const t of ['', '\n', '# Hola\n\ntype: task\n', 'texto\n---\ntype: task\n---\n', '---\n\nUna raya y texto\n', '---\n# Título\nstatus active\n', '```yaml\n---\ntype: task\n', '---\ntitle: "sin cerrar\ntags: [a\n---\n', '---\ntype: note\nstatus: "roto\nstatus: x\n---\n', '---\ntype: nota\nrelacionadas:\n  - type: task\n---\n', 'Nota: algo\n\ntype: task\n', '---\nstatus: draft\n---\n']) bien(t);
  ok.equal(mira(Buffer.from('caf\xe9 sin cabecera', 'latin1')), null);
});
test('lo que escribe el tablero no avisa', () => {
  const { file } = s.create({ title: 'Rara', set: { next: 'di "hola": \'ya\' #1 [x] C:\\dir \\', etiquetas: 'ui | año', refs: '' } }), f = path.join(D, file); ok.equal(lee(f).mal, undefined);
  s.update({ file, set: { pregunta: '¿A: o "B"?', respuestas: 'a: | "b"', toca: '@Ana', next: '"' } }); ok.equal(lee(f).mal, undefined); ok.equal(s.parse(fs.readFileSync(f, 'utf8')).o.next, '"');
});
test('YAML válido, aunque el tablero no lo lea entero, no está roto', () => {
  for (const h of ['', 'next: >\n  dos: líneas\n  status: x', 'next: |-\n\n  a\n  "b', 'next: "sigue\n  abajo"', "next: 'it''s'", 'next: "a \\"b\\" c"', 'next: "a" # nota', 'etiquetas:\n- a\n- "b, c"', 'etiquetas:\n  - a\n  # nota\n  - b', 'etiquetas: [a,\n  "b]"]', 'etiquetas: [a, b] # x', '# comentario\n\nnext: x', 'fecha límite: hoy', '"next": x', 'extra:\n  status: a\n  status2: b', 'next: a\n  sigue aquí', 'url: https://a.b/c:d', 'next: &a x\notra: *a', 'due:']) bien(T(h));
  bien(T('next: x').replace(/\n/g, '\r\n')); bien('\uFEFF' + T('')); bien('---  \ntype: task\nstatus: active\n--- \n# T');
});
test('lo que el tablero lee bien aunque otro no', () => { for (const h of ['next: Revisar: el pago', 'next: [ ] probar', 'toca:Me', 'next: @Ana mira']) bien(T(h)); });
test('la cabecera no se cierra', () => {
  mal('---\ntype: task\nstatus: active\n\n# Título\ntexto\n', 3, /cierra/); mal('---\ntype: task\nnext: a', 3, /cierra/); mal(T('status: active').replace('\n---\n', '\n----\n'), 4, /«---»/);
  mal('---\ntype: task\nstatus: active\n# Título\nUn párrafo\n\n---\nmás\n', 5, /Un párrafo/);
});
test('no empieza como debe', () => { mal('type: task\nstatus: active\n---\n# T', 1, /principio/); mal('\n' + T(''), 2, /primera/); mal('—\ntype: task\n—\n', 1, /«---»/); });
test('comillas rotas', () => {
  mal(T('next: "sin cerrar\ndue:'), 3, /next/); mal(T("next: 'sin cerrar\ntoca: 'Me'"), 3, /next/); mal(T('next: "dice "hola" ya"'), 3, /next/); mal(T("toca: Me\nnext: 'it's'"), 4, /next/); mal('---\ntype: "task\nstatus: active\n---\n', 2, /type/);
});
test('clave repetida, línea suelta, sangría y corchete', () => {
  mal(T('status: active\nnext: x\nstatus: done'), 5, /status/); mal(T('next: x\nuna frase suelta'), 4, /una frase/); mal(T('<<<<<<< HEAD\nnext: x\n=======\nnext: y\n>>>>>>> otra'), 3);
  mal(T('next: x\n status: done'), 4, /espacio/); mal(T('next: x\n- a'), 4); mal(T('etiquetas: [a, b\nnext: x'), 3, /\]/); mal(T('status active'), 3);
});
test('una tarea que el tablero no ve lo dice', () => { mal('---\ntype: task # mía\nstatus: active\n---\n', 2, /type: task/); mal('---\n  type: task\n  status: active\n---\n', 2, /type: task/); mal('---\ntype: Task\n---\n', 2, /type: task/); mal('---\nstatus: active\ntoca: Me\n---\n', 0, /type: task/); });
test('no está en UTF-8, o no hay permiso', () => {
  const m = mira(Buffer.from(T('next: revisión'), 'latin1')); ok.match(m.que, /UTF-8/); ok.equal(m.linea, 3); ok.match(mira(Buffer.from('\uFEFF' + T(''), 'utf16le')).que, /UTF-16/); bien(T('next: raro \uFFFD pero válido'));
  const f = path.join(D, 'cerrada.md'); fs.writeFileSync(f, T('')); fs.chmodSync(f, 0); if (process.getuid?.() !== 0 && process.platform !== 'win32') ok.match(lee(f).mal.que, /permiso/); fs.rmSync(f, { force: true });
  ok.deepEqual(lee(path.join(D, 'no existe.md')), {}); fs.mkdirSync(path.join(D, 'dir.md')); ok.deepEqual(lee(path.join(D, 'dir.md')), {}); fs.rmdirSync(path.join(D, 'dir.md'));
});
test('un archivo a medio escribir no avisa ni quita la tarea; si dura, sí', () => {
  let h = 0; const v = crearVigia(3000, () => h), buena = { txt: T('next: a') }, corte = { txt: '---\ntype: ta' }, rota = { txt: T('next: "a'), mal: { linea: 3, que: 'x' } };
  ok.deepEqual(v.pasa('a', buena, true), { txt: buena.txt }); ok.equal(v.pasa('a', corte, false).txt, buena.txt); h = 1000; ok.deepEqual(v.pasa('a', rota, true), { txt: buena.txt });
  h = 2000; v.pasa('a', buena, true); h = 9000; ok.equal(v.pasa('a', rota, true).mal, undefined); h = 13000; ok.equal(v.pasa('a', rota, true).mal, rota.mal); h = 14000; ok.deepEqual(v.pasa('a', buena, true), { txt: buena.txt });
  h = 20000; v.pasa('a', corte, false); h = 24000; ok.equal(v.pasa('a', corte, false).txt, corte.txt);
});
test('en una nota rota no se escribe nada', () => {
  const f = path.join(D, 'Rota.md'), pon = t => fs.writeFileSync(f, t), casos = [Buffer.from(T('status: active\nnext: "a\ndue:', '\n# Rota\n- [ ] a\n')), Buffer.from(T('status: active\nstatus: waiting')), Buffer.from(T('next: revisión'), 'latin1')];
  for (const b of casos) { pon(b); const p = '\n# Rota\n- [ ] a\n';
    for (const fn of [() => s.update({ file: 'Rota.md', set: { status: 'done' } }), () => s.text({ file: 'Rota.md', add: 'x' }), () => s.text({ file: 'Rota.md', old: p.slice(1), body: 'x' }), () => s.contestada({ file: 'Rota.md', pregunta: '', linea: 'x' }), () => s.renombrar({ file: 'Rota.md', title: 'Otra' }), () => s.duplicar({ file: 'Rota.md' })]) ok.throws(fn, e => e.code === 422);
    ok.ok(fs.readFileSync(f).equals(b)); }
  s.create({ title: 'Vieja' }); const con = T('next: "a\ndue:', '\n[[Vieja]]\n'); pon(con); ok.equal(s.renombrar({ file: 'Vieja.md', title: 'Nueva' }).sin, 1); ok.equal(fs.readFileSync(f, 'utf8'), con); fs.rmSync(f);
});
test('un campo en varias líneas no se pisa a medias', () => {
  const f = path.join(D, 'Larga.md'), t = T('id: a1b2c3d4\nstatus: active\nnext: >\n  una\n  dos'); fs.writeFileSync(f, t); ok.throws(() => s.update({ file: 'Larga.md', set: { next: 'x' } }), /varias líneas/); ok.equal(fs.readFileSync(f, 'utf8'), t);
  s.update({ file: 'Larga.md', set: { status: 'waiting' } }); ok.equal(fs.readFileSync(f, 'utf8'), t.replace('active', 'waiting')); fs.rmSync(f);
});
test('el estado trae las rotas y las demás tareas siguen', () => {
  fs.writeFileSync(path.join(D, 'Sin cerrar.md'), '---\ntype: task\nstatus: active\n# x\n'); s.create({ title: 'Sana' }); ok.deepEqual(s.state().rotas, []);
  const ahora = Date.now; Date.now = () => ahora() + 5000; try { const e = s.state(); ok.deepEqual(e.rotas.map(r => r.file), ['Sin cerrar.md']); ok.ok(e.tasks.some(t => t.title === 'Sana')); } finally { Date.now = ahora; }
});
