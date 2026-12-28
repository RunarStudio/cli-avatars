// node --test : guardar el siguiente paso y el bot desde el compositor de abajo.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), T = path.join(D, 'tareas');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
Object.assign(process.env, { HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, TABLERO_TASKS_DIR: T, TABLERO_CONFIG: path.join(D, 'config.json') });
fs.writeFileSync(process.env.TABLERO_CONFIG, '{}');
const { update, state } = require('./server.js');
const f = t => path.join(T, t + '.md'), lee = t => fs.readFileSync(f(t), 'utf8');
test.beforeEach(() => { fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T); });

let C;
test.before(async () => { C = await import('./compositor.js'); });

test('el botón se enciende con un paso, con un bot, o con los dos; apagado si no hay nada', () => {
  const bot = { id: 'Grok', ia: 'Grok', l: 'Grok', title: 'Grok' };
  ok.equal(C.puedeGuardar({ texto: '', bot: { ia: '' } }), false);
  ok.equal(C.puedeGuardar({ texto: '  Revisar el panel  ', bot: { ia: '' } }), true);
  ok.equal(C.puedeGuardar({ texto: '', bot }), true);
  ok.equal(C.puedeGuardar({ texto: 'Revisar el panel', bot }), true);
  ok.equal(C.puedeGuardar({ texto: 'Revisar', bot, enviando: true }), false);
  ok.equal(C.rotuloPaso({ texto: 'Revisar', bot }), 'Guardar paso');
  ok.equal(C.rotuloPaso({ texto: '', bot }), 'Asignar');
});

test('el payload guarda el paso y el bot, y un bot solo no borra el paso', () => {
  const bot = { id: 'grok_1a2b3c4d5e', ia: 'Grok', l: 'Grok · Nora', title: 'Nora' };
  ok.deepEqual(C.payloadPaso({ texto: '  Cerrar el compositor\ny el foco ', bot }), { next: 'Cerrar el compositor y el foco', ia: 'Grok', toca: 'Grok', ia_bot: 'Nora', chat: 'grok_1a2b3c4d5e' });
  ok.deepEqual(C.payloadPaso({ texto: '', bot }), { ia: 'Grok', toca: 'Grok', ia_bot: 'Nora', chat: 'grok_1a2b3c4d5e' });
  ok.deepEqual(C.payloadPaso({ texto: 'Solo el paso', bot: { id: '', ia: '' } }), { next: 'Solo el paso' });
  ok.deepEqual(C.payloadPaso({ texto: 'Paso', bot: { id: 'Claude', ia: 'Claude', title: 'Claude' } }), { next: 'Paso', ia: 'Claude', toca: 'Claude', ia_bot: '' });
  ok.match(C.frasePaso(C.payloadPaso({ texto: 'Paso', bot }), bot), /Siguiente paso guardado · asignado a Grok · Nora/);
});

test('el formulario enseña Guardar paso, el texto y el bot elegido', () => {
  const bots = [{ id: 'grok_1a2b3c4d5e', ia: 'Grok', title: 'Nora' }, { id: 'grok_orq', ia: 'Grok', title: 'Jefe', orq: true }];
  const html = C.htmlPaso({ texto: 'Revisar el haz', bots, elegido: 'grok_1a2b3c4d5e' });
  ok.match(html, /id="ppaso-guarda"/);
  ok.match(html, /Guardar paso/);
  ok.match(html, /Revisar el haz/);
  ok.match(html, /value="grok_1a2b3c4d5e" selected/);
  ok.doesNotMatch(html, /Jefe/);
  ok.doesNotMatch(html, /disabled/);
  const vacio = C.htmlPaso({ texto: '', bots, elegido: '' });
  ok.match(vacio, /disabled/);
});

test('guardar el paso y el bot queda en la nota y en el estado', () => {
  fs.writeFileSync(f('Panel'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: Antes\n---\n# Panel\n');
  const bot = { id: 'Grok', ia: 'Grok', l: 'Grok', title: 'Grok' };
  const set = C.payloadPaso({ texto: 'Pintar el foco', bot: { ...bot, title: 'Nora', id: 'Grok' } });
  update({ file: 'Panel.md', set });
  const t = state().tasks.find(x => x.file === 'Panel.md');
  ok.equal(t.next, 'Pintar el foco');
  ok.equal(t.ia, 'Grok');
  ok.equal(t.ia_bot, 'Nora');
  ok.equal(t.toca, 'Grok');
  ok.match(lee('Panel'), /next: Pintar el foco/);
  ok.match(lee('Panel'), /ia_bot: Nora/);
});
