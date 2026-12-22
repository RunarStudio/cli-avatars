/** Piezas de pintura compartidas, estado de cada bot, línea de WIP y lista de bots. */
const SVG = 'http://www.w3.org/2000/svg';

/** Crea un nodo; los textos entran siempre como nodos de texto. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && !key.includes('-')) node[key] = value;
    else node.setAttribute(key, value);
  });
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  const use = document.createElementNS(SVG, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

export function ago(iso) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  return `hace ${Math.floor(minutes / 1440)} d`;
}

const LIVE = {
  blocked: { kind: 'waiting', icon: 'hand', text: 'Te espera' },
  busy: { kind: 'working', icon: 'gear', text: 'Trabajando' },
  thinking: { kind: 'thinking', icon: 'dots', text: 'Pensando' },
  idle: { kind: 'idle', icon: 'pause', text: 'Libre' },
};

/** La presencia manda; el estado solo cuenta si el bot está vivo. */
export function botState(bot) {
  if (bot.presence === 'ended') return { kind: 'ended', icon: 'check', text: 'Terminó' };
  if (bot.presence === 'stale') {
    return { kind: 'stale', icon: 'nosignal', text: `Sin señal ${ago(bot.last_signal_at)}` };
  }
  const state = LIVE[bot.status];
  return bot.status === 'busy' && bot.tool ? { ...state, text: `${state.text} · ${bot.tool}` } : state;
}

export const isWaiting = (bot) => bot.presence === 'live' && bot.status === 'blocked';

export const stateLine = ({ kind, icon: name, text }) => el('span', { class: `state state--${kind}` }, icon(name), text);

export function renderWip(root, wip) {
  const parts = [
    [wip.tasks_in_progress, 'en curso'],
    [wip.tasks_working_now, 'con bot'],
    [wip.bots_stale, 'sin señal'],
  ];
  if (wip.bots_unbound > 0) parts.push([wip.bots_unbound, wip.bots_unbound === 1 ? 'bot sin tarea' : 'bots sin tarea']);
  root.replaceChildren(...parts.map(([count, text]) => el('span', {}, el('strong', {}, String(count)), ` ${text}`)));
}

/** Un puesto por bot, primero los que esperan; al pulsarlo se abre su tarea. */
export function renderBots(root, store, openTask) {
  const bots = store.bots().sort((a, b) => isWaiting(b) - isWaiting(a));
  const models = bots.map((bot) => {
    const link = store.bindings().find((b) => b.engine === bot.engine && b.session_id === bot.session_id);
    const task = link && store.task(link.task_id);
    const twins = bots.filter((other) => other.engine === bot.engine).length > 1;
    return {
      key: bot.bot_key,
      name: twins ? `${bot.label} · ${bot.session_id.slice(-4)}` : bot.label,
      state: botState(bot),
      taskId: task?.id,
      task: task ? task.title : 'Sin tarea',
    };
  });
  const signature = JSON.stringify(models);
  if (root.signature === signature) return;
  root.signature = signature;
  const focused = root.contains(document.activeElement) && document.activeElement.dataset.bot;
  root.replaceChildren(...(models.length ? models.map((model) => {
    const content = [
      el('span', { class: 'bot-icon' }, icon(model.state.icon)),
      el('span', { class: 'bot-text' },
        el('span', { class: 'bot-line' }, el('strong', {}, model.name), el('span', { class: 'bot-state' }, model.state.text)),
        el('span', { class: 'bot-task' }, model.task)),
    ];
    return el('li', {}, model.taskId
      ? el('button', { class: `bot bot--${model.state.kind}`, type: 'button', 'data-bot': model.key, onclick: (event) => openTask(model.taskId, event.currentTarget) }, content)
      : el('div', { class: `bot bot--${model.state.kind}` }, content));
  }) : [el('li', { class: 'empty' }, 'Ningún bot conectado.')]));
  if (focused) root.querySelector(`[data-bot="${CSS.escape(focused)}"]`)?.focus();
}
