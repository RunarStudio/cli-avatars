/**
 * Interfaz del cliente. dev/mock.js devuelve la misma forma; HTTP y SSE llegan en el encargo 2.
 * onEvent recibe {type, rev, data}. Los errores son {status, code, message}.
 */
const later = () => Promise.reject({
  status: 0,
  code: 'no_server',
  message: 'Todavía no hay servidor: esta versión del tablero solo funciona con datos de ejemplo.',
});

export function createClient() {
  return {
    pair: later,          // (token)
    session: later,       // () -> {csrf}
    snapshot: later,      // () -> Snapshot
    subscribe: () => () => {}, // ({onEvent, onStatus}) -> close()
    createTask: later,    // ({title, status?, engine?, projects?, tags?}) -> Task
    patchTask: later,     // (id, changes) -> Task
    archiveTask: later,   // (id)
    bind: later,          // (engine, sessionId, taskId)
    unbind: later,        // (engine, sessionId)
    listSkins: later,     // () -> {skins}
    skinAssetUrl: (id, file) => `skins/${encodeURIComponent(id)}/${encodeURIComponent(file)}`,
  };
}
