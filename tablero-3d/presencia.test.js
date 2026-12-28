// node --test : recuento vivo de bots, carga, cajas con varios, filtro y ciclo.
const test = require('node:test'), ok = require('node:assert/strict');
const AHORA = Date.parse('2026-12-28T17:00:00Z');
const firma = (min = 10) => new Date(AHORA - min * 6e4).toISOString().slice(0, 16);
const chat = (id, ia, mas = {}) => ({ id, ia, title: mas.title || id, working: false, ...mas });
const tarea = (o = {}) => ({ file: 'a.md', title: 'A', status: 'active', chat: null, team: [], ia: '', ia_bot: '', ia_desde: '', ...o });

let P;
test.before(async () => { P = await import('./presencia.js'); });

test('cuenta bots distintos, no tareas: el mismo chat en dos notas es uno', () => {
  const c = chat('local_1', 'Claude', { working: true, title: 'Ada' });
  const S = { tasks: [tarea({ file: 'a.md', chat: c }), tarea({ file: 'b.md', title: 'B', chat: c })], chats: [], bots: [], limite: P.LIMITE };
  const r = P.recuento(S, { ahora: AHORA });
  ok.equal(r.n, 1); ok.equal(r.lista[0].carga, 2); ok.equal(r.enTareas, 1); ok.equal(r.sinTarea, 0);
});

test('una firma y el mismo chat en la misma caja cuentan una vez', () => {
  const c = chat('local_1', 'Claude', { working: true, title: 'Ada' });
  const S = { tasks: [tarea({ chat: c, ia: 'Claude', ia_desde: firma() })], chats: [], bots: [], limite: P.LIMITE };
  ok.equal(P.recuento(S, { ahora: AHORA }).n, 1);
  ok.equal(P.cuantosEnCaja(S.tasks[0], [], AHORA, P.LIMITE), 1);
});

test('dos bots en la misma caja: ×2, y el recuento son dos', () => {
  const a = chat('local_1', 'Claude', { working: true, title: 'Ada' });
  const b = chat('cursor_1', 'Cursor', { working: true, title: 'Bea' });
  const t = tarea({ chat: a, team: [b] });
  const r = P.recuento({ tasks: [t], chats: [], bots: [], limite: P.LIMITE }, { ahora: AHORA });
  ok.equal(r.n, 2); ok.equal(r.porCaja['a.md'], 2); ok.equal(P.cuantosEnCaja(t, [], AHORA, P.LIMITE), 2);
});

test('separa a quien trabaja sin tarea', () => {
  const dentro = chat('local_1', 'Claude', { working: true, title: 'Ada' });
  const fuera = chat('cursor_9', 'Cursor', { working: true, title: 'Suelto' });
  const S = { tasks: [tarea({ chat: dentro })], chats: [fuera], bots: [], limite: P.LIMITE };
  const r = P.recuento(S, { ahora: AHORA });
  ok.equal(r.n, 2); ok.equal(r.enTareas, 1); ok.equal(r.sinTarea, 1);
  ok.equal(P.desglose(r.enTareas, r.sinTarea), '1 en tareas · 1 sin tarea');
  ok.equal(r.sinTareaLista[0].id, 'cursor_9');
});

test('el orquestador y un chat parado no cuentan; una firma viva sí', () => {
  const orq = chat('grok_orq', 'Grok', { working: true, orq: true, title: 'Grok Bot' });
  const parado = chat('local_2', 'Claude', { working: false, title: 'Idle' });
  const S = { tasks: [tarea({ chat: parado, ia: 'Grok', ia_bot: 'Pixel', ia_desde: firma() })], chats: [], bots: [orq, chat('grok_p', 'Grok', { title: 'Pixel' })], limite: P.LIMITE };
  const r = P.recuento(S, { ahora: AHORA });
  ok.equal(r.n, 1); ok.equal(r.lista[0].nombre, 'Pixel'); ok.equal(r.porIA.Grok, 1); ok.equal(r.porIA.Claude, 0);
});

test('una firma caducada no cuenta', () => {
  const S = { tasks: [tarea({ ia: 'Claude', ia_desde: firma(5 * 60) })], chats: [], bots: [], limite: P.LIMITE };
  ok.equal(P.recuento(S, { ahora: AHORA }).n, 0);
});

test('singular, plural y desglose vacío si nadie está sin tarea', () => {
  ok.equal(P.frase(1), '1 bot trabajando ahora');
  ok.equal(P.frase(0), '0 bots trabajando ahora');
  ok.equal(P.frase(3), '3 bots trabajando ahora');
  ok.equal(P.desglose(2, 0), '');
});

test('solo activos apaga la caja sin nadie; la que brilla se queda', () => {
  const t = tarea({ chat: chat('local_1', 'Claude', { working: true }) });
  const vacia = tarea({ file: 'z.md', title: 'Z' });
  ok.equal(P.apagaCaja(t, true, [], AHORA, P.LIMITE), false);
  ok.equal(P.apagaCaja(vacia, true, [], AHORA, P.LIMITE), true);
  ok.equal(P.apagaCaja(vacia, false, [], AHORA, P.LIMITE), false);
});

test('filtrar por IA se pone y se quita', () => {
  let s = P.filtraIA([], 'Claude'); ok.deepEqual([...s], ['Claude']);
  s = P.filtraIA(s, 'Cursor'); ok.deepEqual([...s].sort(), ['Claude', 'Cursor']);
  s = P.filtraIA(s, 'Claude'); ok.deepEqual([...s], ['Cursor']);
});

test('el ciclo recorre a los activos y vuelve al primero', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  ok.equal(P.siguiente(l, '').id, 'a');
  ok.equal(P.siguiente(l, 'a').id, 'b');
  ok.equal(P.siguiente(l, 'c').id, 'a');
  ok.equal(P.siguiente([], 'a'), null);
});

test('entrada y salida: quién llega y quién se va', () => {
  const a = { id: 'a', ia: 'Claude' }, b = { id: 'b', ia: 'Cursor' }, c = { id: 'c', ia: 'Grok' };
  const x = P.cambio([a, b], [b, c]);
  ok.deepEqual(x.entra.map(v => v.id), ['c']); ok.deepEqual(x.sale.map(v => v.id), ['a']); ok.equal(x.delta, 0);
  ok.equal(P.cambio([a], [a, b]).delta, 1);
});

test('la carga es el número de tareas a la vez; ×N no sale con uno solo', () => {
  const c = chat('local_1', 'Claude', { working: true });
  const S = { tasks: [tarea({ file: 'a.md', chat: c }), tarea({ file: 'b.md', chat: c }), tarea({ file: 'c.md', chat: chat('x', 'Grok', { working: true }) })], chats: [], bots: [], limite: P.LIMITE };
  const r = P.recuento(S, { ahora: AHORA });
  ok.equal(r.lista.find(x => x.id === 'local_1').carga, 2);
  ok.equal(r.porCaja['c.md'], 1);
});

test('en Hecho no hay nadie trabajando en esa caja', () => {
  const t = tarea({ status: 'done', chat: chat('local_1', 'Claude', { working: true }), ia: 'Claude', ia_desde: firma() });
  ok.equal(P.cuantosEnCaja(t, [], AHORA, P.LIMITE), 0);
  ok.equal(P.recuento({ tasks: [t], chats: [], bots: [] }, { ahora: AHORA }).n, 0);
});
