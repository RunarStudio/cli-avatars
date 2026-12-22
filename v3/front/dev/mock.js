/** Cliente en memoria que hace de back: valida, calcula y emite los mismos eventos. */
const STATUSES = ['not_started', 'pending', 'in_progress', 'permanent', 'done', 'cancel'];
const OFF_KANBAN = ['permanent', 'cancel'];
const HUMAN = 'manual';
const CREATE_FIELDS = ['title', 'status', 'engine', 'projects', 'tags', 'next_action', 'notes', 'checklist'];
const KINDS = ['decide', 'approve', 'reply', 'manual'];
const PATCH_FIELDS = [...CREATE_FIELDS, 'archived'];
const FIXTURES = ['daily', 'load', 'notion', 'conflicts'];
const ACTIVITY = [['thinking', null], ['busy', 'Read'], ['busy', 'Edit'], ['blocked', null], ['busy', 'Bash'], ['idle', null]];
const SKINS = ['clean', 'signal_deck', 'paper_town']; // las de v3/skins; aquí se apunta la que se añada
const ISO = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;

const fail = (status, code, message) => { throw { status, code, message }; };
const stamp = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

const isText = (low, high) => (value) => typeof value === 'string' && [...value].length >= low && [...value].length <= high;
const isList = (rule) => (value) => Array.isArray(value) && value.every(rule);
/** Objeto con esas claves y ninguna más; las que acaban en «?» pueden faltar. */
const isShape = (rules) => (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every((key) => key in rules || `${key}?` in rules)
  && Object.entries(rules).every(([key, rule]) => (key.endsWith('?') && !(key.slice(0, -1) in value)) || rule(value[key.replace('?', '')]));
const isAction = isShape({
  kind: (value) => KINDS.includes(value),
  summary: (value) => isText(1, 200)(value) && !/[\r\n]/.test(value),
  'prompt?': isText(0, 4000),
  'options?': isList(isShape({ id: isText(1, 64), label: isText(1, 200) })),
  'link?': isText(1, 2000),
});
const isChecklist = isList(isShape({ id: isText(1, 64), text: isText(1, 500), done: (value) => typeof value === 'boolean' }));

function shiftDates(value, offset) {
  if (Array.isArray(value)) return value.map((item) => shiftDates(item, offset));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shiftDates(item, offset)]));
  }
  return typeof value === 'string' && ISO.test(value) ? stamp(Date.parse(value) + offset) : value;
}

const asked = new URLSearchParams(location.search).get('fixture');
const fixtureName = FIXTURES.includes(asked) ? asked : FIXTURES[0];

async function loadFixture() {
  const response = await fetch(new URL(`./fixtures/snapshot.${fixtureName}.json`, import.meta.url));
  const fixture = await response.json();
  return shiftDates(fixture, Date.now() - Date.parse(fixture.generated_at));
}

export function createClient() {
  const panel = createPanel({ onCut: cut, onJump: () => { simulate(true); simulate(); }, onActivity: () => simulate() });
  const listeners = new Set();
  const ready = loadFixture();
  let db;
  let step = 0;
  ready.then((fixture) => { db = fixture; });

  const emit = (type, data) => {
    if (panel.isCut()) return;
    const event = structuredClone({ type, rev: db.rev, data });
    listeners.forEach((listener) => setTimeout(() => { if (listeners.has(listener)) listener.onEvent(event); }, 0));
  };

  const greet = ({ onEvent, onStatus }) => {
    onStatus('open');
    onEvent(structuredClone({ type: 'snapshot', rev: db.rev, data: db }));
  };

  function cut(on) {
    listeners.forEach((listener) => (on ? listener.onStatus('offline') : greet(listener)));
  }

  const reach = () => { if (panel.isCut()) fail(0, 'offline', 'sin conexión'); };

  /** Un bot vivo pasa al siguiente estado; en silencio, el evento se pierde. */
  function simulate(silent = false) {
    const live = db.bots.filter((bot) => bot.presence === 'live');
    if (!live.length) return;
    const bot = live[step % live.length];
    const [status, tool] = ACTIVITY[(step + Math.floor(step / live.length)) % ACTIVITY.length];
    step += 1;
    db.rev += 1;
    Object.assign(bot, { status, tool, last_signal_at: stamp() });
    if (!silent) emit('bot.upsert', bot);
  }

  const findTask = (id) => db.tasks.find((task) => task.id === id)
    || fail(404, 'not_found', 'la tarea ya no existe');
  const botOf = (binding) => db.bots.find(
    (bot) => bot.engine === binding.engine && bot.session_id === binding.session_id,
  );

  function checkBody(body, allowed) {
    if (new TextEncoder().encode(JSON.stringify(body)).length > 16384) {
      fail(413, 'too_large', 'el cambio pasa de 16 KB');
    }
    const extra = Object.keys(body).find((key) => !allowed.includes(key));
    if (extra) fail(400, 'unknown_field', `el campo «${extra}» no se admite`);
    if ('title' in body && (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 500)) {
      fail(400, 'invalid_title', 'el título debe tener entre 1 y 500 caracteres');
    }
    if ('status' in body && !STATUSES.includes(body.status)) fail(400, 'invalid_status', 'el estado no existe');
    if ('engine' in body && body.engine !== null && !db.engines.some((engine) => engine.id === body.engine)) {
      fail(400, 'invalid_engine', 'ese motor no existe');
    }
    if ('tags' in body && !(Array.isArray(body.tags) && body.tags.every((tag) => typeof tag === 'string' && tag))) {
      fail(400, 'invalid_tags', 'las etiquetas no son válidas');
    }
    if (new Set(body.tags).size !== (body.tags ?? []).length) fail(400, 'invalid_tags', 'hay etiquetas repetidas');
    if ('projects' in body && !Array.isArray(body.projects)) {
      fail(400, 'invalid_projects', 'los proyectos no son válidos');
    }
    if ('archived' in body && typeof body.archived !== 'boolean') {
      fail(400, 'invalid_archived', 'archivar solo admite sí o no');
    }
    if ((body.next_action ?? null) !== null && !isAction(body.next_action)) fail(400, 'invalid_next_action', 'lo que se pide no es válido');
    if ((body.notes ?? null) !== null && !isText(0, 20000)(body.notes)) fail(400, 'invalid_notes', 'las notas no son válidas');
    if ('checklist' in body && !isChecklist(body.checklist)) fail(400, 'invalid_checklist', 'la lista no es válida');
  }

  function resolveProject({ id, title }) {
    const known = db.tasks.flatMap((task) => task.projects);
    if (id) return known.find((p) => p.id === id) || fail(400, 'invalid_project', 'ese proyecto no existe');
    if (!title) fail(400, 'invalid_project', 'el proyecto necesita un nombre');
    return known.find((p) => p.title?.toLowerCase() === title.toLowerCase()) || { id: crypto.randomUUID(), title };
  }

  function rebuildBindings() {
    const kept = db.bindings.filter((binding) => binding.session_id);
    const rules = db.tasks
      .filter((task) => !task.archived && task.status === 'in_progress' && task.engine && task.engine !== HUMAN)
      .filter((task) => !kept.some((binding) => binding.task_id === task.id))
      .map((task) => {
        const key = `${task.id}|${task.engine}:-`;
        return db.bindings.find((binding) => binding.key === key) || {
          key, task_id: task.id, engine: task.engine, session_id: null, level: 'engine', source: 'rule', created_at: stamp(),
        };
      });
    db.bindings = [...kept, ...rules];
  }

  function computeWip() {
    const active = db.tasks.filter((task) => !task.archived && task.status === 'in_progress');
    const live = db.bots.filter((bot) => bot.presence === 'live');
    const linked = db.bindings.map((binding) => ({ ...binding, bot: botOf(binding) }));
    const projectIds = [...new Set(active.flatMap((task) => (task.projects.length ? task.projects.map((p) => p.id) : [null])))];
    const mismatches = [];
    active.filter((task) => task.engine && task.engine !== HUMAN && !linked.some((l) => l.bot && l.task_id === task.id))
      .forEach((task) => mismatches.push({ kind: 'in_progress_without_bot', task_id: task.id, bot_key: null }));
    linked.filter((link) => link.bot).forEach(({ bot, task_id }) => {
      const task = findTask(task_id);
      if (task.status !== 'in_progress') mismatches.push({ kind: 'bot_on_inactive_task', task_id, bot_key: bot.bot_key });
      if (task.engine !== bot.engine) mismatches.push({ kind: 'engine_differs', task_id, bot_key: bot.bot_key });
    });
    return {
      tasks_in_progress: active.length,
      tasks_working_now: active.filter((task) => linked.some((l) => l.task_id === task.id && l.bot?.presence === 'live')).length,
      bots_live: live.length,
      bots_stale: db.bots.filter((bot) => bot.presence === 'stale').length,
      bots_unbound: live.filter((bot) => !linked.some((l) => l.bot === bot)).length,
      by_engine: Object.fromEntries(db.engines.map(({ id }) => [id, {
        tasks_in_progress: active.filter((task) => task.engine === id).length,
        bots_live: live.filter((bot) => bot.engine === id).length,
      }])),
      by_project: projectIds.map((id) => ({
        project_id: id,
        tasks_in_progress: active.filter((task) => (id ? task.projects.some((p) => p.id === id) : !task.projects.length)).length,
      })),
      mismatches,
    };
  }

  function publish(type, data) {
    rebuildBindings();
    db.wip = computeWip();
    db.rev += 1;
    if (type) emit(type, data);
    emit('bindings', db.bindings);
    emit('wip', db.wip);
  }

  async function write(method, path, body, run) {
    const failing = panel.takeFailure();
    panel.record(method, path, body);
    await ready;
    await wait(panel.latency());
    reach();
    if (failing) fail(503, 'unavailable', 'el servidor no responde');
    return structuredClone(run());
  }

  function assignFields(task, body) {
    const fields = { ...body };
    if (body.title !== undefined) fields.title = body.title.trim();
    if (body.projects) fields.projects = body.projects.map(resolveProject);
    Object.assign(task, fields);
    ['next_action', 'notes'].forEach((key) => { if (task[key] === null) delete task[key]; });
    if (!task.checklist?.length) delete task.checklist;
    task.on_kanban = !OFF_KANBAN.includes(task.status);
    task.last_edited_at = stamp();
  }

  return {
    pair: async () => {},
    session: async () => ({ csrf: 'mock' }),
    async snapshot() {
      await ready;
      await wait(panel.latency());
      reach();
      return structuredClone(db);
    },
    subscribe(listener) {
      listeners.add(listener);
      ready.then(() => setTimeout(() => {
        if (!listeners.has(listener)) return;
        if (panel.isCut()) listener.onStatus('offline'); else greet(listener);
      }, 0));
      return () => listeners.delete(listener);
    },
    createTask: (body) => write('POST', 'api/tasks', body, () => {
      checkBody(body, CREATE_FIELDS);
      if (!('title' in body)) fail(400, 'invalid_title', 'falta el título');
      const task = {
        id: crypto.randomUUID(), source: 'local', title: '', ai_board: true, engine: null, status: 'not_started',
        on_kanban: true, archived: false, projects: [], tags: [], url: null, last_edited_at: stamp(),
      };
      assignFields(task, body);
      db.tasks.push(task);
      publish('task.upsert', task);
      return task;
    }),
    patchTask: (id, changes) => write('PATCH', `api/tasks/${id}`, changes, () => {
      const task = findTask(id);
      if (task.source === 'notion' && db.sync.source === 'notion') {
        fail(409, 'managed_by_connector', 'esta tarea se edita en Notion');
      }
      checkBody(changes, PATCH_FIELDS);
      assignFields(task, changes);
      publish('task.upsert', task);
      return task;
    }),
    archiveTask: (id) => write('DELETE', `api/tasks/${id}`, undefined, () => {
      const task = findTask(id);
      task.archived = true;
      task.last_edited_at = stamp();
      db.bindings = db.bindings.filter((binding) => binding.task_id !== id);
      publish('task.remove', { task_id: id });
      return null;
    }),
    bind: (engine, sessionId, taskId) => write(
      'PUT', `api/bindings/${engine}/${sessionId}`, { task_id: taskId }, () => {
        findTask(taskId);
        if (!botOf({ engine, session_id: sessionId })) fail(404, 'not_found', 'ese bot ya no existe');
        db.bindings = db.bindings.filter((b) => !(b.engine === engine && b.session_id === sessionId));
        db.bindings.push({
          key: `${taskId}|${engine}:${sessionId}`, task_id: taskId, engine, session_id: sessionId,
          level: 'explicit', source: 'ui', created_at: stamp(),
        });
        publish();
        return null;
      },
    ),
    unbind: (engine, sessionId) => write('DELETE', `api/bindings/${engine}/${sessionId}`, undefined, () => {
      db.bindings = db.bindings.filter((b) => !(b.engine === engine && b.session_id === sessionId));
      publish();
      return null;
    }),
    /** Los paquetes están junto a front/: hay que servir la carpeta v3. Sirviendo solo front/ no se alcanzan. */
    async listSkins() {
      if (/^\/[^/]*$/.test(location.pathname)) return { skins: [] };
      const manifests = await Promise.all(SKINS.map((id) => fetch(`../skins/${id}/skin.json`).then((r) => r.json(), () => null)));
      return { skins: manifests.filter((manifest, index) => manifest?.id === SKINS[index]).map((manifest) => ({ manifest, has_tokens: true })) };
    },
    skinAssetUrl: (id, file) => `../skins/${encodeURIComponent(id)}/${encodeURIComponent(file)}`,
  };
}

/** Panel de desarrollo: fixture, latencia, fallos, cortes, saltos de rev, actividad y cuerpos enviados. */
function createPanel({ onCut, onJump, onActivity }) {
  const make = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const fixture = make('select', { id: 'dev-fixture' }, ...FIXTURES.map((name) => make('option', { value: name, textContent: name, selected: name === fixtureName })));
  const latency = make('input', { type: 'number', min: 0, max: 5000, step: 50, value: 250, id: 'dev-latency' });
  const failNext = make('input', { type: 'checkbox', id: 'dev-fail' });
  const offline = make('input', { type: 'checkbox', id: 'dev-cut' });
  const active = make('input', { type: 'checkbox', id: 'dev-activity' });
  const jump = make('button', { type: 'button', id: 'dev-jump', textContent: 'Saltar rev' });
  const log = make('ol', { id: 'dev-log' });
  const empty = make('p', { textContent: 'Aún no se ha enviado nada.' });
  let timer;
  fixture.addEventListener('change', () => { location.search = `?mock=1&fixture=${fixture.value}`; });
  offline.addEventListener('change', () => onCut(offline.checked));
  jump.addEventListener('click', onJump);
  active.addEventListener('change', () => {
    clearInterval(timer);
    if (active.checked) timer = setInterval(onActivity, 1500);
  });
  document.getElementById('app').append(make(
    'details', { className: 'dev', id: 'dev' },
    make('summary', { textContent: 'Datos de ejemplo · panel de desarrollo' }),
    make('div', { className: 'dev-controls' },
      make('label', {}, 'Datos ', fixture),
      make('label', {}, 'Latencia (ms) ', latency),
      make('label', {}, failNext, ' Fallar la próxima escritura'),
      make('label', {}, offline, ' Cortar la conexión'),
      make('label', {}, active, ' Simular actividad'),
      jump),
    make('h3', { textContent: 'Cuerpos enviados' }), empty, log,
  ));
  return {
    isCut: () => offline.checked,
    latency: () => Math.min(5000, Math.max(0, Number(latency.value) || 0)),
    takeFailure() {
      const failing = failNext.checked;
      failNext.checked = false;
      return failing;
    },
    record(method, path, body) {
      empty.hidden = true;
      const text = [method, path, body && JSON.stringify(body)].filter(Boolean).join(' ');
      log.prepend(make('li', {}, make('code', { textContent: text })));
    },
  };
}
