// node --test : las versiones de una nota al editarla, renombrarla y volver a una. Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas'); fs.mkdirSync(T);
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') }); fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const s = require('./server.js'), { versiones, volver, text, update, create, renombrar, duplicar, descopiar } = s;
const R = path.join(D, '.respaldo'), base = () => path.join(R, fs.readdirSync(R)[0], 'versiones'), lee = f => fs.readFileSync(path.join(T, f), 'utf8'), l = f => versiones.lista(f).l, cuerpo = f => s.parse(lee(f)).body;
const edita = (f, body) => text({ file: f, old: cuerpo(f).replace(/\r\n/g, '\n'), body }), archivos = f => { try { return fs.readdirSync(path.join(base(), f)).sort(); } catch { return []; } };
const otro = (f, g) => fs.writeFileSync(path.join(T, f), g(lee(f)));

test('editar tres veces: salen las de antes, con quién y cuándo, y se vuelve a cualquiera', () => {
  const f = create({ title: 'Compra' }).file; ok.deepEqual(l(f), []);
  edita(f, '# Compra\npan\n'); edita(f, '# Compra\npan\nleche\n'); edita(f, '# Compra\nnada\n'); update({ file: f, set: { next: 'ir', priority: 'high' } }, { ia: 'Claude', bot: '' });
  const v = l(f); ok.equal(v.length, 4); ok.deepEqual(v.map(x => x.quien), ['Me', 'Me', 'Me', 'Me']); ok.ok(v.every((x, i) => !i || x.t < v[i - 1].t)); ok.deepEqual(v[0].cambia, ['next', 'priority']); ok.deepEqual(v[1].cambia, ['body', 'next', 'priority']);
  const a = versiones.lista(f).ahora; ok.equal(a.quien, 'Claude'); const m = versiones.una(f, v[1].v); ok.equal(m.antes.body, '# Compra\npan\nleche\n'); ok.equal(m.ahora.body, '# Compra\nnada\n');
  const r = volver({ file: f, v: v[1].v, ahora: a.firma }); ok.equal(cuerpo(f), '# Compra\npan\nleche\n'); ok.deepEqual([s.parse(lee(f)).o.next, s.parse(lee(f)).o.priority], ['', 'medium']);
  ok.equal(l(f)[0].cambia.length, 3); // lo que había antes de volver también se guarda
  volver({ file: f, pon: r.prev, ahora: r.firma }); ok.equal(cuerpo(f), '# Compra\nnada\n'); ok.equal(s.parse(lee(f)).o.next, 'ir');
  ok.throws(() => volver({ file: f, v: v[1].v, ahora: a.firma + 'x' }), e => e.code === 409); ok.throws(() => volver({ file: f, v: '../../' + f, ahora: versiones.lista(f).ahora.firma }), e => e.code === 404);
});
test('volver no trae firmas, IAs, chats, pregunta, estado ni nombre', () => {
  const f = create({ title: 'Firma' }).file; edita(f, '# Firma\nuno\n'); update({ file: f, set: { ia: 'Claude', ia_desde: '2026-12-25T10:00', status: 'waiting', pregunta: '¿A?', etiquetas: 'ui | bd', due: '2027-01-02' } }, { ia: 'Claude', bot: '' });
  edita(f, '# Firma\ndos\n'); update({ file: f, set: { ia: 'Grok', ia_bot: 'Otro', ia_desde: '2026-12-25T11:00', status: 'active', pregunta: '¿B?', etiquetas: '', due: '' } }, { ia: 'Grok', bot: 'Otro' });
  const v = l(f).find(x => { const a = versiones.una(f, x.v).antes; return a.body.includes('uno') && a.etiquetas; }); volver({ file: f, v: v.v, ahora: versiones.lista(f).ahora.firma });
  const o = s.parse(lee(f)).o; ok.deepEqual([o.ia, o.ia_bot, o.ia_desde, o.status, o.pregunta, o.etiquetas, o.due], ['Grok', 'Otro', '2026-12-25T11:00', 'active', '¿B?', 'ui | bd', '2027-01-02']); ok.equal(cuerpo(f), '# Firma\nuno\n');
});
test('una nota de fuera: la que había se guarda byte a byte antes de escribir, también en CRLF', () => {
  const b = '---\r\ntype: task\r\nstatus: active\r\nnext: a\r\n---\r\n# Fuera\r\nvieja\r\n'; fs.writeFileSync(path.join(T, 'Fuera.md'), b); edita('Fuera.md', '# Fuera\nnueva\n');
  const [v] = l('Fuera.md'); ok.equal(v.quien, ''); ok.equal(fs.readFileSync(path.join(base(), 'Fuera.md', v.v), 'utf8'), b);
  otro('Fuera.md', x => x.replace('nueva', 'de Obsidian')); ok.equal(versiones.lista('Fuera.md').ahora.quien, ''); update({ file: 'Fuera.md', set: { ia: 'Claude' } }); edita('Fuera.md', '# Fuera\notra\n'); ok.ok(l('Fuera.md').some(x => versiones.una('Fuera.md', x.v).antes.body.includes('de Obsidian')));
  volver({ file: 'Fuera.md', v: v.v, ahora: versiones.lista('Fuera.md').ahora.firma }); ok.equal(cuerpo('Fuera.md'), '# Fuera\r\nvieja\r\n');
});
test('muchos cambios pequeños no echan el último texto bueno', () => {
  const f = create({ title: 'Pasos' }).file; edita(f, '# Pasos\nEl texto bueno, que vivió un momento\n- [ ] a\n'); edita(f, '# Pasos\nroto\n- [ ] a\n');
  for (let i = 0; i < 80; i++) { update({ file: f, set: { priority: i % 2 ? 'high' : 'low' } }, i % 3 ? { ia: 'Claude', bot: '' } : undefined); update({ file: f, set: { ia: 'Claude', ia_desde: '2026-12-25T10:' + String(i % 60).padStart(2, '0') } }, { ia: 'Claude', bot: '' }); edita(f, `# Pasos\nroto\n- [${i % 2 ? 'x' : ' '}] a\n`); }
  ok.ok(archivos(f).length <= 30, String(archivos(f).length)); ok.ok(l(f).some(x => versiones.una(f, x.v).antes.body.includes('texto bueno')));
  for (let i = 0; i < 60; i++) edita(f, '# Pasos\nlínea ' + i + '\n'); ok.equal(archivos(f).length, 30); ok.ok(l(f).some(x => versiones.una(f, x.v).antes.body.includes('línea 57')));
});
test('la historia sigue a la nota al renombrarla y el título viejo no vuelve', () => {
  const f = create({ title: 'Viejo' }).file; edita(f, '# Viejo\nprimera\n'); edita(f, '# Viejo\nsegunda\n'); const n = renombrar({ file: f, title: 'Nuevo' }).file;
  ok.deepEqual(archivos(f), []); const v = l(n); ok.equal(v.length, 2); ok.deepEqual(v[0].cambia, ['body']); volver({ file: n, v: v[0].v, ahora: versiones.lista(n).ahora.firma }); ok.equal(cuerpo(n), '# Nuevo\nprimera\n');
  const m = renombrar({ file: n, title: 'NUEVO' }).file; ok.ok(l(m).length >= 2); ok.deepEqual(l(m).filter(x => versiones.una(m, x.v).antes.body.startsWith('# Viejo')), []);
});
test('una nota nueva con el nombre de otra borrada empieza limpia, y la historia de la otra no se tira', () => {
  const f = create({ title: 'Repe' }).file; edita(f, '# Repe\nsecreto de la otra\n'); edita(f, '# Repe\nx\n'); fs.rmSync(path.join(T, f)); create({ title: 'Repe' }); ok.deepEqual(l(f), []);
  ok.ok(fs.readdirSync(base()).some(d => d.endsWith(' Repe.md') && fs.readdirSync(path.join(base(), d)).length === 3));
  const a = create({ title: 'A quitar' }).file; edita(a, '# A quitar\nx\n'); fs.rmSync(path.join(T, a)); const b = create({ title: 'Otra más' }).file; edita(b, '# Otra más\ny\n'); renombrar({ file: b, title: 'A quitar' }); ok.equal(l(a).length, 1); ok.match(versiones.una(a, l(a)[0].v).antes.body, /^# A quitar\n$/);
  const c = duplicar({ file: a }).file; ok.deepEqual(l(c), []); descopiar({ file: c }); ok.deepEqual(archivos(c), []);
});
test('si no se puede guardar la versión, el cambio se guarda igual y se dice', () => {
  const f = create({ title: 'Terca' }).file; edita(f, '# Terca\na\n'); const d = path.join(base(), f); fs.rmSync(d, { recursive: true }); fs.writeFileSync(d, 'estorbo'); const e = console.error; console.error = () => {};
  try { edita(f, '# Terca\nb\n'); } finally { console.error = e; } ok.equal(cuerpo(f), '# Terca\nb\n'); ok.notEqual(versiones.error(), ''); ok.deepEqual(l(f), []); fs.rmSync(d); edita(f, '# Terca\nc\n'); ok.equal(versiones.error(), ''); ok.equal(l(f).length, 1);
});
test('con «tarea.js», otra vez con el nombre de la IA', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'nueva', 'Grok', 'De Grok', '--bot', 'Uno: dos', '--next', 'antes'], { env: process.env }); execFileSync(process.execPath, [path.join(__dirname, 'tarea.js'), 'soltar', 'Grok', 'De Grok', '--bot', 'Uno: dos', '--next', 'después'], { env: process.env });
  const [v] = l('De Grok.md'); ok.equal(v.quien, 'Grok · Uno dos'); ok.deepEqual(v.cambia, ['next']);
});
test('lo que cambia: qué vuelve, qué se va y lo igual, resumido', async () => {
  const { lineas } = await import('./anteriores.js').catch(e => { throw e; });
  ok.deepEqual(lineas('a\nb\nc\n', 'a\nx\nc\n'), [['=', 'a'], ['-', 'b'], ['+', 'x'], ['=', 'c']]);
  const L = Array.from({ length: 30 }, (_, i) => 'l' + i), M = [...L]; M.splice(15, 1); ok.deepEqual(lineas(L.join('\n'), M.join('\n')).map(([q, t]) => q + t), ['…', '=l13', '=l14', '-l15', '=l16', '=l17', '…']);
  ok.deepEqual(lineas('', 'uno\n'), [['-', ''], ['+', 'uno']]);
});
