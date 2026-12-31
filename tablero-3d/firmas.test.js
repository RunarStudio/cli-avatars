// node --test : el historial de firmas de una tarea. Con una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const { update, firma, renombrar, duplicar, create, state, parse, stamp } = require('./server.js'), { lee, escribe, TOPE } = require('./firmas.js');
const MIN = 6e4, HORA = 36e5, hora = (ms = 0) => stamp(new Date(Date.now() - ms)), f = t => path.join(T, t + '.md'), txt = t => fs.readFileSync(f(t), 'utf8'), campo = (t, k) => parse(txt(t)).o[k] || '', de = t => state().tasks.find(x => x.title === t);
const nota = (t, o = {}, status = 'active') => fs.writeFileSync(f(t), `---\ntype: task\nid: a1b2c3d4\nstatus: ${status}\ntoca: Me\npriority: medium\nnext: Algo\n${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}\n`).join('')}---\n# ${t}\n`);
const tras4h = t => stamp(new Date(+new Date(t) + 4 * HORA)); // desde la firma, no desde ahora: el minuto puede cambiar en medio
const tarea = (...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'tarea.js'), ...a], { env: process.env, encoding: 'utf8' }); ok.equal(r.status, 0, r.stderr); return r.stdout; };
// Las horas de ahora mismo, como «ahora»: el reloj puede cambiar de minuto en mitad de una prueba
const hist = t => campo(t, 'firmas').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d/g, h => Math.abs(new Date(h) - Date.now()) < 3 * MIN ? 'ahora' : h);
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

test('coger, renovar y soltar es una sola entrada', () => {
  nota('A'); tarea('empezar', 'Claude', 'A'); ok.equal(hist('A'), 'ahora Claude');
  const t = hora(HORA); nota('B', { ia: 'Claude', ia_desde: t, firmas: `${t} Claude` }); tarea('empezar', 'Claude', 'B'); ok.equal(hist('B'), `${t} renovada ahora Claude`);
  tarea('soltar', 'Claude', 'B', '--status', 'waiting'); ok.equal(hist('B'), `${t} renovada ahora soltada ahora Claude`);
});
test('coger una firma caducada deja dos: la vieja caducó a sus 4 h, y la nueva', () => {
  const t = hora(6 * HORA); nota('A', { ia: 'Claude', ia_desde: t, firmas: `${t} Claude` }); tarea('empezar', 'Cursor', 'A'); ok.equal(hist('A'), `${t} caducada ${tras4h(t)} Claude | ahora Cursor`);
});
test('una nota sin historial enseña solo lo que se sabe, y no se inventa cuándo se cogió', () => {
  const t = hora(HORA); nota('A', { ia: 'Claude', ia_desde: t }); const antes = txt('A'), [r] = de('A').firmas; ok.equal(r.desde, +new Date(t)); ok.equal(r.aprox, true); ok.equal(r.viva, true); ok.equal(txt('A'), antes);
  update({ file: 'A.md', set: { priority: 'high' } }); ok.equal(campo('A', 'firmas'), '');
  tarea('empezar', 'Claude', 'A'); ok.equal(hist('A'), `~${t} renovada ahora Claude`);
  nota('B'); ok.deepEqual(de('B').firmas, []); nota('C', { ia: 'Claude' }); ok.deepEqual(de('C').firmas, []);
});
test('asignar una IA no es cogerla', () => { nota('A'); update({ file: 'A.md', set: { ia: 'Claude' } }); update({ file: 'A.md', set: { equipo: 'Cursor' } }); ok.equal(campo('A', 'firmas'), ''); });
test('el equipo también firma, y cambiar principal y equipo no es coger ni soltar', () => {
  nota('A', { ia: 'Claude', equipo: 'Cursor' }); tarea('empezar', 'Cursor', 'A'); ok.equal(hist('A'), 'ahora Cursor'); tarea('empezar', 'Claude', 'A'); ok.equal(hist('A'), 'ahora Cursor | ahora Claude'); tarea('soltar', 'Cursor', 'A'); ok.equal(hist('A'), 'ahora soltada ahora Cursor | ahora Claude');
  const a = hora(HORA), b = hora(2 * HORA), id = 'local_00000001-aaaa', H = `${b} Claude | ${a} Claude`;
  nota('B', { ia: 'Claude', ia_desde: a, equipo: `${id}@${b}`, firmas: H }); const { prev } = update({ file: 'B.md', set: { chat: id, ia: 'Claude', ia_desde: b, equipo: 'Claude@' + a } }); ok.equal(campo('B', 'firmas'), H); update({ file: 'B.md', set: prev }); ok.equal(campo('B', 'firmas'), H);
});
test('lo que quita el dueño lo dice, y deshacerlo no deja una historia falsa', () => {
  const t = hora(HORA), H = `${t} Claude`;
  for (const set of [{ ia_desde: '' }, { ia: '' }, { ia: 'Cursor' }]) { nota('A', { ia: 'Claude', ia_desde: t, firmas: H }); const antes = txt('A'), { prev } = update({ file: 'A.md', set }); ok.equal(hist('A'), `${t} liberada ahora Claude`); ok.equal('firmas' in prev, false); update({ file: 'A.md', set: prev }); ok.equal(campo('A', 'firmas'), H); ok.deepEqual(parse(txt('A')), parse(antes)); }
  nota('B', { equipo: 'Cursor@' + t, firmas: `${t} Cursor` }); const r = update({ file: 'B.md', set: { equipo: '' } }); ok.equal(hist('B'), `${t} liberada ahora Cursor`); update({ file: 'B.md', set: r.prev }); ok.equal(hist('B'), `${t} Cursor`);
});
test('reabrir una hecha quita las firmas: la que ya había caducado, caducó', () => {
  const a = hora(9 * HORA), b = hora(HORA); nota('A', { ia: 'Claude', ia_desde: a, equipo: 'Cursor@' + b, firmas: `${a} Claude | ${b} Cursor` }, 'done'); const { prev } = update({ file: 'A.md', set: { status: 'active', ia_desde: '', equipo: 'Cursor' } });
  ok.equal(hist('A'), `${a} caducada ${tras4h(a)} Claude | ${b} liberada ahora Cursor`); update({ file: 'A.md', set: prev }); ok.equal(hist('A'), `${a} Claude | ${b} Cursor`);
});
test('nadie lo escribe desde fuera', () => { nota('A'); ok.throws(() => update({ file: 'A.md', set: { firmas: 'x' } }), e => e.code === 400); });
test('viaja con el nombre nuevo, y una copia nace sin él', () => {
  tarea('nueva', 'Claude', 'A'); ok.equal(hist('A'), 'ahora Claude'); renombrar({ file: 'A.md', title: 'B' }); ok.equal(hist('B'), 'ahora Claude'); tarea('soltar', 'Claude', 'A'); ok.equal(hist('B'), 'ahora soltada ahora Claude');
  duplicar({ file: 'B.md' }); ok.equal(campo('B (2)', 'firmas'), ''); create({ title: 'C', set: { ia: 'Claude' } }); ok.equal(campo('C', 'firmas'), '');
});
test('se guarda el bot, y un bot que releva a otro', () => {
  nota('A'); tarea('empezar', 'Grok', 'A', '--bot', 'Uno | "dos"'); ok.equal(hist('A'), 'ahora Grok: Uno "dos"'); tarea('empezar', 'Grok', 'A'); ok.equal(lee(campo('A', 'firmas')).length, 1);
  const t = hora(HORA); nota('B', { ia: 'Grok', ia_bot: 'Uno', ia_desde: t, firmas: `${t} Grok: Uno` }); tarea('empezar', 'Grok', 'B', '--bot', 'Dos'); ok.equal(hist('B'), `${t} relevada ahora Grok: Uno | ahora Grok: Dos`);
});
test('con muchas se van las más viejas, enteras, y nunca la que sigue puesta', () => {
  const viejas = Array.from({ length: TOPE }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}T10:00 soltada 2026-01-${String(i + 1).padStart(2, '0')}T11:00 Grok: ${'b'.repeat(40)}`), puesta = `2025-12-01T09:00 renovada ${hora(HORA)} Claude`;
  nota('A', { ia: 'Claude', ia_desde: hora(HORA), equipo: 'Cursor', firmas: [puesta, ...viejas.slice(1)].join(' | ') }); tarea('empezar', 'Cursor', 'A');
  const l = campo('A', 'firmas'); ok.equal(lee(l).length, TOPE); ok.equal(escribe(lee(l)), l); ok.ok(l.startsWith(puesta)); ok.ok(!l.includes('2026-01-02')); ok.ok(l.includes('2026-01-03')); ok.equal(de('A').firmas.length, TOPE);
});
test('un historial escrito a mano en varias líneas no impide firmar', () => { nota('A'); fs.writeFileSync(f('A'), txt('A').replace('next: Algo', 'next: Algo\nfirmas:\n  - a')); tarea('empezar', 'Claude', 'A'); ok.equal(campo('A', 'ia'), 'Claude'); ok.match(txt('A'), /firmas:\n  - a\n/); });
test('en una nota CRLF es una línea más', () => { nota('A'); fs.writeFileSync(f('A'), txt('A').replace(/\n/g, '\r\n')); tarea('empezar', 'Claude', 'A'); ok.equal(hist('A'), 'ahora Claude'); ok.doesNotMatch(txt('A'), /[^\r]\n/); });
test('el dueño renueva o libera la firma que ve, sin quitar a la IA ni mover la tarea', () => {
  const t = hora(3.8 * HORA), ms = +new Date(t), H = `${hora(5 * HORA)} renovada ${t} Grok: Uno`, X = { ia: 'Grok', ia_bot: 'Uno', ia_desde: t, puente: 'Claude', equipo: `Cursor@${t} Claude`, firmas: `${H} | ${t} Cursor` };
  nota('A', X); const antes = txt('A'), otros = () => ['status', 'toca', 'ia', 'ia_bot'].map(k => campo('A', k)), eran = otros(), va = (en, que) => firma({ file: 'A.md', en, hora: ms, que }), vuelve = r => { update({ file: 'A.md', set: r.prev }); ok.deepEqual(parse(txt('A')), parse(antes)); };
  let r = va('', 'renovar'); ok.equal(hist('A'), `${H.replace(' Grok', ' prorrogada ahora Grok')} | ${t} Cursor`); ok.equal(campo('A', 'puente'), 'Claude'); ok.deepEqual(otros(), eran); vuelve(r);
  r = va('', 'liberar'); ok.equal(hist('A'), `${H.replace(' Grok', ' liberada ahora Grok')} | ${t} Cursor`); ok.equal(campo('A', 'puente') + campo('A', 'ia_desde'), ''); ok.deepEqual(otros(), eran); vuelve(r);
  r = va('Cursor', 'renovar'); ok.match(campo('A', 'equipo'), /^Cursor@\S+ Claude$/); ok.equal(campo('A', 'ia_desde'), t); vuelve(r);
  r = va('Cursor', 'liberar'); ok.equal(campo('A', 'equipo'), 'Cursor Claude'); vuelve(r);
});
test('si la firma ya es otra, no la toca', () => {
  const t = hora(5 * HORA), h = +new Date(t); nota('A', { ia: 'Claude', ia_desde: t, equipo: 'Cursor' }); tarea('empezar', 'Claude', 'A'); const antes = txt('A');
  for (const x of [{ en: '', hora: h }, { en: 'Cursor', hora: h }, { en: 'Grok', hora: h }, { en: '' }]) ok.throws(() => firma({ file: 'A.md', que: 'liberar', ...x }), e => e.code === 409); ok.throws(() => firma({ file: 'A.md', en: '', hora: h, que: 'x' }), e => e.code === 400); ok.equal(txt('A'), antes);
});
test('una firma que renovó el dueño, renovada luego por la IA, es la misma entrada', () => {
  const t = hora(3.8 * HORA); nota('A', { ia: 'Claude', ia_desde: t, firmas: `${t} Claude` }); firma({ file: 'A.md', en: '', hora: +new Date(t), que: 'renovar' }); ok.equal(hist('A'), `${t} prorrogada ahora Claude`); ok.equal(de('A').firmas.length, 1);
  nota('B', { ia: 'Claude', ia_desde: hora(HORA), firmas: `${t} prorrogada ${hora(HORA)} Claude` }); tarea('empezar', 'Claude', 'B'); ok.equal(hist('B'), `${t} renovada ahora Claude`);
});
test('se apunta quién crea la tarea, y nadie lo cambia después', () => {
  tarea('nueva', 'Claude', 'A'); tarea('nueva', 'Grok', 'B', '--bot', 'Uno'); create({ title: 'C', set: { ia: 'Claude' } }); ok.deepEqual(['A', 'B', 'C'].map(t => de(t).creada_por), ['Claude', 'Grok · Uno', 'Me']);
  const [d, h] = stamp().split('T'); ok.equal(de('A').created, d); ok.match(de('A').creada_hora, /^\d\d:\d\d$/); ok.ok(+new Date(d + 'T' + h) - new Date(d + 'T' + de('A').creada_hora) <= 6e4); ok.throws(() => update({ file: 'A.md', set: { creada_hora: '01:00' } }), e => e.code === 400);
  duplicar({ file: 'A.md' }); ok.equal(campo('A (2)', 'creada_por'), 'Me'); ok.equal(campo('A (2)', 'created'), stamp().slice(0, 10)); ok.throws(() => update({ file: 'A.md', set: { creada_por: 'x' } }), e => e.code === 400);
  tarea('empezar', 'Cursor', 'C'); renombrar({ file: 'C.md', title: 'D' }); ok.equal(campo('D', 'creada_por'), 'Me'); nota('E'); ok.equal(de('E').creada_por, ''); ok.equal(de('E').creada_hora, '');
});
test('cuántas veces se renovó: la IA, el dueño y su «Deshacer», en un campo que «firmas» no nota', () => {
  const t = hora(3 * HORA), veces = x => de(x).firmas.map(r => r.veces); nota('A', { ia: 'Claude', ia_desde: t, firmas: `${t} Claude` }); ok.deepEqual(veces('A'), [undefined]);
  update({ file: 'A.md', set: { ia_desde: hora(2 * HORA) } }, { ia: 'Claude', bot: '' }); ok.deepEqual(veces('A'), [1]);
  const { prev } = firma({ file: 'A.md', en: '', hora: +new Date(campo('A', 'ia_desde')), que: 'renovar' }); ok.deepEqual(veces('A'), [2]); ok.equal(campo('A', 'renovaciones'), `${t} Claude 2`);
  update({ file: 'A.md', set: prev }); ok.deepEqual(veces('A'), [1]); ok.equal(lee(campo('A', 'firmas')).length, 1);
  update({ file: 'A.md', set: { ia: '', ia_desde: '' } }); ok.deepEqual(veces('A'), [1]); // liberada: el historial sigue diciendo cuántas
  duplicar({ file: 'A.md' }); ok.ok(fs.readdirSync(T).filter(x => x !== 'A.md').every(x => !/renovaciones/.test(fs.readFileSync(path.join(T, x), 'utf8'))));
});
test('una firma ya renovada antes de contar no lleva número, ni al renovarse otra vez', () => {
  const t = hora(3 * HORA), r = hora(2 * HORA); nota('A', { ia: 'Claude', ia_desde: r, firmas: `${t} renovada ${r} Claude` }); nota('B', { ia: 'Claude', ia_desde: t });
  for (const x of ['A', 'B']) { tarea('empezar', 'Claude', x); ok.equal(campo(x, 'renovaciones'), ''); ok.equal(de(x).firmas[0].veces, undefined); }
});
