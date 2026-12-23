/** Piezas de pintura compartidas, estado de cada bot, barra de WIP y banda de bots. */
const SVG = 'http://www.w3.org/2000/svg';
export const HUMAN = 'manual';
export const desktop = matchMedia('(min-width: 960px)');

/** Arrastre en marcha: id de tarea, bot_key o id de skin. Con los dos primeros, nada se repinta ni cambia de sitio. */
export const drag = { task: null, bot: null, skin: null };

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

/** Iguala los hijos de un nodo tocando solo lo distinto: foco y clics a medias sobreviven. */
export function paint(root, ...children) {
  const fresh = children.flat().filter(Boolean).map((child) => (child.nodeType ? child : new Text(child)));
  const old = [...root.childNodes];
  if (old.length !== fresh.length || old.some((node, index) => node.nodeName !== fresh[index].nodeName)) {
    // lo que va igual delante se queda: un gesto a medias no se corta
    const same = old.findIndex((node, index) => !fresh[index] || !node.isEqualNode(fresh[index]));
    const from = same < 0 ? old.length : same;
    old.slice(from).forEach((node) => node.remove());
    root.append(...fresh.slice(from));
    return;
  }
  old.forEach((node, index) => morph(node, fresh[index]));
}

/** Lleva un nodo al aspecto de otro; quien escucha en él debe leer sus datos al momento. Una figura la viste skins.js. */
export function morph(old, fresh) {
  if (old.isEqualNode(fresh)) return;
  if (old.nodeType === Node.TEXT_NODE) { old.data = fresh.data; return; }
  if (old.classList.contains('figure')) return;
  new Set([...old.getAttributeNames(), ...fresh.getAttributeNames()]).forEach((name) => {
    const value = fresh.getAttribute(name);
    if (value === null) old.removeAttribute(name);
    else setAttr(old, name, value);
  });
  paint(old, ...fresh.childNodes);
}

/** Escribe un atributo solo si cambia, para no tocar el DOM en balde. */
export const setAttr = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };
export const setHidden = (node, hidden) => { if (node.hidden !== hidden) node.hidden = hidden; };

/** Coloca los nodos en orden moviendo solo los que cambian de sitio. */
export function fill(list, nodes) {
  const { activeElement } = document;
  [...list.children].forEach((child) => { if (!nodes.includes(child)) child.remove(); });
  nodes.forEach((node, index) => {
    const there = list.children[index];
    if (there === node) return;
    if (there?.nextElementSibling === node) list.insertBefore(there, list.children[nodes.indexOf(there) + 1] ?? null);
    else list.insertBefore(node, there ?? null);
  });
  if (list.contains(activeElement) && document.activeElement !== activeElement) activeElement.focus({ preventScroll: true });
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

/** Recorta un texto largo donde solo hace de referencia. */
export const cut = (text, max = 90) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Nombre en pantalla; si otro bot se llama igual, se añade el final de su sesión que los distingue. */
export function botName(store, bot) {
  const twins = store.bots().filter((other) => other.label === bot.label && other.bot_key !== bot.bot_key);
  if (!twins.length) return bot.label;
  const id = bot.session_id;
  let size = 4;
  while (size <= id.length && twins.some((other) => other.session_id.slice(-size) === id.slice(-size))) size += 1;
  return `${bot.label} · ${twins.some((other) => other.session_id === id) ? bot.bot_key : id.slice(-size)}`;
}

const taskOf = (store, bot) => {
  const link = store.bindings().find((b) => b.engine === bot.engine && b.session_id === bot.session_id);
  return link && store.task(link.task_id);
};

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const quoted = (text) => `«${cut(text, 60)}»`;
const TIDY_LIMIT = 5;
const SYNC_ERRORS = {
  auth: 'el permiso ha caducado',
  not_shared: 'la base no está compartida',
  schema_drift: 'la base ha cambiado de forma',
  rate_limited: 'demasiadas peticiones',
  network: 'sin red',
};

/** Avisos secundarios: discrepancias del WIP, motores con problemas y tareas sin dueño. */
function tidyItems(store) {
  const mismatch = {
    in_progress_without_bot: (task) => `${quoted(task.title)} está en curso sin bot`,
    bot_on_inactive_task: (task, bot) => `${bot} trabaja en ${quoted(task.title)}, que no está en curso`,
    engine_differs: (task, bot) => `${bot} lleva ${quoted(task.title)}, que ${task.engine ? `es de ${store.engineLabel(task.engine)}` : 'no tiene dueño'}`,
  };
  const bots = new Map(store.bots().map((bot) => [bot.bot_key, bot]));
  return [
    ...store.wip().mismatches.map(({ kind, task_id, bot_key }) => {
      const task = store.task(task_id);
      const bot = bots.get(bot_key);
      // una espera externa no tiene sesión que enseñar ni que echar en falta
      if (store.isExternal(bot_key ? bot_key.split(':')[0] : task?.engine)) return null;
      return task && mismatch[kind] && { task: task_id, text: mismatch[kind](task, bot ? botName(store, bot) : 'Un bot') };
    }).filter(Boolean),
    ...store.engines().filter((engine) => engine.health === 'degraded' && !store.isExternal(engine.id))
      .map((engine) => ({ text: `${engine.label} no informa bien: su estado puede fallar` })),
    ...store.tasks().filter((task) => !task.engine && !task.draft && store.columns().includes(task.status) && task.status !== 'done')
      .map((task) => ({ task: task.id, text: `${quoted(task.title)} no tiene dueño` })),
  ];
}

/** Barra de WIP: copia los números del servidor. Debajo, «Por ordenar», plegado. */
export function createWip(root, store, openTask) {
  const totals = el('p', { class: 'wip-totals' });
  const engines = el('ul', { class: 'wip-engines', 'aria-label': 'En curso por motor' });
  const sync = el('p', { class: 'wip-sync' });
  const title = el('summary');
  const list = el('ul', {
    onclick: (event) => {
      const button = event.target.closest('[data-task]');
      if (button) openTask(button.dataset.task, button);
    },
  });
  const tidy = el('details', { class: 'tidy' }, title, list);
  root.append(totals, engines, sync, tidy);

  return () => {
    const wip = store.wip();
    const number = (count, text) => el('span', {}, el('strong', {}, String(count)), ` ${text}`);
    paint(totals,
      number(wip.tasks_in_progress, 'en curso'),
      number(wip.tasks_working_now, 'con bot'),
      number(wip.bots_stale, 'sin señal'),
      wip.bots_unbound > 0 && number(wip.bots_unbound, wip.bots_unbound === 1 ? 'bot sin tarea' : 'bots sin tarea'));

    const people = (engine) => engine.id === HUMAN;
    paint(engines, [...store.engines()].sort((a, b) => people(b) - people(a)).map((engine) => {
      const count = wip.by_engine[engine.id] ?? { tasks_in_progress: 0, bots_live: 0 };
      return el('li', { class: people(engine) && 'is-human' }, engine.label, ' ', el('strong', {}, String(count.tasks_in_progress)),
        !people(engine) && (store.isExternal(engine.id) ? ' · externa' : ` · ${plural(count.bots_live, 'vivo', 'vivos')}`));
    }));

    const { source, state, error, last_ok_at } = store.sync();
    setHidden(sync, !source || state !== 'failed');
    if (!sync.hidden) {
      paint(sync, icon('nosignal'), `Notion no se actualiza: ${SYNC_ERRORS[error] ?? 'error al leer'}${last_ok_at ? ` · última copia ${ago(last_ok_at)}` : ''}`);
    }

    const items = tidyItems(store);
    setHidden(tidy, !items.length);
    paint(title, 'Por ordenar', el('span', { class: 'count' }, String(items.length)));
    paint(list, items.slice(0, TIDY_LIMIT).map((item) => el('li', {}, item.task
      ? el('button', { class: 'quiet', type: 'button', 'data-task': item.task }, item.text)
      : el('span', {}, item.text))),
    items.length > TIDY_LIMIT && el('li', { class: 'empty' }, `y ${items.length - TIDY_LIMIT} más`));
  };
}

/** Un puesto por bot, primero los que esperan; al pulsarlo se abre su tarea y arrastrado a otra, se vincula. */
export function createBots(root, store, openTask, skins) {
  const seats = new Map();
  const empty = el('li', { class: 'empty' }, 'Ningún bot conectado.');

  function build(model) {
    const open = (event) => {
      const task = taskOf(store, store.bots().find((bot) => bot.bot_key === model.key));
      if (task) openTask(task.id, event.currentTarget);
    };
    const node = el('li', {
      'data-bot': model.key,
      draggable: model.draggable,
      ondragstart: (event) => {
        drag.bot = model.key;
        event.dataTransfer.setData('text/plain', model.name);
        event.dataTransfer.effectAllowed = 'link';
        document.body.classList.add('is-linking');
      },
      ondragend: () => { drag.bot = null; document.body.classList.remove('is-linking'); render(); },
      ondragover: (event) => { if (drag.skin) { event.preventDefault(); node.classList.add('is-target'); } },
      ondragleave: () => node.classList.remove('is-target'),
      ondrop: (event) => {
        if (!drag.skin) return;
        event.preventDefault();
        node.classList.remove('is-target');
        skins.wear(model.key, drag.skin);
      },
    }, el('div', {
      class: `bot bot--${model.state.kind}`,
      ...(model.taskId && { role: 'button', tabIndex: 0 }),
      onclick: open,
      onkeydown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(event); }
      },
    }, el('span', { class: 'figure', 'aria-hidden': 'true' }),
    el('span', { class: 'bot-text' },
      el('span', { class: 'bot-line' }, el('strong', {}, model.name), stateLine(model.state)),
      el('span', { class: 'bot-task' }, model.task))));
    return node;
  }

  function seatFor(bot) {
    const task = taskOf(store, bot);
    const model = {
      key: bot.bot_key,
      name: botName(store, bot),
      state: botState(bot),
      taskId: task?.id,
      task: task ? task.title : 'Sin tarea',
      draggable: desktop.matches && bot.presence !== 'ended',
    };
    const signature = JSON.stringify(model);
    const known = seats.get(bot.bot_key);
    if (known?.signature === signature) return known.node;
    const node = build(model);
    if (known) morph(known.node, node);
    seats.set(bot.bot_key, { signature, node: known?.node ?? node });
    return seats.get(bot.bot_key).node;
  }

  function render() {
    if (drag.task || drag.bot) return;
    const bots = store.bots().sort((a, b) => isWaiting(b) - isWaiting(a));
    const keys = new Set(bots.map((bot) => bot.bot_key));
    seats.forEach((_, key) => { if (!keys.has(key)) seats.delete(key); });
    fill(root, bots.length ? bots.map(seatFor) : [empty]);
    bots.forEach((bot) => skins.dress(seats.get(bot.bot_key).node.querySelector('.figure'), bot));
    skins.settle(keys);
  }

  return render;
}
