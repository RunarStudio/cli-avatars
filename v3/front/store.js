/** Estado en memoria: lo que dice el servidor más los cambios aún sin confirmar. */
export function createStore(client) {
  const tasks = new Map();
  const bots = new Map();
  let base = { rev: -1, sync: { source: null }, engines: [], columns: [], bindings: [], wip: null };
  let pending = [];
  let queued = false;
  let nextTmp = 1;
  let onChange = () => {};
  let onNotice = () => {};

  const changed = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; onChange(); });
  };

  const load = (snapshot) => {
    const { tasks: taskList, bots: botList, ...rest } = snapshot;
    base = rest;
    tasks.clear();
    bots.clear();
    taskList.forEach((task) => tasks.set(task.id, task));
    botList.forEach((bot) => bots.set(bot.bot_key, bot));
  };

  const merge = (task) => {
    const known = tasks.get(task.id);
    if (!known || known.last_edited_at <= task.last_edited_at) tasks.set(task.id, task);
  };

  const apply = {
    snapshot: load,
    'task.upsert': merge,
    'task.remove': ({ task_id }) => tasks.delete(task_id),
    'bot.upsert': (bot) => bots.set(bot.bot_key, bot),
    'bot.remove': ({ bot_key }) => bots.delete(bot_key),
    bindings: (bindings) => { base.bindings = bindings; },
    wip: (wip) => { base.wip = wip; },
  };

  const onEvent = ({ type, rev, data }) => {
    if (!apply[type] || (type !== 'snapshot' && rev < base.rev)) return;
    apply[type](data);
    base.rev = rev;
    changed();
  };

  const projects = () => {
    const known = new Map();
    tasks.forEach((task) => task.projects.forEach((p) => p.title && known.set(p.id, p)));
    return [...known.values()];
  };

  const preview = (changes) => {
    if (!changes.projects) return changes;
    const known = projects();
    return {
      ...changes,
      projects: changes.projects.map((p) => known.find((k) => k.id === p.id) || { id: null, title: null, ...p }),
    };
  };

  const withPending = (task) => pending
    .filter((op) => op.id === task.id)
    .reduce((view, op) => ({ ...view, ...op.view, pending: true }), task);

  const allTasks = () => [
    ...[...tasks.values()].map(withPending),
    ...pending.filter((op) => op.draft).map((op) => op.draft),
  ].filter((task) => !task.archived);

  /** Pinta el cambio al instante; si falla, lo retira y ofrece reintentar. */
  async function write(op, send, failure) {
    pending.push(op);
    changed();
    try {
      const result = await send();
      return { ok: true, result };
    } catch (error) {
      onNotice({
        text: `${failure}: ${error.message || 'error inesperado'}.`,
        kind: 'error',
        action: { label: 'Reintentar', run: op.retry },
      });
      return { ok: false };
    } finally {
      pending = pending.filter((other) => other !== op);
      changed();
    }
  }

  async function create(body) {
    const id = `tmp-${nextTmp++}`;
    const draft = {
      id, source: 'local', status: base.columns[0], engine: null, tags: [], on_kanban: true, archived: false,
      last_edited_at: new Date().toISOString(), ...preview({ projects: [], ...body }), pending: true, draft: true,
    };
    const op = { id, draft, retry: () => create(body) };
    const { ok, result } = await write(op, () => client.createTask(body), `No se creó «${body.title}»`);
    if (ok) merge(result);
  }

  async function patch(id, changes) {
    const title = tasks.get(id)?.title ?? '';
    const op = { id, view: preview(changes), retry: () => patch(id, changes) };
    const { ok, result } = await write(op, () => client.patchTask(id, changes), `No se guardó «${title}»`);
    if (ok && tasks.has(id)) merge(result);
  }

  async function restore(id, title) {
    const op = { id, retry: () => restore(id, title) };
    const { ok, result } = await write(
      op, () => client.patchTask(id, { archived: false }), `No se recuperó «${title}»`,
    );
    if (ok) merge(result);
  }

  async function archive(id) {
    const { title } = tasks.get(id);
    const op = { id, view: { archived: true }, retry: () => archive(id) };
    const { ok } = await write(op, () => client.archiveTask(id), `No se archivó «${title}»`);
    if (!ok) return;
    tasks.delete(id);
    onNotice({
      text: `«${title}» archivada. Al deshacer, los vínculos con bots no se recuperan.`,
      ms: 8000,
      action: { label: 'Deshacer', run: () => restore(id, title) },
    });
  }

  return {
    async start(listeners) {
      ({ onChange, onNotice } = listeners);
      load(await client.snapshot());
      onChange();
      return client.subscribe({ onEvent, onStatus: () => {} });
    },
    create,
    patch,
    archive,
    projects,
    tasks: allTasks,
    task: (id) => allTasks().find((task) => task.id === id),
    bots: () => [...bots.values()],
    bindings: () => base.bindings,
    engines: () => base.engines,
    engineLabel: (id) => base.engines.find((engine) => engine.id === id)?.label ?? id,
    columns: () => base.columns,
    wip: () => base.wip,
    readOnly: (task) => task.source === 'notion' && base.sync.source === 'notion',
  };
}
