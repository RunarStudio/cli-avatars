// node --test : guardar el siguiente paso y el bot, y enviar a la IA desde el compositor de abajo.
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

test('sin bot el botón es Guardar paso; con bot, Enviar a esa IA y Solo guardar', () => {
  const bot = { id: 'Grok', ia: 'Grok', l: 'Grok', title: 'Grok' };
  const nora = { id: 'grok_1a2b3c4d5e', ia: 'Grok', l: 'Grok · Nora', title: 'Nora' };
  ok.equal(C.puedeGuardar({ texto: '', bot: { ia: '' } }), false);
  ok.equal(C.puedeGuardar({ texto: '  Revisar el panel  ', bot: { ia: '' } }), true);
  ok.equal(C.puedeGuardar({ texto: '', bot }), true);
  ok.equal(C.puedeEnviar({ bot: { ia: '' } }), false);
  ok.equal(C.puedeEnviar({ bot }), true);
  ok.equal(C.rotuloPaso({ texto: 'Revisar', bot: { ia: '' } }), 'Guardar paso');
  ok.equal(C.rotuloPaso({ texto: 'Revisar', bot: { id: 'Claude', ia: 'Claude', title: 'Claude' } }), 'Enviar a Claude');
  ok.equal(C.rotuloPaso({ texto: '', bot: { id: 'Cursor', ia: 'Cursor', title: 'Cursor' } }), 'Enviar a Cursor');
  ok.equal(C.rotuloPaso({ texto: 'Paso', bot }), 'Enviar a Grok');
  ok.equal(C.rotuloPaso({ texto: 'Paso', bot: nora }), 'Enviar a Nora');
  ok.equal(C.rotuloSolo(), 'Solo guardar');
  ok.equal(C.puedeGuardar({ texto: 'Revisar', bot, enviando: true }), false);
});

test('el payload guarda el paso y el bot, y un bot solo no borra el paso', () => {
  const bot = { id: 'grok_1a2b3c4d5e', ia: 'Grok', l: 'Grok · Nora', title: 'Nora' };
  ok.deepEqual(C.payloadPaso({ texto: '  Cerrar el compositor\ny el foco ', bot }), { next: 'Cerrar el compositor y el foco', ia: 'Grok', toca: 'Grok', ia_bot: 'Nora', chat: 'grok_1a2b3c4d5e' });
  ok.deepEqual(C.payloadPaso({ texto: '', bot }), { ia: 'Grok', toca: 'Grok', ia_bot: 'Nora', chat: 'grok_1a2b3c4d5e' });
  ok.deepEqual(C.payloadPaso({ texto: 'Solo el paso', bot: { id: '', ia: '' } }), { next: 'Solo el paso' });
  ok.deepEqual(C.payloadPaso({ texto: 'Paso', bot: { id: 'Claude', ia: 'Claude', title: 'Claude' } }), { next: 'Paso', ia: 'Claude', toca: 'Claude', ia_bot: '' });
  ok.match(C.frasePaso(C.payloadPaso({ texto: 'Paso', bot }), bot), /Siguiente paso guardado · asignado a Grok · Nora/);
});

test('el formulario enseña Enviar a la IA, Solo guardar, el texto y el bot elegido', () => {
  const bots = [{ id: 'grok_1a2b3c4d5e', ia: 'Grok', title: 'Nora' }, { id: 'grok_orq', ia: 'Grok', title: 'Jefe', orq: true }];
  const html = C.htmlPaso({ texto: 'Revisar el haz', bots, elegido: 'grok_1a2b3c4d5e' });
  ok.match(html, /id="ppaso-guarda"/);
  ok.match(html, /Enviar a Nora/);
  ok.match(html, /id="ppaso-solo"/);
  ok.match(html, /Solo guardar/);
  ok.match(html, /Revisar el haz/);
  ok.match(html, /value="grok_1a2b3c4d5e" selected/);
  ok.doesNotMatch(html, /Jefe/);
  ok.doesNotMatch(html, /disabled/);
  const claude = C.htmlPaso({ texto: 'Seguir', bots, elegido: 'Claude' });
  ok.match(claude, /Enviar a Claude/);
  ok.match(claude, /Solo guardar/);
  const vacio = C.htmlPaso({ texto: '', bots, elegido: '' });
  ok.match(vacio, /Guardar paso/);
  ok.match(vacio, /disabled/);
  ok.match(vacio, /id="ppaso-solo"[^>]*hidden/);
  ok.match(vacio, /placeholder="Escribe el nuevo paso"/);
  ok.doesNotMatch(vacio, />Revisar el haz</);
});

test('un envío con la caja vacía no lleva un paso nuevo y el mensaje usa el que ya había', () => {
  const bot = { id: 'Claude', ia: 'Claude', l: 'Claude', title: 'Claude' };
  ok.deepEqual(C.payloadPaso({ texto: '   ', bot }), { ia: 'Claude', toca: 'Claude', ia_bot: '' });
  ok.equal(C.puedeGuardar({ texto: '', bot: { ia: '' } }), false);
  ok.match(C.promptPaso({ title: 'Panel', path: '/t/Panel.md', next: 'El de ahora' }, { texto: '' }), /Siguiente paso: El de ahora/);
});

test('el prompt lleva título, nota, el paso y el contexto para seguir', () => {
  const t = { title: 'Panel', path: 'C:\\tareas\\Panel.md', next: 'Antes', ia: 'Claude', pregunta: '' };
  const p = C.promptPaso(t, { texto: 'Pintar el foco', raiz: 'C:\\tablero' });
  ok.match(p, /Tarea «Panel»/);
  ok.match(p, /Nota: C:\/tareas\/Panel\.md/);
  ok.match(p, /Siguiente paso: Pintar el foco/);
  ok.match(p, /AGENTS\.md/);
  const q = C.promptPaso({ ...t, next: 'Quedó esto' }, { texto: '', raiz: '' });
  ok.match(q, /Siguiente paso: Quedó esto/);
});

test('el destino es el chat de Claude abierto, el chat nuevo, Cursor, el coordinador o el bot', () => {
  const claude = { id: 'local_abc12345', ia: 'Claude', title: 'Panel' };
  const jefe = { id: 'grok_orq123456', ia: 'Grok', title: 'Grok Bot', orq: true };
  const nora = { id: 'grok_1a2b3c4d5e', ia: 'Grok', title: 'Nora' };
  ok.equal(C.destinoPaso({ id: 'Claude', ia: 'Claude', title: 'Claude' }, {}, { chats: [claude] }).id, 'local_abc12345');
  ok.deepEqual(C.destinoPaso({ id: 'Claude', ia: 'Claude', title: 'Claude' }, {}, { chats: [] }), { id: 'Claude', ia: 'Claude', title: 'Claude', nochat: true });
  ok.deepEqual(C.destinoPaso({ id: 'Cursor', ia: 'Cursor', title: 'Cursor' }, {}, {}), { id: 'Cursor', ia: 'Cursor', title: 'Cursor', nochat: true });
  ok.equal(C.destinoPaso({ id: 'Grok', ia: 'Grok', title: 'Grok' }, {}, { orq: jefe }).id, jefe.id);
  ok.equal(C.destinoPaso({ id: 'Grok', ia: 'Grok', title: 'Grok' }, {}, { orq: null }), null);
  ok.equal(C.destinoPaso({ id: nora.id, ia: 'Grok', title: 'Nora' }, {}, { bots: [nora] }).id, nora.id);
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
