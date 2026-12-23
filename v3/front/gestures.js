/** Gestos: un movimiento corto por cada cambio real. El ritmo (--ms) y el alcance (--reach) salen de app.css. */
import { desktop, el, isWaiting } from './bots.js';

const MAX = 240;
const EASE = 'cubic-bezier(.3, .5, .3, 1)';

/** El doble de lo que tarda un botón; cero cuando no hay que mover nada. */
const pace = () => Math.min(MAX, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ms')) * 2) || 0;

/** Mueve un nodo una vez; no toca clases ni estilos, así que repintarlo no corta ni repite el gesto. */
export function move(id, node, frames, easing = EASE) {
  const duration = pace();
  return duration && node ? node.animate(frames, { id, duration, easing }) : null;
}

export const appear = (id, node) => move(id, node, { opacity: [0, 1] }, 'linear');

/** Funde la pantalla entera de un aspecto a otro. */
export async function crossfade(change) {
  if (!pace() || document.hidden || !document.startViewTransition) { change(); return; }
  const fade = document.startViewTransition(change);
  fade.ready.catch(() => {}); // otro cambio lo adelanta: salta al final
  await fade.updateCallbackDone;
}

const reach = (x, y) => `translate(calc(var(--reach) * ${x}px), calc(var(--reach) * ${y}px))`;
const settle = (id, node, x = 0) => move(id, node, { opacity: [0.3, 1], transform: [reach(x, -12), 'none'] });
const stamp = (id, node) => move(id, node, { opacity: [0, 0, 1], transform: ['scale(1.9)', 'scale(1.9)', 'none'], offset: [0, 0.25, 1] });
const nod = (id, node) => move(id, node, { transform: ['none', reach(0, -18), 'none'] }, 'ease-in-out');

const shown = (node) => (node?.checkVisibility() ? node : null);
const find = (selector) => [...document.querySelectorAll(selector)].find(shown);
const tab = (index) => find(`.tabs button:nth-child(${index}) .icon`);

/** Hilo que se tiende del bot a su tarea y se apaga. */
function thread(from, to) {
  const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
  const [x, y] = [a.left + a.width / 2, a.bottom];
  const [dx, dy] = [b.left + b.width / 2 - x, b.top - y];
  const line = el('i', { class: 'thread', 'aria-hidden': 'true' });
  Object.assign(line.style, { left: `${x}px`, top: `${y}px`, width: `${Math.hypot(dx, dy)}px` });
  const turn = `rotate(${Math.atan2(dy, dx)}rad)`;
  document.body.append(line);
  const run = move('link', line, [
    { opacity: 1, transform: `${turn} scaleX(0)`, easing: 'ease-out' },
    { opacity: 1, transform: `${turn} scaleX(1)`, offset: 0.55 },
    { opacity: 0, transform: `${turn} scaleX(1)` },
  ], 'linear');
  if (run) run.onfinish = run.oncancel = () => line.remove(); else line.remove();
}

/** Compara lo pintado con lo anterior y hace un gesto por cambio; llámalo con el tablero ya pintado. */
export function createGestures(store) {
  let before = null;
  let away = false;
  document.addEventListener('visibilitychange', () => { away = true; });

  const look = () => ({
    tasks: new Map(store.tasks().map((task) => [task.id, task.status])),
    waits: new Map(store.bots().map((bot) => [bot.bot_key, isWaiting(bot)])),
    links: new Map(store.bindings().filter((b) => b.session_id && !store.isExternal(b.engine))
      .map((b) => [`${b.task_id}|${b.engine}:${b.session_id}`, [b.task_id, `${b.engine}:${b.session_id}`]])),
  });
  const cardOf = (id) => find(`.card[data-id="${CSS.escape(id)}"]`);
  const botAt = (key) => find(`[data-bot="${CSS.escape(key)}"]`);

  /** La tarjeta o, si en el móvil no se ve, la columna o la pestaña a la que se fue. */
  function moved(id, from, to, refused) {
    const columns = store.columns();
    const at = columns.indexOf(to);
    if (at < 0) return;
    const card = cardOf(id);
    const place = card ?? find(`.segments button:nth-child(${at + 1}) .count`) ?? tab(2);
    if (to !== 'done' || refused) { settle('move', place, desktop.matches ? Math.sign(columns.indexOf(from) - at) * 18 : 0); return; }
    if (!card) { move('done', place, { transform: ['scale(1.9)', 'none'] }); return; }
    move('done', card, { opacity: [0.5, 1], transform: ['scale(.95)', 'none'] });
    stamp('done', card.querySelector('.state--done'));
  }

  function linked(id, key) {
    const [seat, card] = [find(`#bots [data-bot="${CSS.escape(key)}"]`), cardOf(id)];
    settle('link', seat?.querySelector('.bot-task'));
    settle('link', card?.querySelector(`[data-bot="${CSS.escape(key)}"]`));
    if (seat && card) thread(seat.querySelector('.figure'), card);
  }

  function waits(key) {
    const node = botAt(key);
    nod('wait', node ? node.querySelector('.figure, .state') ?? node : tab(1));
  }

  return () => {
    const { all, refused } = store.takeQuiet();
    const [old, now] = [before, look()];
    const still = !old || all || away;
    before = now;
    away = false;
    if (still) return;
    now.tasks.forEach((status, id) => { if (old.tasks.has(id) && old.tasks.get(id) !== status) moved(id, old.tasks.get(id), status, refused.has(id)); });
    now.links.forEach(([id, key], link) => { if (!old.links.has(link) && !refused.has(key)) linked(id, key); });
    now.waits.forEach((waiting, key) => { if (waiting && old.waits.get(key) === false) waits(key); });
  };
}
