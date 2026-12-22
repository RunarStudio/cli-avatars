/** Kanban, listas del móvil, paneles inferiores e inspector. */
import { botState, el, icon, isWaiting, stateLine } from './bots.js';

export const HUMAN = 'manual';
const LABELS = {
  not_started: 'Por empezar',
  pending: 'Pendiente',
  in_progress: 'En curso',
  permanent: 'Permanente',
  done: 'Hecho',
  cancel: 'Cancelada',
};
const OPEN = ['in_progress', 'pending', 'not_started'];
const DONE_LIMIT = 10;
export const desktop = matchMedia('(min-width: 960px)');

export const statusLabel = (status) => LABELS[status] ?? status;
const byEdited = (a, b) => b.last_edited_at.localeCompare(a.last_edited_at);

/** Tareas abiertas de la persona, en el orden del bloque «Ahora». */
export const humanTasks = (store) => store.tasks()
  .filter((task) => task.engine === HUMAN && OPEN.includes(task.status))
  .sort((a, b) => OPEN.indexOf(a.status) - OPEN.indexOf(b.status) || byEdited(a, b));

/** Tareas abiertas sin dueño. */
const orphanTasks = (store) => store.tasks()
  .filter((task) => !task.engine && !task.draft && OPEN.includes(task.status))
  .sort((a, b) => OPEN.indexOf(a.status) - OPEN.indexOf(b.status) || byEdited(a, b));

/** Bots que esperan, primero el que lleva más tiempo. */
export const waitingBots = (store) => store.bots().filter(isWaiting)
  .sort((a, b) => a.last_signal_at.localeCompare(b.last_signal_at))
  .map((bot) => {
    const link = store.bindings().find((b) => b.engine === bot.engine && b.session_id === bot.session_id);
    return { bot, task: link && store.task(link.task_id) };
  });

export function createBoard(store, storage) {
  const root = document.getElementById('board');
  const app = document.getElementById('app');
  const inspector = document.getElementById('inspector');
  const scrim = document.getElementById('scrim');
  const sheet = document.getElementById('sheet');
  const cards = new Map();
  const columns = new Map();
  let current = 'in_progress';
  let showAllDone = false;
  let dragging = false;
  let menu = null;
  let opened = null;

  const mine = el('div', { class: 'mine' });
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

  /** Vínculos de una tarea, ya en palabras. */
  function links(task) {
    return store.bindings().filter((binding) => binding.task_id === task.id).map((binding) => {
      const bot = store.bots().find((b) => b.engine === binding.engine && b.session_id === binding.session_id);
      if (!bot) return { kind: 'unconfirmed', icon: 'nosignal', text: 'Sin sesión confirmada', name: store.engineLabel(binding.engine) };
      const state = botState(bot);
      return {
        ...state,
        name: bot.label,
        text: binding.level === 'project' ? `${state.text} · deducido` : state.text,
        deduced: binding.level === 'project',
        foreign: bot.engine !== task.engine,
      };
    });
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
    const waiting = model.links.some((link) => link.kind === 'waiting');
    const node = el('li', {
      class: ['card', `card--${owner}`, waiting && 'is-waiting', model.selected && 'is-selected', model.pending && 'is-pending'].filter(Boolean).join(' '),
      'data-id': model.id,
      'aria-busy': String(model.pending),
      draggable: model.draggable && !locked,
      onclick: (event) => { if (!event.target.closest('button, [role=button], .menu')) open(); },
      ondragstart: (event) => {
        dragging = true;
        event.dataTransfer.setData('text/plain', model.id);
        event.dataTransfer.effectAllowed = 'move';
        node.classList.add('is-dragging');
      },
      ondragend: () => { dragging = false; node.classList.remove('is-dragging'); render(); },
    },
    el('div', { class: 'card-top' },
      el('span', { class: `tag tag--${owner}` }, tag),
      owner === 'human' && model.open && el('span', { class: 'state state--human' }, 'Te toca'),
      model.links.map((link) => {
        const line = stateLine(link.foreign ? { ...link, text: `${link.name} · ${link.text}` } : link);
        line.classList.toggle('is-deduced', Boolean(link.deduced));
        return line;
      }),
      model.pending && el('span', { class: 'saving' }, 'Guardando…')),
    el('h3', {}, el('span', {
      class: 'card-title', role: 'button', tabIndex: 0, 'data-k': 'open',
      onclick: open,
      onkeydown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
      },
    }, model.title)),
    el('div', { class: 'card-foot' },
      el('span', { class: 'meta' }, model.projects.map((name) => el('span', {}, name)), model.tags.map((name) => el('span', {}, `#${name}`))),
      model.readOnly && el('span', { class: 'lock' }, icon('lock'), 'Notion'),
      owner === 'none' && !locked && el('span', { class: 'anchor' }, el('button', {
        class: 'small assign', type: 'button', 'data-k': 'assign', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        'aria-label': `Asignar «${model.title}»`, onclick: (event) => askOwner(task(), event.currentTarget),
      }, 'Asignar')),
      !locked && el('span', { class: 'anchor' }, el('button', {
        class: 'small quiet', type: 'button', 'data-k': 'move', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        'aria-label': `Mover a… «${model.title}»`, onclick: (event) => askMove(task(), event.currentTarget),
      }, 'Mover a…', icon('chevron')))));
    return node;
  }

  function cardFor(task) {
    const model = cardModel(task);
    const signature = JSON.stringify(model);
    const known = cards.get(task.id);
    if (known?.signature === signature) return known.node;
    const node = buildCard(model);
    if (known) known.node.replaceWith(node);
    cards.set(task.id, { signature, node });
    return node;
  }

  /** Coloca los nodos en orden tocando solo los que cambian de sitio. */
  function fill(list, nodes) {
    [...list.children].forEach((child) => { if (!nodes.includes(child)) child.remove(); });
    nodes.forEach((node, index) => {
      if (list.children[index] !== node) list.insertBefore(node, list.children[index] ?? null);
    });
  }

  // Columnas

  function buildColumn(status) {
    const list = el('ul', { class: 'cards' });
    const count = el('span', { class: 'count' });
    const empty = el('p', { class: 'empty' }, status === 'done' ? 'Lo que termines aparecerá aquí.' : 'Nada por aquí.');
    const more = el('button', { class: 'quiet more', type: 'button', onclick: () => { showAllDone = true; render(); } });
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
        if (!dragging) return;
        event.preventDefault();
        node.classList.add('is-target');
      },
      ondragleave: (event) => { if (!node.contains(event.relatedTarget)) node.classList.remove('is-target'); },
      ondrop: (event) => {
        event.preventDefault();
        node.classList.remove('is-target');
        dragging = false;
        const task = store.task(event.dataTransfer.getData('text/plain'));
        if (task && task.status !== status) store.patch(task.id, { status });
      },
    }, el('h2', {}, statusLabel(status), count), status !== 'done' && input, list, empty, more);
    const segment = el('button', { type: 'button', onclick: () => { current = status; render(); } });
    columns.set(status, { node, list, count, empty, more, segment });
  }

  function renderKanban(tasks) {
    const wanted = store.columns();
    if ([...columns.keys()].join() !== wanted.join()) {
      columns.clear();
      wanted.forEach(buildColumn);
      if (!columns.has(current)) [current] = wanted;
      kanban.replaceChildren(...[...columns.values()].map((column) => column.node));
      picker.replaceChildren(...[...columns.values()].map((column) => column.segment));
    }
    columns.forEach((column, status) => {
      let shown = tasks.filter((task) => task.status === status);
      const total = shown.length;
      if (status === 'done') {
        shown.sort(byEdited);
        if (!showAllDone) shown = shown.slice(0, DONE_LIMIT);
      } else {
        shown.sort((a, b) => (b.engine === HUMAN) - (a.engine === HUMAN));
      }
      fill(column.list, shown.map(cardFor));
      column.count.textContent = total;
      column.empty.hidden = total > 0;
      column.more.hidden = shown.length === total;
      column.more.textContent = `Ver más (${total - shown.length})`;
      column.node.classList.toggle('is-current', status === current);
      column.segment.setAttribute('aria-pressed', String(status === current));
      column.segment.replaceChildren(statusLabel(status), el('span', { class: 'count' }, String(total)));
    });
  }

  function renderMine() {
    const waiting = waitingBots(store);
    const own = humanTasks(store);
    const group = (title, items) => items.length > 0 && [el('h2', {}, title, el('span', { class: 'count' }, String(items.length))), el('ul', { class: 'cards' }, items)];
    const nodes = [
      group('Bots que te esperan', waiting.map(({ bot, task }) => (task ? cardFor(task)
        : el('li', { class: 'card is-waiting' }, el('div', { class: 'card-top' }, el('span', { class: 'tag tag--ai' }, bot.label), stateLine(botState(bot))), el('p', { class: 'meta' }, el('span', {}, 'Responde en su sesión')))))),
      waiting.length + own.length === 0 && el('p', { class: 'empty' }, 'Nada te espera.'),
      group('Tus tareas', own.map(cardFor)),
      group('Sin asignar', orphanTasks(store).map(cardFor)),
    ].flat().filter(Boolean);
    mine.replaceChildren(...nodes);
  }

  function render() {
    if (dragging || menu) return;
    const { activeElement } = document;
    const focused = activeElement?.closest?.('.card[data-id]');
    const key = activeElement?.dataset?.k;
    const tasks = store.tasks().filter((task) => task.on_kanban);
    const inMine = !desktop.matches && document.body.dataset.tab === 'mine';
    renderKanban(inMine ? [] : tasks);
    if (inMine) renderMine(); else mine.replaceChildren();
    const ids = new Set(tasks.map((task) => task.id));
    cards.forEach((_, id) => { if (!ids.has(id)) cards.delete(id); });
    if (focused && key && document.activeElement !== activeElement) focusCard(focused.dataset.id, key);
    renderInspector();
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
      if (value) onAdd(value);
    };
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) add(); });
    input.addEventListener('change', add);
    return input;
  }

  const chip = (text, label, onRemove) => el('li', { class: 'chip' }, text, onRemove
    && el('button', { type: 'button', 'aria-label': `Quitar ${label} ${text}`, onclick: onRemove }, icon('close')));

  function buildInspector(id) {
    const task = () => store.task(id);
    const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();
    const asRefs = (projects) => projects.map((p) => (p.id ? { id: p.id } : { title: p.title }));
    const saveTitle = () => {
      const value = title.value.trim();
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
    const notice = el('p', { class: 'locked' }, icon('lock'), 'Esta tarea se edita en Notion.');
    const archive = el('button', { class: 'archive', type: 'button', onclick: () => { closeInspector(); store.archive(id); } }, icon('archive'), 'Archivar');
    const saving = el('span', { class: 'saving' }, 'Guardando…');
    inspector.replaceChildren(
      el('div', { class: 'panel-head' }, el('h2', {}, 'Tarea'), saving,
        el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar', onclick: () => closeInspector() }, icon('close'))),
      el('div', { class: 'panel-body' }, notice, field('Título', title), field('Columna', status), field('Asignada a', engine),
        el('div', { class: 'field' }, el('span', {}, 'Proyectos'), projects, addProject, known),
        el('div', { class: 'field' }, el('span', {}, 'Etiquetas'), tags, addTag),
        el('div', { class: 'field' }, el('span', {}, 'Bots vinculados'), bots), archive),
    );

    const sync = (control, value) => { if (document.activeElement !== control) control.value = value; };
    let signature = '';
    return () => {
      const now = task();
      const locked = store.readOnly(now);
      const linked = links(now);
      saving.hidden = !now.pending;
      sync(title, now.title);
      status.value = now.status;
      engine.value = now.engine ?? '';
      const next = JSON.stringify([now.projects, now.tags, linked, locked, store.projects()]);
      if (next === signature) return;
      signature = next;
      notice.hidden = !locked;
      [title, status, engine, addProject, addTag, archive].forEach((control) => { control.disabled = locked; });
      known.replaceChildren(...store.projects().map((p) => el('option', { value: p.title })));
      projects.replaceChildren(...now.projects.map((p) => chip(p.title ?? 'Proyecto sin nombre', 'el proyecto', !locked && (() => {
        store.patch(id, { projects: asRefs(task().projects.filter((other) => other.id !== p.id || other.title !== p.title)) });
        addProject.focus();
      }))));
      tags.replaceChildren(...now.tags.map((tag) => chip(tag, 'la etiqueta', !locked && (() => {
        store.patch(id, { tags: task().tags.filter((other) => other !== tag) });
        addTag.focus();
      }))));
      bots.replaceChildren(...(linked.length
        ? linked.map((link) => el('li', {}, el('strong', {}, link.name), stateLine(link)))
        : [el('li', { class: 'empty' }, 'Ninguno.')]));
    };
  }

  function renderInspector() {
    if (!opened) return;
    if (store.task(opened.id)) opened.update();
    else closeInspector();
  }

  function openTask(id, returnTo) {
    closeSheet();
    if (!store.task(id)) return;
    opened = { id, returnTo };
    opened.update = buildInspector(id);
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
    const { id, returnTo } = opened;
    opened = null;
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
