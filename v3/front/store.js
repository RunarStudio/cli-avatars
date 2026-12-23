const MAX_BODY = 16384;

/** Motores que son una espera externa y no un bot propio; el contrato no los marca todavía. */
const EXTERNAL = ['fleet'];

/** Si un cambio cabe en una escritura (16 KB). */
export const fits = (body) => new TextEncoder().encode(JSON.stringify(body)).length <= MAX_BODY;

/** Estado en memoria: lo que dice el servidor más los cambios aún sin confirmar. */
export function createStore(client) {
  const tasks = new Map();
  const bots = new Map();
  let base = { rev: -1, sync: { source: null }, engines: [], columns: [], bindings: [], wip: null };
  let pending = [];
  let dirty = new Set();
  let quiet = { all: false, refused: new Set() };
  const queue = new Map();
  let nextTmp = 1;
  let onChange = () => {};
  let onNotice = () => {};

  // Conexión
  let link = 'connecting';
  let seenAt = null;
  let failure = null;
  let close = null;
  let request = 0;
  let syncing = null;
  let behind = false;
  let held = [];

  /** Marca lo que hay que repintar: id de tarea o bot_key; sin claves, todo. */
  const changed = (...keys) => {
    if (!keys.length) dirty = null;
    keys.forEach((key) => dirty?.add(key));
    onChange();
  };

  const botKey = ({ engine, session_id }) => `${engine}:${session_id}`;
  const keysOf = (bindings) => bindings.flatMap((binding) => [binding.task_id, botKey(binding)]);
  const near = (key) => [key, ...keysOf(base.bindings.filter((b) => b.task_id === key || botKey(b) === key))];

  const load = (snapshot) => {
    const { tasks: taskList, bots: botList, ...rest } = snapshot;
    base = rest;
    tasks.clear();
    bots.clear();
    taskList.forEach((task) => tasks.set(task.id, task));
    botList.forEach((bot) => bots.set(bot.bot_key, bot));
    seenAt = new Date();
    failure = null;
    behind = false;
    quiet.all = true;
    changed();
  };

  const merge = (task) => {
    const known = tasks.get(task.id);
    if (!known || known.last_edited_at <= task.last_edited_at) tasks.set(task.id, task);
    changed(...near(task.id));
  };

  const setBindings = (bindings) => {
    const mark = (list) => new Set(list.map((b) => `${b.key} ${b.level}`));
    const [before, after] = [mark(base.bindings), mark(bindings)];
    const moved = [
      ...base.bindings.filter((b) => !after.has(`${b.key} ${b.level}`)),
      ...bindings.filter((b) => !before.has(`${b.key} ${b.level}`)),
    ];
    base.bindings = bindings;
    changed('bindings', ...keysOf(moved));
  };

  const apply = {
    'task.upsert': merge,
    'task.remove': ({ task_id }) => { tasks.delete(task_id); changed(...near(task_id)); },
    // si entra, sale o cambia un nombre, los de los demás bots pueden necesitar repaso
    'bot.upsert': (bot) => {
      const renamed = bots.get(bot.bot_key)?.label !== bot.label;
      bots.set(bot.bot_key, bot);
      changed(...(renamed ? [] : near(bot.bot_key)));
    },
    'bot.remove': ({ bot_key }) => { bots.delete(bot_key); changed(); },
    bindings: setBindings,
    wip: (wip) => { base.wip = wip; changed('wip'); },
    sync: ({ state, job_id, error }) => { Object.assign(base.sync, { state, job_id, error }); changed('sync'); },
  };

  const run = ({ type, rev, data }) => {
    base.rev = rev;
    apply[type]?.(data);
  };

  function onEvent(event) {
    const { type, rev, data } = event;
    seenAt = new Date();
    if (type === 'ping') { changed('link'); return; }
    if (type === 'snapshot') {
      request += 1; // si había una petición en marcha, ya no manda
      held = [];
      load(data);
      return;
    }
    if (syncing) held.push(event);
    if (behind || rev < base.rev) return;
    if (rev > base.rev + 1) {
      behind = true;
      fetchSnapshot(event).catch(reopen);
      return;
    }
    run(event);
  }

  /** Pide el estado completo; después aplica los eventos que llegaron mientras tanto. */
  function fetchSnapshot(...events) {
    const mine = request += 1;
    held = events;
    const job = client.snapshot().then((snapshot) => {
      if (mine !== request) return;
      load(snapshot);
      held.filter((event) => event.rev >= snapshot.rev).forEach(run);
    }).finally(() => { if (syncing === job) syncing = null; });
    syncing = job;
    return job;
  }

  function onStatus(status) {
    link = status;
    changed('link');
  }

  /** Abre el stream de nuevo; siempre empieza con un snapshot. */
  function reopen() {
    close?.();
    close = client.subscribe({ onEvent, onStatus });
  }

  /** Una sola resincronización a la vez; devuelve si salió bien. */
  async function refresh() {
    if (link !== 'open') reopen();
    try {
      await (syncing ?? fetchSnapshot());
      failure = null;
    } catch (error) {
      failure = error;
      if (error.status === 401) link = 'unpaired';
    }
    changed('link');
    return !failure;
  }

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
    .reduce((view, op) => ({ ...view, ...op.view?.(view), pending: true }), task);

  const allTasks = () => [
    ...[...tasks.values()].map(withPending),
    ...pending.filter((op) => op.draft).map((op) => op.draft),
  ].filter((task) => !task.archived);

  const findTask = (id) => {
    const task = tasks.has(id) ? withPending(tasks.get(id)) : pending.find((op) => op.draft?.id === id)?.draft;
    return task?.archived ? undefined : task;
  };

  const bindings = () => pending.reduce((list, op) => (op.rebind ? op.rebind(list) : list), base.bindings);

  /** Pinta el cambio al instante; si falla, lo retira y ofrece reintentar. */
  async function write(op, send, problem) {
    pending.push(op);
    changed();
    try {
      const result = await send();
      return { ok: true, result };
    } catch (error) {
      quiet.refused.add(op.bot ?? op.id);
      onNotice({
        text: `${problem}: ${error.message || 'error inesperado'}.`,
        kind: 'error',
        action: !error.final && { label: 'Reintentar', run: op.retry },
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

  /**
   * Cambia una tarea y devuelve si se guardó. `change` son los campos o una función que los saca de la
   * tarea; null si ya no procede. Los cambios de una misma tarea salen de uno en uno.
   */
  function patch(id, change, { problem = `No se guardó «${tasks.get(id)?.title ?? ''}»`, retry = () => patch(id, change, { problem }) } = {}) {
    const fields = typeof change === 'function' ? change : () => change;
    const before = queue.get(id);
    const send = async () => {
      await before;
      const body = tasks.has(id) ? fields(tasks.get(id)) : null;
      if (!body) throw { message: 'la tarea cambió mientras tanto', final: true };
      if (!fits(body)) throw { status: 413, message: body.notes ? 'con las notas pasa de 16 KB, acórtalas' : 'el cambio pasa de 16 KB' };
      return client.patchTask(id, body);
    };
    const op = { id, view: (task) => preview(fields(task) ?? {}), retry };
    const job = write(op, send, problem).then(({ ok, result }) => {
      if (ok && tasks.has(id)) merge(result);
      return ok;
    });
    queue.set(id, job);
    return job;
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
    const op = { id, view: () => ({ archived: true }), retry: () => archive(id) };
    const { ok } = await write(op, () => client.archiveTask(id), `No se archivó «${title}»`);
    if (!ok) return;
    tasks.delete(id);
    changed();
    onNotice({
      text: `«${title}» archivada. Al deshacer, los vínculos con bots no se recuperan.`,
      ms: 8000,
      action: { label: 'Deshacer', run: () => restore(id, title) },
    });
  }

  /** Vincula un bot a una tarea; sin tarea, lo suelta. */
  async function bind(key, taskId) {
    const bot = bots.get(key);
    const { engine, session_id } = bot;
    const link = {
      key: `${taskId}|${key}`, task_id: taskId, engine, session_id, level: 'explicit', source: 'ui', created_at: new Date().toISOString(),
    };
    const rebind = (list) => [...list.filter((b) => botKey(b) !== key), ...(taskId ? [link] : [])];
    const send = () => (taskId ? client.bind(engine, session_id, taskId) : client.unbind(engine, session_id));
    const op = { id: taskId, bot: key, rebind, retry: () => bind(key, taskId) };
    const { ok } = await write(op, send, `No se ${taskId ? 'vinculó' : 'soltó'} ${bot.label}`);
    if (ok) setBindings(rebind(base.bindings));
  }

  return {
    async start(listeners) {
      load(await client.snapshot());
      ({ onChange, onNotice } = listeners);
      changed();
      reopen();
    },
    pause() { close?.(); close = null; link = 'connecting'; },
    resume() { if (link !== 'open') reopen(); },
    refresh,
    /** Claves cambiadas desde la última vez; null si hay que repasarlo todo. */
    takeDirty() {
      const keys = dirty;
      dirty = new Set();
      return keys;
    },
    /** Lo que no es un cambio nuevo: una carga entera, o las tareas y bots cuyo cambio se rechazó. */
    takeQuiet() {
      const taken = quiet;
      quiet = { all: false, refused: new Set() };
      return taken;
    },
    link: () => ({ state: link, seenAt, failure }),
    create,
    patch,
    archive,
    bind,
    projects,
    tasks: allTasks,
    task: findTask,
    /** La tarea como la dio el servidor, sin los cambios en camino. */
    saved: (id) => tasks.get(id),
    bots: () => [...bots.values()].filter((bot) => !EXTERNAL.includes(bot.engine)),
    bindings,
    engines: () => base.engines,
    isExternal: (engine) => EXTERNAL.includes(engine),
    engineLabel: (id) => base.engines.find((engine) => engine.id === id)?.label ?? id,
    columns: () => base.columns,
    wip: () => base.wip,
    sync: () => base.sync,
    readOnly: (task) => task.source === 'notion' && base.sync.source === 'notion',
  };
}
