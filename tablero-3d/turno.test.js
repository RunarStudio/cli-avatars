// node --test : qué tareas esperan al dueño y por qué. Con las preguntas de verdad, de preguntas.js.
const test = require('node:test'), ok = require('node:assert/strict');
const AHORA = Date.now(), store = { get: (k, d) => d, set() {} };
const tarea = (o = {}) => ({ file: 'a.md', title: 'A', status: 'active', toca: 'Me', priority: 'high', chat: null, team: [], ...o }), chat = asks => ({ id: 'local_1', ia: 'Claude', title: 'c', asks, last: AHORA - 1e3 });
const zona = t => t.status === 'done' ? 'done' : t.status === 'parked' ? 'parked' : t.status === 'waiting' ? 'wait' : t.toca === 'Me' ? 'mine' : 'claude';
async function abre(tasks) {
  const { crearPreguntas } = await import('./preguntas.js'), { crearTurno } = await import('./turno.js');
  const f = crearPreguntas({ open: t => [t.chat, ...t.team].filter(Boolean), estado: () => ({ tasks, chats: [] }), store }); return { f, turno: crearTurno({ zona, preguntas: f.de }) };
}
test('su turno, o una pregunta abierta donde esté la tarea', async () => {
  const q = { texto: '¿Azul?', ia: 'Cursor', de: '', ops: [], t: AHORA }, { turno } = await abre([]), por = o => turno.de(tarea(o))?.por ?? '';
  ok.equal(por(), 'turno'); ok.equal(por({ toca: 'Claude' }), ''); ok.equal(por({ status: 'waiting', toca: 'Ana' }), '');
  ok.equal(por({ toca: 'Claude', chat: chat('¿Sigo?') }), 'pregunta'); ok.equal(por({ status: 'waiting', duda: q }), 'pregunta'); ok.equal(por({ chat: chat('¿Sigo?') }), 'pregunta', 'la pregunta manda');
  ok.equal(turno.de(tarea({ duda: q })).ia, 'Cursor');
});
test('lo hecho y lo aparcado no son su turno; una pregunta en lo aparcado sigue contando, como siempre', async () => {
  const { turno } = await abre([]), por = o => turno.de(tarea(o))?.por ?? '';
  ok.equal(por({ status: 'done' }), ''); ok.equal(por({ status: 'parked' }), ''); ok.equal(por({ status: 'done', chat: chat('¿Sigo?') }), ''); ok.equal(por({ status: 'parked', chat: chat('¿Sigo?') }), 'pregunta');
});
test('la lista: primero las preguntas y luego por prioridad', async () => {
  const l = [tarea({ file: 'baja', priority: 'low' }), tarea({ file: 'alta' }), tarea({ file: 'ia', toca: 'Claude' }), tarea({ file: 'duda', toca: 'Claude', priority: 'low', chat: chat('¿Sigo?') })], { turno } = await abre(l);
  ok.deepEqual(turno.lista(l).map(t => t.file), ['duda', 'alta', 'baja']);
});
test('contestada desde aquí deja de contar en el mismo momento', async () => {
  const t = tarea({ toca: 'Claude', chat: chat('¿Sigo?') }), { f, turno } = await abre([t]); ok.equal(turno.de(t).por, 'pregunta'); f.contesta('local_1'); ok.equal(turno.de(t), null);
});
test('lo que dice de cada una', async () => {
  const { turno } = await abre([]), di = o => turno.dice(tarea(o), 'Me');
  ok.equal(di(), 'Te toca a ti: es tu turno'); ok.equal(di({ toca: 'Claude', chat: chat('¿Sigo?') }), 'Te toca a ti: Claude te pregunta'); ok.equal(di({ toca: 'Claude' }), 'Le toca a Claude'); ok.equal(di({ status: 'waiting', toca: 'Ana' }), 'En espera: le toca a Ana'); ok.equal(di({ status: 'waiting' }), 'En espera'); ok.equal(di({ status: 'done' }), ''); ok.equal(di({ status: 'parked' }), '');
});
