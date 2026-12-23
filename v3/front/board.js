/** Kanban, listas del móvil, paneles inferiores e inspector. */
import { fits } from './store.js';
import { HUMAN, botName, botState, cut, desktop, drag, el, fill, icon, isWaiting, morph, setAttr, setHidden, stateLine } from './bots.js';

const LABELS = {
  not_started: 'Por empezar',
  pending: 'Pendiente',
  in_progress: 'En curso',
  permanent: 'Permanente',
  done: 'Hecho',
  cancel: 'Cancelada',
};
const KINDS = { decide: 'Decidir', approve: 'Aprobar', reply: 'Responder', manual: 'Manual' };
const OPEN = ['in_progress', 'pending', 'not_started'];
const DONE_LIMIT = 10;
const PAGE = 50;

export const statusLabel = (status) => LABELS[status] ?? status;
export const kindLabel = (kind) => KINDS[kind] ?? kind;
const byEdited = (a, b) => b.last_edited_at.localeCompare(a.last_edited_at);

/** Tareas abiertas que esperan a la persona, sean suyas o le pidan algo, en el orden del bloque «Ahora». */
export const humanTasks = (store) => store.tasks()
  .filter((task) => (task.engine === HUMAN || task.next_action) && OPEN.includes(task.status))
  .sort((a, b) => OPEN.indexOf(a.status) - OPEN.indexOf(b.status) || byEdited(a, b));

/** Tareas abiertas sin dueño. */
const orphanTasks = (store) => store.tasks()
  .filter((task) => !task.engine && !task.next_action && !task.draft && OPEN.includes(task.status))
  .sort((a, b) => OPEN.indexOf(a.status) - OPEN.indexOf(b.status) || byEdited(a, b));

/** Bots que esperan, primero el que lleva más tiempo. */
export const waitingBots = (store) => store.bots().filter(isWaiting)
  .sort((a, b) => a.last_signal_at.localeCompare(b.last_signal_at))
  .map((bot) => {
    const link = store.bindings().find((b) => b.engine === bot.engine && b.session_id === bot.session_id);
    return { bot, task: link && store.task(link.task_id) };
  });

/** Enlace que se puede abrir: solo http y https. */
function webLink(text) {
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) ? url : null;
  } catch { return null; }
}

/** Renglón con fecha local para las notas. */
const noteLine = (text) => `- ${new Date().toLocaleString('sv').slice(0, 16)} · ${text.replace(/\n/g, '\n  ')}`;

function addLine(notes, line) {
  if (!notes) return line;
  return notes.includes(line) ? notes : `${notes.replace(/\n?$/, '\n')}${line}`;
}

/** Lleva lo escrito a unas notas que han crecido por el final; null si cambiaron de otra forma. */
function rebase(value, now, origins) {
  if (now === origins[0]) return value;
  const [from] = [value, ...origins].filter((text) => now.startsWith(text)).sort((a, b) => b.length - a.length);
  if (from === undefined) return null;
  const tail = now.slice(from.length);
  return value && tail && !/\n$/.test(value) && !tail.startsWith('\n') ? `${value}\n${tail}` : value + tail;
}

export function createBoard(store, storage, onNotice, onPainted) {
  const root = document.getElementById('board');
  const app = document.getElementById('app');
  const inspector = document.getElementById('inspector');
  const scrim = document.getElementById('scrim');
  const sheet = document.getElementById('sheet');
  const cards = new Map();
  const lone = new Map();
  const columns = new Map();
  let current = 'in_progress';
  const limits = new Map();
  let menu = null;
  let opened = null;
  const drafts = new Map(); // por tarea: respuesta y notas sin guardar

  const mine = el('div', { class: 'mine' });
  const calm = el('p', { class: 'empty' }, 'Nada te espera.');
  const groups = ['Bots que te esperan', 'Tus tareas', 'Sin asignar'].map((title) => {
    const count = el('span', { class: 'count' });
    return { head: el('h2', {}, title, count), count, list: el('ul', { class: 'cards' }) };
  });
  mine.append(calm, ...groups.flatMap(({ head, list }) => [head, list]));
  const picker = el('div', { class: 'segments', role: 'group', 'aria-label': 'Columna' });
  const kanban = el('div', { class: 'kanban' });
  root.append(mine, picker, kanban);

  // Paneles

  function setModal(open) {
    app.inert = open;
    scrim.hidden = !open;
    document.body.classList.toggle('has-sheet', open);
  }

  function openSheet(title, content, returnTo) {
    const heading = el('h2', { id: 'sheet-title' }, title);
    const close = el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar', onclick: () => closeSheet() }, icon('close'));
    sheet.setAttribute('aria-labelledby', 'sheet-title');
    sheet.replaceChildren(el('div', { class: 'panel-head' }, heading, close), content);
    sheet.returnTo = returnTo;
    sheet.hidden = false;
    setModal(true);
  }

  function closeSheet() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    sheet.replaceChildren();
    setModal(false);
    sheet.returnTo?.();
  }

  scrim.addEventListener('click', () => { closeSheet(); closeInspector(); });
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSheet(); });

  const focusCard = (id, key) => root.querySelector(`.card[data-id="${CSS.escape(id)}"] [data-k="${key}"]`)?.focus();

  /** Lista de opciones: menú junto al botón en escritorio, panel inferior en móvil. */
  function choose({ anchor, title, options, value, onPick }) {
    closeMenu();
    const { id } = anchor.closest('.card').dataset;
    const { k } = anchor.dataset;
    const back = () => focusCard(id, k);
    const items = options.map((option) => el('button', {
      type: 'button', role: 'menuitemradio', 'aria-checked': String(option.value === value), tabIndex: -1,
      onclick: () => {
        if (desktop.matches) closeMenu(); else closeSheet();
        if (option.value !== value) onPick(option.value);
        back();
      },
    }, el('span', { class: 'tick' }, option.value === value && icon('check')), option.label));
    const list = el('div', {
      class: 'menu', role: 'menu', 'aria-label': title,
      onkeydown: (event) => {
        const at = items.indexOf(document.activeElement);
        const next = {
          ArrowDown: (at + 1) % items.length,
          ArrowUp: (at - 1 + items.length) % items.length,
          Home: 0,
          End: items.length - 1,
        }[event.key];
        if (next !== undefined) {
          event.preventDefault();
          items[next].focus();
        } else if (desktop.matches && ['Escape', 'Tab'].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          closeMenu();
          back();
        }
      },
    }, items);
    if (desktop.matches) {
      anchor.after(list);
      anchor.setAttribute('aria-expanded', 'true');
      menu = { list, anchor };
      list.scrollIntoView({ block: 'nearest' });
    } else {
      openSheet(title, list, back);
    }
    (items.find((item) => item.getAttribute('aria-checked') === 'true') || items[0]).focus();
  }

  function closeMenu() {
    if (!menu) return;
    menu.list.remove();
    menu.anchor.setAttribute('aria-expanded', 'false');
    menu = null;
    render();
  }

  document.addEventListener('pointerdown', (event) => {
    if (menu && !menu.list.contains(event.target) && !menu.anchor.contains(event.target)) closeMenu();
  });

  const engineOptions = () => [
    ...store.engines().map((engine) => ({ value: engine.id, label: engine.label })),
    { value: null, label: 'Sin asignar' },
  ];

  const askMove = (task, anchor) => choose({
    anchor,
    title: 'Mover a…',
    value: task.status,
    options: store.columns().map((status) => ({ value: status, label: statusLabel(status) })),
    onPick: (status) => store.patch(task.id, { status }),
  });

  const askOwner = (task, anchor) => choose({
    anchor,
    title: 'Asignar a…',
    value: task.engine,
    options: engineOptions(),
    onPick: (engine) => store.patch(task.id, { engine }),
  });

  // Tarjetas

  /** Vínculos de una tarea, ya en palabras; sin nada que pedir a la persona, la de un motor externo es una espera. */
  function links(task) {
    const wait = store.isExternal(task.engine) && !task.next_action && OPEN.includes(task.status)
      && { kind: 'external', icon: 'wait', text: 'Espera externa', name: store.engineLabel(task.engine) };
    const own = store.bindings().filter((binding) => binding.task_id === task.id && !store.isExternal(binding.engine));
    return [wait, ...own.map((binding) => {
      const bot = store.bots().find((b) => b.engine === binding.engine && b.session_id === binding.session_id);
      if (!bot) return { kind: 'unconfirmed', icon: 'nosignal', text: 'Sin sesión confirmada', name: store.engineLabel(binding.engine) };
      const state = botState(bot);
      return {
        ...state,
        name: botName(store, bot),
        key: bot.bot_key,
        level: binding.level,
        text: binding.level === 'project' ? `${state.text} · deducido` : state.text,
        deduced: binding.level === 'project',
        foreign: bot.engine !== task.engine,
      };
    })].filter(Boolean);
  }

  function cardModel(task) {
    return {
      id: task.id,
      title: task.title,
      status: task.status,
      engine: task.engine,
      owner: task.engine && store.engineLabel(task.engine),
      projects: task.projects.map((project) => project.title ?? 'Proyecto sin nombre'),
      tags: task.tags,
      links: links(task),
      readOnly: store.readOnly(task),
      pending: Boolean(task.pending),
      draft: Boolean(task.draft),
      ask: task.next_action && { kind: task.next_action.kind, summary: task.next_action.summary },
      open: OPEN.includes(task.status),
      selected: opened?.id === task.id,
      draggable: desktop.matches,
    };
  }

  function buildCard(model) {
    const task = () => store.task(model.id);
    const owner = !model.engine ? 'none' : model.engine === HUMAN ? 'human' : 'ai';
    const tag = { none: 'Sin asignar', human: 'Tú', ai: model.owner }[owner];
    const locked = model.readOnly || model.draft;
    const open = () => { if (!model.draft) openTask(model.id); };
    const target = (on) => node.classList.toggle('is-target', on);
    const waiting = model.links.some((link) => link.kind === 'waiting');
    const node = el('li', {
      class: ['card', `card--${owner}`, waiting && 'is-waiting', model.selected && 'is-selected', model.pending && 'is-pending'].filter(Boolean).join(' '),
      'data-id': model.id,
      'aria-busy': String(model.pending),
      draggable: model.draggable && !locked,
      onclick: (event) => { if (!event.target.closest('button, [role=button], .menu')) open(); },
      ondragstart: (event) => {
        drag.task = model.id;
        event.dataTransfer.setData('text/plain', model.id);
        event.dataTransfer.effectAllowed = 'move';
        node.classList.add('is-dragging');
      },
      ondragend: () => { drag.task = null; node.classList.remove('is-dragging'); render(); },
      ondragover: (event) => {
        if (!drag.bot || model.draft) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'link';
        target(true);
      },
      ondragleave: (event) => { if (!node.contains(event.relatedTarget)) target(false); },
      ondrop: (event) => {
        if (!drag.bot) return;
        event.preventDefault();
        target(false);
        store.bind(drag.bot, model.id);
      },
    },
    el('div', { class: 'card-top' },
      el('span', { class: `tag tag--${owner}` }, tag),
      model.ask && el('span', { class: 'ask-kind' }, kindLabel(model.ask.kind)),
      owner === 'human' && model.open && !model.ask && el('span', { class: 'state state--human' }, 'Te toca'),
      model.links.map((link) => {
        const line = stateLine(link.foreign ? { ...link, text: `${link.name} · ${link.text}` } : link);
        line.classList.toggle('is-deduced', Boolean(link.deduced));
        if (link.key) line.dataset.bot = link.key;
        return line;
      }),
      model.status === 'done' && stateLine({ kind: 'done', icon: 'check', text: statusLabel('done') }),
      model.pending && el('span', { class: 'saving' }, 'Guardando…')),
    el('h3', {}, el('span', {
      class: 'card-title', role: 'button', tabIndex: 0, 'data-k': 'open',
      onclick: open,
      onkeydown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
      },
    }, model.title)),
    model.ask && el('p', { class: 'card-ask', title: model.ask.summary }, model.ask.summary),
    el('div', { class: 'card-foot' },
      el('span', { class: 'meta' }, model.projects.map((name) => el('span', {}, name)), model.tags.map((name) => el('span', {}, `#${name}`))),
      model.readOnly && el('span', { class: 'lock' }, icon('lock'), 'Notion'),
      owner === 'none' && !locked && el('button', {
        class: 'small assign', type: 'button', 'data-k': 'assign', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        'aria-label': `Asignar «${model.title}»`, onclick: (event) => askOwner(task(), event.currentTarget),
      }, 'Asignar'),
      !locked && el('button', {
        class: 'small quiet move', type: 'button', 'data-k': 'move', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        'aria-label': `Mover a… «${model.title}»`, onclick: (event) => askMove(task(), event.currentTarget),
      }, 'Mover a…')));
    return node;
  }

  /** Nodo de una tarea; con `dirty`, solo se repasan las marcadas. */
  function cardFor(task, dirty) {
    const known = cards.get(task.id);
    if (known && dirty && !dirty.has(task.id)) return known.node;
    const model = cardModel(task);
    const signature = JSON.stringify(model);
    if (known?.signature === signature) return known.node;
    const fresh = buildCard(model);
    if (known) morph(known.node, fresh);
    const node = known?.node ?? fresh;
    cards.set(task.id, { signature, node });
    return node;
  }

  /** Con alguien escribiendo, lo que ya se ve conserva su orden. */
  function settle(list, tasks, newcomer) {
    if (!document.activeElement?.matches('input, textarea, select')) return tasks;
    const at = new Map([...list.children].map((node, index) => [node.dataset.id, index]));
    const place = (task) => at.get(task.id) ?? newcomer;
    return [...tasks].sort((a, b) => (place(a) - place(b)) || 0);
  }

  // Columnas

  const setText = (node, text) => { if (node.textContent !== String(text)) node.textContent = text; };

  function buildColumn(status) {
    const list = el('ul', { class: 'cards' });
    const count = el('span', { class: 'count' });
    const empty = el('p', { class: 'empty' }, status === 'done' ? 'Lo que termines aparecerá aquí.' : 'Nada por aquí.');
    const more = el('button', { class: 'quiet more', type: 'button', onclick: () => { limits.set(status, limits.get(status) + PAGE); render(); } });
    const input = el('input', {
      type: 'text', maxLength: 500, placeholder: '+ Añadir tarea', autocomplete: 'off', enterKeyHint: 'done',
      'aria-label': `Añadir tarea en ${statusLabel(status)}`,
      onkeydown: (event) => {
        const title = input.value.trim();
        if (event.key !== 'Enter' || event.isComposing || !title) return;
        input.value = '';
        store.create({ title, status });
      },
    });
    const node = el('section', {
      class: 'column', 'data-status': status, 'aria-label': statusLabel(status),
      ondragover: (event) => {
        if (!drag.task) return;
        event.preventDefault();
        node.classList.add('is-target');
      },
      ondragleave: (event) => { if (!node.contains(event.relatedTarget)) node.classList.remove('is-target'); },
      ondrop: (event) => {
        if (!drag.task) return;
        event.preventDefault();
        node.classList.remove('is-target');
        const task = store.task(drag.task);
        drag.task = null;
        if (task && task.status !== status) store.patch(task.id, { status });
      },
    }, el('h2', {}, statusLabel(status), count), status !== 'done' && input, list, empty, more);
    const total = el('span', { class: 'count' });
    const segment = el('button', { type: 'button', onclick: () => { current = status; render(); } }, statusLabel(status), total);
    limits.set(status, status === 'done' ? DONE_LIMIT : PAGE);
    columns.set(status, { node, list, count, empty, more, segment, total });
  }

  function renderKanban(tasks, dirty) {
    const wanted = store.columns();
    if ([...columns.keys()].join() !== wanted.join()) {
      columns.clear();
      wanted.forEach(buildColumn);
      if (!columns.has(current)) [current] = wanted;
      kanban.replaceChildren(...[...columns.values()].map((column) => column.node));
      picker.replaceChildren(...[...columns.values()].map((column) => column.segment));
    }
    columns.forEach((column, status) => {
      const all = tasks.filter((task) => task.status === status);
      const total = all.length;
      all.sort(status === 'done' ? byEdited : (a, b) => (b.engine === HUMAN) - (a.engine === HUMAN));
      const shown = settle(column.list, all, status === 'done' ? -1 : Infinity).slice(0, limits.get(status));
      fill(column.list, shown.map((task) => cardFor(task, dirty)));
      setText(column.count, total);
      setHidden(column.empty, total > 0);
      setHidden(column.more, shown.length === total);
      setText(column.more, `Ver más (${total - shown.length})`);
      column.node.classList.toggle('is-current', status === current);
      setAttr(column.segment, 'aria-pressed', String(status === current));
      setText(column.total, total);
    });
  }

  /** Lo que espera a la persona: bots parados, tareas suyas y tareas sin dueño. */
  function renderMine(dirty) {
    const waiting = waitingBots(store);
    const own = humanTasks(store);
    const ids = new Set(waiting.map(({ task }) => task?.id));
    const lists = [
      waiting.map(({ bot, task }) => (task ? cardFor(task, dirty) : loneBot(bot))),
      own.filter((task) => !ids.has(task.id)).map((task) => cardFor(task, dirty)),
      orphanTasks(store).filter((task) => !ids.has(task.id)).map((task) => cardFor(task, dirty)),
    ].map((nodes) => [...new Set(nodes)]);
    setHidden(calm, waiting.length + own.length > 0);
    groups.forEach(({ head, count, list }, index) => {
      setHidden(head, !lists[index].length);
      setText(count, lists[index].length);
      fill(list, lists[index]);
    });
  }

  /** Tarjeta de un bot que espera sin tener tarea. */
  function loneBot(bot) {
    const fresh = buildLoneBot(bot);
    const node = lone.get(bot.bot_key) ?? fresh;
    morph(node, fresh);
    lone.set(bot.bot_key, node);
    return node;
  }

  const buildLoneBot = (bot) => el('li', { class: 'card is-waiting', 'data-bot': bot.bot_key },
    el('div', { class: 'card-top' }, el('span', { class: 'tag tag--ai' }, botName(store, bot)), stateLine(botState(bot))),
    el('p', { class: 'meta' }, el('span', {}, 'Responde en su sesión')));

  function render(dirty) {
    if (drag.task || drag.bot || menu) return;
    const { activeElement } = document;
    const focused = activeElement?.closest?.('.card[data-id]');
    const key = activeElement?.dataset?.k;
    const tasks = store.tasks().filter((task) => task.on_kanban);
    const inMine = !desktop.matches && document.body.dataset.tab === 'mine';
    renderKanban(inMine ? [] : tasks, dirty);
    if (inMine) renderMine(dirty); else groups.forEach(({ list }) => fill(list, []));
    cards.forEach(({ node }, id) => { if (!node.isConnected) cards.delete(id); });
    if (focused && key && document.activeElement !== activeElement) focusCard(focused.dataset.id, key);
    renderInspector();
    onPainted();
  }

  // Inspector

  const field = (label, control) => el('label', { class: 'field' }, el('span', {}, label), control);

  /** Campo que añade un valor con Enter o al salir. */
  function adder(label, onAdd, list) {
    const input = el('input', { type: 'text', maxLength: 80, placeholder: 'Añadir…', autocomplete: 'off', 'aria-label': label, enterKeyHint: 'done' });
    if (list) input.setAttribute('list', list);
    const add = () => {
      const value = input.value.trim();
      input.value = '';
      if (value && store.task(opened?.id)) onAdd(value);
    };
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) add(); });
    input.addEventListener('change', add);
    return input;
  }

  const chip = (text, label, onRemove) => el('li', { class: 'chip' }, text, onRemove
    && el('button', { type: 'button', 'aria-label': `Quitar ${label} ${text}`, onclick: onRemove }, icon('close')));

  /** Lo que se pide a la persona; responder lo cierra y deja la respuesta en las notas. */
  function buildAsk(id, draft) {
    let shown = null;
    let key = '';
    let open = false;
    const kind = el('span', { class: 'ask-kind' });
    const summary = el('h3');
    const prompt = el('p', { class: 'ask-prompt', tabIndex: 0 });
    const link = el('p', { class: 'ask-link' });
    const moved = el('p', { class: 'ask-moved', role: 'status' });
    const choices = el('div', { class: 'ask-choices' });
    const area = el('textarea', {
      rows: 3, value: draft.reply,
      oninput: () => {
        if (!draft.reply) draft.asked = key;
        draft.reply = area.value;
      },
    });
    const label = el('span');
    const send = el('button', { class: 'primary', type: 'button', onclick: () => sendText() });
    const box = el('div', { class: 'ask-reply' }, el('label', { class: 'field' }, label, area), send);
    const node = el('section', { class: 'ask', 'aria-label': 'Te toca' },
      el('p', { class: 'ask-head' }, 'Te toca', kind), summary, prompt, link, moved, choices, box);

    async function save(change, problem, typed, retry) {
      if (draft.sending) return;
      draft.sending = true;
      const job = store.patch(id, change, { problem: `${problem} «${cut(store.task(id)?.title ?? '', 60)}»`, retry });
      if (opened?.id === id) inspector.focus({ preventScroll: true });
      const ok = await job;
      draft.sending = false;
      if (ok && typed) Object.assign(draft, { reply: '', changes: false });
      if (opened?.id === id) opened.update();
    }

    function answer(said, typed = false) {
      const asked = key;
      const line = noteLine(`${kindLabel(shown.kind)}: «${shown.summary}» → ${said}`);
      const change = (task) => (JSON.stringify(task.next_action ?? null) === asked ? { next_action: null, notes: addLine(task.notes, line) } : null);
      const problem = 'No se envió tu respuesta a';
      // si el texto se corrigió tras el fallo, se envía el de ahora
      const retry = () => (typed && key === asked && draft.reply.trim() ? sendText() : save(change, problem, typed, retry));
      save(change, problem, typed, retry);
    }

    function sendText() {
      const text = draft.reply.trim();
      if (!text) { area.focus(); return; }
      if (open) answer(shown.kind === 'approve' ? `Pedir cambios: ${text}` : text, true); else toNotes();
    }

    function toNotes() {
      const line = noteLine(draft.reply.trim());
      save((task) => ({ notes: addLine(task.notes, line) }), 'No se guardó tu texto en', true, () => { if (draft.reply.trim()) toNotes(); });
    }

    const choice = (text, onclick, props = {}) => el('button', { class: 'choice', type: 'button', onclick, ...props }, text);
    const buttons = {
      decide: () => (shown.options ?? []).map((option) => choice(option.label, () => answer(`${option.label} [${option.id}]`))),
      approve: () => [
        choice('Aprobar', () => answer('Aprobado'), { class: 'primary' }),
        choice('Pedir cambios', () => { draft.changes = !draft.changes; opened.update(); if (draft.changes) area.focus(); }, { 'data-k': 'changes' }),
      ],
      reply: () => [],
      manual: () => [choice('Hecho', () => answer('Hecho'), { class: 'primary' })],
    };

    function update(now, locked) {
      const next = JSON.stringify(now.next_action ?? null);
      const typed = draft.reply.trim() && !draft.sending;
      const fresh = next !== key;
      shown = now.next_action ?? null;
      key = next;
      open = Boolean(shown) && (shown.kind === 'reply' || (shown.kind === 'decide' && !shown.options?.length) || (shown.kind === 'approve' && Boolean(draft.changes)));
      setHidden(node, !shown && !typed);
      if (fresh) {
        const url = shown?.link && webLink(shown.link);
        if (choices.contains(document.activeElement)) inspector.focus({ preventScroll: true });
        setHidden(kind, !shown);
        kind.textContent = shown ? kindLabel(shown.kind) : '';
        summary.textContent = shown?.summary ?? 'Ya no te piden nada aquí';
        setHidden(prompt, !shown?.prompt);
        prompt.textContent = shown?.prompt ?? '';
        prompt.scrollTop = 0;
        setHidden(link, !shown?.link);
        link.replaceChildren(url ? el('a', { href: url.href, target: '_blank', rel: 'noopener noreferrer' }, `Abrir ${url.host}`) : `Enlace que no se puede abrir: ${shown?.link}`);
        choices.replaceChildren(...(shown ? buttons[shown.kind]() : []));
        setHidden(choices, !choices.children.length);
      }
      setHidden(moved, !typed || draft.asked === key);
      setText(moved, moved.hidden ? '' : `${shown ? 'Ahora te piden otra cosa.' : 'Lo retiraron mientras escribías.'} Tu texto sigue aquí.`);
      choices.querySelector('[data-k=changes]')?.setAttribute('aria-expanded', String(open));
      setHidden(box, !open && !typed);
      setText(label, !open ? 'Tu texto' : shown.kind === 'approve' ? 'Qué cambiarías' : 'Tu respuesta');
      setText(send, !open ? 'Pasar a las notas' : shown.kind === 'approve' ? 'Enviar cambios' : 'Enviar');
      if (area.value !== draft.reply) area.value = draft.reply;
      node.querySelectorAll('button, textarea').forEach((control) => { control.disabled = locked; });
    }
    return { node, update };
  }

  /** Notas: se guardan al salir del campo; lo que llega de fuera se suma a lo que se está escribiendo. */
  function buildNotes(id, note) {
    const area = el('textarea', {
      class: 'notes', rows: 4, 'aria-label': 'Notas', placeholder: 'Contexto, enlaces, lo que quieras recordar…',
      oninput: () => { note.value = area.value; paintState(); },
      onblur: () => save(),
    });
    const state = el('span', { class: 'note-state' }, 'Sin guardar');
    const keep = el('button', { class: 'small', type: 'button', onclick: () => save() }, 'Guardar');
    const problem = el('p', { class: 'note-problem', role: 'status' });
    const clash = el('div', { class: 'note-clash' },
      el('button', { class: 'small', type: 'button', onclick: () => { note.base = remote(); note.clash = false; save(); } }, 'Guardar las mías'),
      el('button', { class: 'small', type: 'button', onclick: () => { note.base = remote(); note.value += `\n\n${note.base}`; note.clash = false; sync(); area.focus(); } }, 'Juntar las dos'));
    const node = el('section', { class: 'block', 'aria-label': 'Notas' }, el('div', { class: 'block-head' }, el('h3', {}, 'Notas'), state, keep), area, problem, clash);
    const remote = () => store.saved(id)?.notes ?? '';

    function sync() {
      const now = remote();
      const sent = note.sent === null ? [] : [note.sent];
      if (now === note.base) note.clash = false;
      else {
        const next = note.value === note.base && !sent.length ? now : rebase(note.value, now, [note.base, ...sent]);
        note.clash = next === null;
        if (!note.clash) Object.assign(note, { base: now, value: next });
      }
      if (area.value !== note.value) {
        const { selectionStart, selectionEnd, scrollTop } = area;
        area.value = note.value;
        if (document.activeElement === area) area.setSelectionRange(selectionStart, selectionEnd);
        area.scrollTop = scrollTop;
      }
      paintState();
    }

    async function save() {
      const { base, value } = note;
      if (value === base || note.sent !== null || note.clash || area.readOnly || !store.task(id) || !fits({ notes: value })) return;
      note.sent = value;
      paintState();
      const ok = await store.patch(id, (task) => {
        const notes = rebase(value, task.notes ?? '', [base]);
        return notes === null ? null : { notes };
      }, { problem: `No se guardaron las notas de «${cut(store.task(id).title, 60)}»`, retry: save });
      if (ok) sync();
      note.sent = null;
      if (ok) save();
      paintState();
    }

    function paintState() {
      const size = new TextEncoder().encode(JSON.stringify({ notes: note.value })).length / 1024;
      const big = !fits({ notes: note.value });
      const loose = note.value !== note.base && note.value !== note.sent;
      setHidden(state, !loose);
      setHidden(keep, !loose || big || note.clash);
      setHidden(problem, !loose || !(big || note.clash));
      setHidden(clash, !loose || !note.clash);
      setText(problem, problem.hidden ? '' : note.clash ? 'Cambiaron en otro sitio mientras escribías.' : `Ocupan ${size.toFixed(1).replace('.', ',')} KB y caben 16. Acórtalas para guardarlas.`);
    }

    return { node, sync, area };
  }

  function buildChecklist(id) {
    const rows = new Map();
    const count = el('span', { class: 'count' });
    const list = el('ul', { class: 'checks' });
    const title = store.task(id).title;
    const input = adder('Añadir a la checklist', (text) => {
      // randomUUID solo existe con HTTPS o en local
      const item = { id: [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(16).padStart(2, '0')).join(''), text, done: false };
      store.patch(id, ({ checklist = [] }) => ({ checklist: checklist.some((other) => other.id === item.id) ? checklist : [...checklist, item] }), { problem: `No se añadió «${text}»` });
    });
    input.maxLength = 500;

    function build(itemId) {
      const box = el('input', {
        type: 'checkbox',
        onchange: () => {
          const { checked } = box;
          store.patch(id, ({ checklist = [] }) => ({ checklist: checklist.map((item) => (item.id === itemId ? { ...item, done: checked } : item)) }), { problem: `No se marcó «${cut(text.textContent, 60)}» en «${cut(title, 60)}»` });
        },
      });
      const text = el('span');
      return { node: el('li', {}, el('label', {}, box, text)), box, text };
    }

    function update({ checklist = [] }, locked) {
      fill(list, checklist.map((item) => {
        if (!rows.has(item.id)) rows.set(item.id, build(item.id));
        const row = rows.get(item.id);
        setText(row.text, item.text);
        row.box.checked = item.done;
        row.box.disabled = locked;
        return row.node;
      }));
      input.disabled = locked;
      setHidden(count, !checklist.length);
      setText(count, `${checklist.filter((item) => item.done).length} de ${checklist.length}`);
    }
    const node = el('section', { class: 'block', 'aria-label': 'Checklist' }, el('div', { class: 'block-head' }, el('h3', {}, 'Checklist'), count), list, input);
    return { node, update, input };
  }

  function buildInspector(id) {
    const task = () => store.task(id);
    if (!drafts.has(id)) drafts.set(id, { reply: '', asked: '', changes: false, sending: false, note: { base: '', value: '', sent: null, clash: false } });
    const draft = drafts.get(id);
    const ask = buildAsk(id, draft);
    const notes = buildNotes(id, draft.note);
    const checklist = buildChecklist(id);
    const heading = el('h2');
    const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();
    const asRefs = (projects) => projects.map((p) => (p.id ? { id: p.id } : { title: p.title }));
    const saveTitle = () => {
      const value = title.value.trim();
      if (!task()) return;
      if (!value) title.value = task().title;
      else if (value !== task().title) store.patch(id, { title: value });
    };
    const title = el('textarea', {
      rows: 2, maxLength: 500, enterKeyHint: 'done', onchange: saveTitle,
      onkeydown: (event) => {
        if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); title.blur(); }
        if (event.key === 'Escape' && title.value !== task().title) { event.stopPropagation(); title.value = task().title; }
      },
    });
    const status = el('select', { onchange: () => store.patch(id, { status: status.value }) },
      Object.keys(LABELS).map((value) => el('option', { value }, store.columns().includes(value) ? LABELS[value] : `${LABELS[value]} (sale del tablero)`)));
    const engine = el('select', { onchange: () => store.patch(id, { engine: engine.value || null }) },
      engineOptions().map((option) => el('option', { value: option.value ?? '' }, option.label)));
    const known = el('datalist', { id: 'known-projects' });
    const projects = el('ul', { class: 'chips' });
    const addProject = adder('Añadir proyecto', (value) => {
      if (task().projects.some((p) => p.title && sameText(p.title, value))) return;
      const match = store.projects().find((p) => sameText(p.title, value));
      store.patch(id, { projects: [...asRefs(task().projects), match ? { id: match.id } : { title: value }] });
    }, 'known-projects');
    const tags = el('ul', { class: 'chips' });
    const addTag = adder('Añadir etiqueta', (value) => {
      const tag = value.replace(/^#/, '');
      if (tag && !task().tags.includes(tag)) store.patch(id, { tags: [...task().tags, tag] });
    });
    const bots = el('ul', { class: 'linked' });
    const linker = el('select', {
      'aria-label': 'Vincular un bot',
      onchange: () => {
        const key = linker.value;
        linker.value = '';
        store.bind(key, id);
      },
    });
    const notice = el('p', { class: 'locked' }, icon('lock'), 'Esta tarea se edita en Notion.');
    const archive = el('button', { class: 'archive', type: 'button', onclick: () => { closeInspector(); store.archive(id); } }, icon('archive'), 'Archivar');
    const saving = el('span', { class: 'saving' }, 'Guardando…');
    inspector.replaceChildren(
      el('div', { class: 'panel-head' }, heading, saving,
        el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar', onclick: () => closeInspector() }, icon('close'))),
      el('div', { class: 'panel-body' }, notice, ask.node, notes.node, checklist.node,
        el('section', { class: 'details', 'aria-label': 'Detalles' }, field('Título', title), field('Columna', status), field('Asignada a', engine),
          el('div', { class: 'field' }, el('span', {}, 'Proyectos'), projects, addProject, known),
          el('div', { class: 'field' }, el('span', {}, 'Etiquetas'), tags, addTag),
          el('div', { class: 'field' }, el('span', {}, 'Bots vinculados'), bots, linker), archive)),
    );

    let shownTitle = '';
    const seen = {};
    const when = (part, value, update) => {
      const signature = JSON.stringify(value);
      if (seen[part] !== signature) { seen[part] = signature; update(); }
    };
    const update = () => {
      const now = task();
      const locked = store.readOnly(now);
      const linked = links(now);
      saving.hidden = !now.pending;
      setText(heading, now.title);
      notes.area.readOnly = locked;
      notes.sync();
      ask.update(now, locked);
      checklist.update(now, locked);
      if (document.activeElement !== title) { shownTitle = now.title; title.value = now.title; }
      status.value = now.status;
      engine.value = now.engine ?? '';
      when('locked', locked, () => {
        notice.hidden = !locked;
        [title, status, engine, addProject, addTag, archive].forEach((control) => { control.disabled = locked; });
      });
      when('known', store.projects(), () => known.replaceChildren(...store.projects().map((p) => el('option', { value: p.title }))));
      when('projects', [now.projects, locked], () => projects.replaceChildren(...now.projects.map((p) => chip(p.title ?? 'Proyecto sin nombre', 'el proyecto', !locked && (() => {
        store.patch(id, { projects: asRefs(task().projects.filter((other) => other.id !== p.id || other.title !== p.title)) });
        addProject.focus();
      })))));
      when('tags', [now.tags, locked], () => tags.replaceChildren(...now.tags.map((tag) => chip(tag, 'la etiqueta', !locked && (() => {
        store.patch(id, { tags: task().tags.filter((other) => other !== tag) });
        addTag.focus();
      })))));
      when('linked', linked, () => bots.replaceChildren(...(linked.length
        ? linked.map((link) => el('li', {}, el('strong', {}, link.name), stateLine(link), link.level === 'explicit'
          && el('button', { class: 'small quiet', type: 'button', 'aria-label': `Soltar ${link.name}`, onclick: () => { linker.focus(); store.bind(link.key); } }, 'Soltar')))
        : [el('li', { class: 'empty' }, 'Ninguno.')])));
      const free = store.bots().filter((bot) => bot.presence !== 'ended' && !linked.some((link) => link.key === bot.bot_key && link.level === 'explicit'));
      const options = free.map((bot) => {
        const other = store.bindings().find((b) => b.engine === bot.engine && b.session_id === bot.session_id && b.task_id !== id);
        const title = other && store.task(other.task_id)?.title;
        return { value: bot.bot_key, label: `${botName(store, bot)}${title ? ` · ahora en «${cut(title, 40)}»` : ''}` };
      });
      when('free', options, () => {
        linker.replaceChildren(el('option', { value: '' }, options.length ? 'Vincular un bot…' : 'No hay más bots'), ...options.map(({ value, label }) => el('option', { value }, label)));
        linker.disabled = !options.length;
      });
    };
    const loose = () => draft.note.value !== draft.note.base && draft.note.value !== draft.note.sent;
    return {
      update,
      loose,
      /** Lo escrito que aún no tiene el servidor. */
      drafts: () => [
        document.activeElement === title && title.value.trim() !== shownTitle && title.value,
        draft.reply, draft.note.value !== draft.note.base && draft.note.value, checklist.input.value,
      ].filter((text) => text && text.trim()).map((text) => text.trim()),
    };
  }

  function renderInspector() {
    if (!opened) return;
    if (store.task(opened.id)) { opened.update(); return; }
    const texts = opened.drafts();
    closeInspector();
    onNotice({ text: `Esta tarea se archivó en otro sitio.${texts.length ? ` Escribías: ${texts.map((text) => `«${text}»`).join(' y ')}` : ''}`, action: null });
  }

  function openTask(id, returnTo) {
    closeSheet();
    if (!store.task(id)) return;
    opened = { id, returnTo, ...buildInspector(id) };
    storage.set('task', id);
    inspector.hidden = false;
    document.body.classList.add('has-inspector');
    if (!desktop.matches) setModal(true);
    render();
    inspector.scrollTop = 0;
    inspector.focus({ preventScroll: true });
  }

  function closeInspector() {
    if (!opened) return;
    if (inspector.contains(document.activeElement)) document.activeElement.blur();
    const { id, returnTo, loose } = opened;
    opened = null;
    if (store.task(id) && loose()) onNotice({ text: `Las notas de «${cut(store.task(id).title, 60)}» siguen sin guardar. Tu texto te espera al abrirla.`, ms: 8000 });
    storage.set('task', '');
    inspector.hidden = true;
    document.body.classList.remove('has-inspector');
    setModal(false);
    render();
    if (returnTo?.isConnected) returnTo.focus(); else focusCard(id, 'open');
  }

  inspector.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeInspector(); });
  desktop.addEventListener('change', () => {
    closeMenu();
    closeSheet();
    setModal(Boolean(opened) && !desktop.matches);
    render();
  });

  /** Panel de creación del móvil; propone la columna y el dueño de la pestaña abierta. */
  function openCreate(anchor) {
    const inMine = document.body.dataset.tab === 'mine';
    const title = el('input', { type: 'text', maxLength: 500, required: true, autocomplete: 'off', enterKeyHint: 'done' });
    const status = el('select', {}, store.columns().map((value) => el('option', { value }, statusLabel(value))));
    const engine = el('select', {}, engineOptions().map((option) => el('option', { value: option.value ?? '' }, option.label)));
    status.value = document.body.dataset.tab === 'doing' ? current : store.columns()[0];
    engine.value = inMine ? HUMAN : '';
    openSheet('Nueva tarea', el('form', {
      class: 'panel-body',
      onsubmit: (event) => {
        event.preventDefault();
        if (!title.value.trim()) return;
        store.create({ title: title.value.trim(), status: status.value, ...(engine.value && { engine: engine.value }) });
        closeSheet();
      },
    }, field('Título', title), field('Columna', status), field('Asignada a', engine), el('button', { class: 'primary', type: 'submit' }, 'Crear tarea')), () => anchor.focus());
    title.focus();
  }

  return { render, openTask, openCreate };
}
