/** Arranque: elige cliente, une el estado con las vistas y pinta la barra, «Ahora», pestañas y avisos. */
import { createStore } from './store.js';
import { createSkins } from './skins.js';
import { createGestures } from './gestures.js';
import { createBoard, humanTasks, kindLabel, statusLabel, waitingBots } from './board.js';
import { ago, botName, createBots, createWip, cut, desktop, el, icon, morph, paint } from './bots.js';

const TABS = [['mine', 'Me toca', 'hand'], ['doing', 'En curso', 'board'], ['bots', 'Bots', 'bot']];
const SLEEP = 60000;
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
    action && el('button', { class: 'notice-action', type: 'button', onclick: () => { close(); action.run(); } }, action.label),
    el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar aviso', onclick: close }, icon('close')));
  const timer = ms && setTimeout(close, ms);
  byId('notices').append(node);
}

function showNoServer({ status, message }) {
  const unpaired = status === 401;
  byId('app').replaceChildren(el('main', { class: 'no-server' },
    el('h1', {}, unpaired ? 'Vuelve a emparejar' : 'El tablero no está conectado'),
    el('p', {}, unpaired ? 'Abre en este navegador el enlace completo que muestra el servidor al arrancar.'
      : `Motivo: ${message ?? 'no se pudo cargar el tablero'}. Arranca el servidor y prueba otra vez.`),
    el('div', { class: 'no-server-actions' },
      el('button', { class: 'primary', type: 'button', onclick: () => location.reload() }, 'Reintentar'),
      el('a', { class: 'quiet', href: '?mock=1' }, 'Abrir con datos de ejemplo'))));
}

/** Empareja con el token del enlace, que sale de la barra antes de usarse. */
async function pairFromUrl(client) {
  const token = location.hash.slice(1);
  if (!token) return false;
  history.replaceState(null, '', location.pathname + location.search);
  await client.pair(token);
  return true;
}

const clock = (date) => date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

/** Barra superior: si los datos son de fiar, de cuándo son y el botón para pedirlos otra vez. */
function createBar(store, client) {
  const status = byId('link');
  const spoken = byId('link-spoken');
  const button = byId('refresh');
  let busy = false;
  let done;

  const words = () => {
    const { state, seenAt, failure } = store.link();
    const since = `datos de las ${clock(seenAt)}`;
    if (state === 'unpaired') return ['bad', 'Vuelve a emparejar', since];
    if (failure) return ['bad', `No se actualizó: ${failure.message}`, since];
    if (state === 'offline') return ['bad', 'Sin conexión', since];
    if (state === 'connecting') return ['wait', 'Conectando', since];
    return ['ok', 'Al día', clock(seenAt)];
  };

  function render() {
    const [tone, text, since] = words();
    morph(status, el('p', { id: 'link', class: `link link--${tone}` }, el('strong', {}, text), el('span', { class: 'dot' }, ' · '), el('span', { class: 'since' }, since)));
    if (spoken.tone && spoken.tone !== tone && tone !== 'wait') paint(spoken, `${text} · ${since}`);
    if (tone !== 'wait') spoken.tone = tone;
  }

  const face = (name, text) => paint(button, icon(name), el('span', {}, text));
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    clearTimeout(done);
    button.setAttribute('aria-busy', 'true');
    face('refresh', 'Actualizando');
    const ok = await store.refresh();
    busy = false;
    button.removeAttribute('aria-busy');
    face(ok ? 'check' : 'nosignal', 'Actualizar');
    done = setTimeout(face, 2000, 'refresh', 'Actualizar');
    render();
    paint(spoken, status.textContent);
  });
  if (client.updateApp) {
    button.after(el('button', {
      id: 'update-app', class: 'bar-button', type: 'button',
      onclick: () => client.updateApp().catch((error) => notify({ text: `No se actualizó la app: ${error.message}.`, kind: 'error' })),
    }, 'Actualizar app'));
  }
  return render;
}

const askLine = ({ kind, summary }) => `${kindLabel(kind)}: ${cut(summary)}`;

/** Todo lo que espera a la persona, en el orden del bloque «Ahora». */
function nowItems(store) {
  const waiting = waitingBots(store);
  const listed = new Set(waiting.map(({ task }) => task?.id));
  return [
    ...waiting.map(({ bot, task }) => ({
      kind: 'waiting',
      icon: 'hand',
      title: `${botName(store, bot)} te espera`,
      details: [task && cut(task.title), task?.next_action && askLine(task.next_action), ago(bot.last_signal_at), !task?.next_action && 'Responde en su sesión'].filter(Boolean),
      short: [`${botName(store, bot)} te espera`, task && cut(task.title)].filter(Boolean).join(' · '),
      taskId: task?.id,
    })),
    ...humanTasks(store).filter((task) => !task.draft && !listed.has(task.id)).map((task) => ({
      kind: 'human',
      icon: 'person',
      title: task.title,
      details: [task.next_action ? askLine(task.next_action) : 'Te toca', statusLabel(task.status)],
      short: `${cut(task.title)} · ${task.next_action ? askLine(task.next_action) : statusLabel(task.status)}`,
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
    ? el('button', { class: 'quiet', type: 'button', 'data-k': item.taskId, onclick: (event) => openTask(item.taskId, event.currentTarget) }, icon(item.icon), el('span', {}, item.short))
    : el('span', {}, icon(item.icon), el('span', {}, item.short)))));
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
  if (focused) root.querySelector(`[data-k="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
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

/** Con la página oculta no se pinta y, pasado un minuto, se cierra el stream. */
function followVisibility(store, repaint) {
  let sleep;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(sleep);
    if (document.hidden) {
      sleep = setTimeout(store.pause, SLEEP);
    } else {
      store.resume();
      repaint();
    }
  });
}

async function start() {
  const mock = new URLSearchParams(location.search).get('mock') === '1';
  const { createClient } = await import(mock ? './dev/mock.js' : './api.js');
  const client = createClient();
  const store = createStore(client);
  let running = false;
  addEventListener('hashchange', () => pairFromUrl(client).then((paired) => {
    if (paired) running ? store.refresh() : location.reload();
  }, (error) => notify({ text: `No se emparejó: ${error.message}.`, kind: 'error' })));
  await pairFromUrl(client);

  let frame = 0;
  let paintAll = () => {};
  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(() => { frame = 0; paintAll(store.takeDirty()); });
  };
  await store.start({ onChange: schedule, onNotice: notify });
  running = true;

  const renderBar = createBar(store, client);
  const board = createBoard(store, storage, notify, createGestures(store));
  const renderWip = createWip(byId('wip'), store, board.openTask);
  const skins = createSkins({ client, store, storage });
  byId('refresh').after(skins.button);
  const renderBots = createBots(byId('bots').firstElementChild, store, board.openTask, skins);
  let selectTab;
  paintAll = (dirty) => {
    renderBar();
    if (dirty && [...dirty].every((key) => key === 'link')) return;
    renderNow(byId('now'), store, { openTask: board.openTask, showMine: () => selectTab('mine') });
    renderWip();
    renderBots();
    board.render(dirty);
  };

  selectTab = createTabs(() => { paintAll(); scrollTo(0, 0); });
  byId('app').append(el('button', { class: 'fab', type: 'button', 'aria-label': 'Nueva tarea', onclick: (event) => board.openCreate(event.currentTarget) }, icon('plus')));
  const tab = storage.get('tab');
  selectTab(TABS.some(([id]) => id === tab) ? tab : 'mine');
  document.body.classList.add('is-ready');
  const task = desktop.matches && storage.get('task');
  if (task) board.openTask(task);
  followVisibility(store, schedule);
  skins.start();
  desktop.addEventListener('change', () => paintAll());
  setInterval(() => { if (!document.hidden) paintAll(); }, 30000);
}

start().catch(showNoServer);
