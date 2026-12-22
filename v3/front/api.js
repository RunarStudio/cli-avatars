/**
 * Cliente real: HTTP y Server-Sent Events. dev/mock.js devuelve la misma forma.
 * onEvent recibe {type, rev, data}; onStatus, 'open' | 'offline' | 'unpaired'.
 * Los errores son {status, code, message}.
 */
const EVENTS = ['snapshot', 'task.upsert', 'task.remove', 'bot.upsert', 'bot.remove', 'bindings', 'wip', 'sync', 'ping'];
const TIMEOUT = 10000;
const SILENCE = 40000; // el servidor da señal cada 15 s
const MAX_DELAY = 30000;
const CAUSES = {
  400: 'el servidor no admite ese cambio',
  401: 'este navegador ya no está emparejado',
  403: 'la sesión cambió, prueba otra vez',
  404: 'el servidor no lo encuentra',
  409: 'esta tarea se edita en Notion',
  413: 'el cambio pasa de 16 KB',
};

export function createClient() {
  let csrf = null;

  async function request(method, path, body, headers = {}) {
    let response;
    let data = null;
    try {
      response = await fetch(path, {
        method, headers, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT),
        body: body && JSON.stringify(body),
      });
      const text = await response.text();
      if (response.headers.get('Content-Type')?.includes('json')) data = JSON.parse(text);
    } catch {
      throw { status: 0, code: 'offline', message: 'sin conexión' };
    }
    if (response.status === 403) csrf = null;
    if (response.ok && (data || response.status === 204)) return data;
    throw {
      status: response.status,
      code: data?.code ?? 'http_error',
      message: CAUSES[response.status] ?? `el servidor falló (${response.status})`,
    };
  }

  async function session() {
    const data = await request('GET', 'api/session');
    csrf = data.csrf;
    return data;
  }

  async function write(method, path, body) {
    if (!csrf) await session();
    return request(method, path, body, { 'Content-Type': 'application/json', 'X-CAV3-CSRF': csrf });
  }

  const taskPath = (id) => `api/tasks/${encodeURIComponent(id)}`;
  const bindingPath = (engine, sessionId) => `api/bindings/${encodeURIComponent(engine)}/${encodeURIComponent(sessionId)}`;

  /** Un solo stream; si se corta, pregunta por la sesión y reintenta cada vez más despacio. */
  function subscribe({ onEvent, onStatus }) {
    let source;
    let timer;
    let closed = false;
    let delay = 1000;
    const after = (ms, run) => { clearTimeout(timer); timer = setTimeout(run, ms); };

    async function lost() {
      clearTimeout(timer);
      source.close();
      onStatus('offline');
      const error = await session().then(() => null, (reason) => reason);
      if (closed) return;
      if (error?.status === 401) { onStatus('unpaired'); return; }
      after(delay, open);
      delay = Math.min(delay * 2, MAX_DELAY);
    }

    function open() {
      source = new EventSource('api/events');
      source.addEventListener('error', lost);
      EVENTS.forEach((type) => source.addEventListener(type, (event) => {
        after(SILENCE, lost);
        if (type === 'snapshot') { delay = 1000; onStatus('open'); }
        onEvent({ type, rev: Number(event.lastEventId), data: JSON.parse(event.data) });
      }));
      after(SILENCE, lost);
    }

    open();
    return () => { closed = true; clearTimeout(timer); source.close(); };
  }

  return {
    pair: (token) => request('POST', 'api/pair', { token }, { 'Content-Type': 'application/json' }),
    session,
    snapshot: () => request('GET', 'api/snapshot'),
    subscribe,
    createTask: (body) => write('POST', 'api/tasks', body),
    patchTask: (id, changes) => write('PATCH', taskPath(id), changes),
    archiveTask: (id) => write('DELETE', taskPath(id)),
    bind: (engine, sessionId, taskId) => write('PUT', bindingPath(engine, sessionId), { task_id: taskId }),
    unbind: (engine, sessionId) => write('DELETE', bindingPath(engine, sessionId)),
    listSkins: () => request('GET', 'api/skins'),
    skinAssetUrl: (id, file) => `skins/${encodeURIComponent(id)}/${encodeURIComponent(file)}`,
    /**
     * Gancho de «Actualizar app» (propuesta, fuera del contrato F0; hoy no hay nada conectado).
     * Con una función () => Promise, la barra muestra ese botón y la llama; sin ella, no aparece.
     */
    updateApp: null,
  };
}
