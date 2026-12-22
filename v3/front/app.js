/** Arranque: elige cliente, une el estado con las vistas y pinta «Ahora», pestañas y avisos. */
import { createStore } from './store.js';
import { createBoard, desktop, humanTasks, statusLabel, waitingBots } from './board.js';
import { ago, el, icon, renderBots, renderWip } from './bots.js';

const TABS = [['mine', 'Me toca', 'hand'], ['doing', 'En curso', 'board'], ['bots', 'Bots', 'bot']];
const byId = (id) => document.getElementById(id);

/** Preferencias de este dispositivo; sin almacenamiento, la página funciona igual. */
const storage = {
  get(key) { try { return localStorage.getItem(`cav3.${key}`); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`cav3.${key}`, value); } catch { /* sin permiso */ } },
};

function notify({ text, kind = 'info', ms, action }) {
  const close = () => { clearTimeout(timer); node.remove(); };
  const node = el('div', { class: `notice notice--${kind}` },
    el('p', {}, text),
    el('button', { class: 'notice-action', type: 'button', onclick: () => { close(); action.run(); } }, action.label),
    el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar aviso', onclick: close }, icon('close')));
  const timer = ms && setTimeout(close, ms);
  byId('notices').append(node);
}

function showNoServer(message) {
  byId('app').replaceChildren(el('main', { class: 'no-server' },
    el('h1', {}, 'El tablero no está conectado'),
    el('p', {}, message),
    el('a', { class: 'primary', href: '?mock=1' }, 'Abrir con datos de ejemplo')));
}

/** Todo lo que espera a la persona, en el orden del bloque «Ahora». */
function nowItems(store) {
  return [
    ...waitingBots(store).map(({ bot, task }) => ({
      kind: 'waiting',
      icon: 'hand',
      title: `${bot.label} te espera`,
      details: [task?.title, ago(bot.last_signal_at), 'Responde en su sesión'].filter(Boolean),
      short: [`${bot.label} te espera`, task?.title].filter(Boolean).join(' · '),
      taskId: task?.id,
    })),
    ...humanTasks(store).filter((task) => !task.draft).map((task) => ({
      kind: 'human',
      icon: 'person',
      title: task.title,
      details: ['Te toca', statusLabel(task.status)],
      short: `${task.title} · ${statusLabel(task.status)}`,
      taskId: task.id,
    })),
  ];
}

function renderNow(root, store, { openTask, showMine }) {
  const items = nowItems(store);
  const working = store.bots().filter((bot) => bot.presence === 'live' && ['busy', 'thinking'].includes(bot.status)).length;
  const first = items[0] ?? {
    kind: 'clear', icon: 'check', title: 'Nada te espera', details: [`${working} ${working === 1 ? 'bot trabajando' : 'bots trabajando'}`],
  };
  const rest = items.slice(1);
  const signature = JSON.stringify([first, rest]);
  if (root.signature === signature) return;
  const wasOpen = Boolean(root.querySelector('[aria-expanded=true]')) && rest.length > 0;
  const focused = root.contains(document.activeElement) && document.activeElement.dataset.k;
  root.signature = signature;
  root.className = `now now--${first.kind}`;

  const list = el('ul', { class: 'now-rest', hidden: !wasOpen }, rest.map((item) => el('li', {}, item.taskId
    ? el('button', { class: 'quiet', type: 'button', onclick: (event) => openTask(item.taskId, event.currentTarget) }, icon(item.icon), item.short)
    : el('span', {}, icon(item.icon), item.short))));
  const more = rest.length > 0 && el('button', {
    class: 'quiet now-more', type: 'button', 'data-k': 'more', 'aria-expanded': String(wasOpen),
    onclick: () => {
      if (!desktop.matches) { showMine(); return; }
      list.hidden = !list.hidden;
      more.setAttribute('aria-expanded', String(!list.hidden));
    },
  }, `y ${rest.length} más`);
  root.replaceChildren(
    el('span', { class: 'now-icon' }, icon(first.icon)),
    el('div', { class: 'now-text' },
      el('p', { class: 'now-kicker' }, 'Ahora'),
      el('p', { class: 'now-title' }, first.title),
      el('p', { class: 'now-details' }, first.details.map((text) => el('span', {}, text)))),
    el('div', { class: 'now-actions' }, more, first.taskId && el('button', {
      class: 'primary', type: 'button', 'data-k': 'see', onclick: (event) => openTask(first.taskId, event.currentTarget),
    }, 'Ver tarea')),
    list,
  );
  if (focused) root.querySelector(`[data-k="${focused}"]`)?.focus();
}

function createTabs(onSelect) {
  const buttons = TABS.map(([id, label, name]) => el('button', { type: 'button', onclick: () => select(id) }, icon(name), label));
  const select = (id) => {
    document.body.dataset.tab = id;
    storage.set('tab', id);
    buttons.forEach((button, index) => button.setAttribute('aria-current', TABS[index][0] === id ? 'page' : 'false'));
    onSelect();
  };
  byId('app').append(el('nav', { class: 'tabs', 'aria-label': 'Vistas' }, buttons));
  return select;
}

async function start() {
  const mock = new URLSearchParams(location.search).get('mock') === '1';
  const { createClient } = await import(mock ? './dev/mock.js' : './api.js');
  const store = createStore(createClient());
  let board;
  let selectTab;

  const render = () => {
    if (!board) {
      board = createBoard(store, storage);
      selectTab = createTabs(() => { render(); scrollTo(0, 0); });
      byId('app').append(el('button', { class: 'fab', type: 'button', 'aria-label': 'Nueva tarea', onclick: (event) => board.openCreate(event.currentTarget) }, icon('plus')));
      const tab = storage.get('tab');
      const task = desktop.matches && storage.get('task');
      selectTab(TABS.some(([id]) => id === tab) ? tab : 'mine');
      document.body.classList.add('is-ready');
      if (task) board.openTask(task);
      return;
    }
    renderNow(byId('now'), store, { openTask: board.openTask, showMine: () => selectTab('mine') });
    renderWip(byId('wip'), store.wip());
    renderBots(byId('bots').firstElementChild, store, board.openTask);
    board.render();
  };

  await store.start({ onChange: render, onNotice: notify });
  setInterval(() => { if (!document.hidden) render(); }, 30000);
}

start().catch((error) => showNoServer(error.message ?? 'No se pudo cargar el tablero.'));
