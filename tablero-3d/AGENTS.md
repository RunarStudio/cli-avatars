# Tablero 3D: guía para la IA que lo administre

Panel local de tareas en 3D y de las IAs que trabajan en cada una. Esta carpeta es autocontenida: no depende de notas, vaults ni rutas de un equipo concreto.

## Abrir y parar
- Doble clic en `Abrir Tablero.cmd` (Windows), o `node server.js` / `node server.js --tasks ./tasks`. Deja el proceso en marcha; al pararlo, se cierra. Dirección por defecto: http://localhost:8770
- `EADDRINUSE` al arrancar: ya hay uno abierto en ese puerto. Usa ese, o cambia `--port`.
- Necesita Node, y conexión a internet para cargar three.js 0.160.0 desde jsDelivr. No hay `npm install` ni compilación.

## Configuración
Copia `config.example.json` a `config.json` (este último no se versiona) y ajusta solo lo que necesites.

| Campo | Uso |
|---|---|
| `owner` | Nombre del dueño del tablero. Por defecto `Me`. Las tareas nuevas nacen con `toca` igual a este valor |
| `port` | Puerto local. Por defecto `8770` |
| `tasksDir` | Carpeta de notas `.md`. Por defecto `./tasks` |
| `vaultName` | Nombre opcional de un vault de Obsidian, solo para el botón de abrir la nota |
| `chatRegisterPath` | Markdown opcional con una tabla de chats antiguos |
| `defaultArea` | Texto opcional que se escribe en `area:` al crear una nota |
| `claudeBin` | Ruta opcional al CLI de Claude. Si falta, se usa `CLAUDE_BIN` o `claude` en el `PATH` |
| `trackers` | Prefijos de ticket y plantilla de URL (`{id}`, `{prefix}`, `{n}`) |
| `prs.urlTemplate` | Plantilla de URL de PR (`{n}`) |
| `prs.prsFile` | JSON local opcional con PRs abiertas. El tablero no llama a ningún tracker |

Prioridad: flags `--tasks`, `--port`, `--config` → variables `TABLERO_TASKS_DIR`, `TABLERO_PORT`, `TABLERO_CONFIG`, `CLAUDE_BIN` → `config.json` → valores por defecto.

Sin `config.json`, el tablero arranca igual: dueño `Me`, tareas en `./tasks` (se crea si no existe) y sin enlaces de tickets ni PRs.

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html` | Toda la página: escena 3D, panel, arrastre, cámara, enlaces |
| `avatares.js` | Avatares 3D de los bots: pieles, figura, esqueleto y gestos. `index.html` solo llama a `posar()`, `tick()` y `fuera()` |
| `server.js` | Servidor en 127.0.0.1. Lee y escribe las notas, y une chats, bots y refs en `/api/state` |
| `config.js` | Carga flags, entorno y `config.json` |
| `otras-ias.js` | Actividad de Grok Bot y Cursor (solo lectura) |
| `mensajes.js` | Envía un mensaje a un chat de Claude en marcha |
| `refs.js` | Detecta PRs y tickets si hay trackers configurados; si no, no hace nada |
| `tarea.js` | Comando con el que las IAs firman tareas: `lista`, `empezar`, `soltar`, `nueva` |

Cambios en `index.html` o `avatares.js`: basta recargar la página. Cambios en otro `.js`: hay que reiniciar el servidor. Un archivo nuevo para la página necesita su propia línea en `server.js`: solo se sirven `/`, `/avatares.js` y `/api/*`.

## Datos
La fuente de verdad son las notas `tasksDir/*.md` con `type: task`. No hay base de datos. El repositorio no incluye notas de ejemplo. El navegador guarda en localStorage solo cosas visuales: `huecos` (sitio de cada caja), `grupos` (desplegables) y `relevo` (chat nuevo pendiente de vincular).

| Campo | Significado |
|---|---|
| `status` | `active`, `waiting`, `parked`, `done` |
| `toca` | De quién es el turno. Con `status`, decide la zona |
| `priority` | `high`, `medium`, `low`: la fila |
| `next`, `due`, `created` | Siguiente paso, fecha límite y fecha de creación |
| `ia` | IA principal: decide qué app abren los botones |
| `chat` | Chat principal: `local_…` (Claude), `grok_…`, `cursor_…` |
| `ia_bot`, `ia_desde` | Firma: bot y hora. Solo las pone `tarea.js`; caduca a las 4 h |
| `equipo` | Otras IAs, separadas por espacios: id de chat o nombre de la IA, con `@hora` si ha firmado. Máximo 6 |
| `refs` | PRs y tickets fijados a mano, si hay trackers: `pr:123`, `PROJ-42` |

También lee, sin escribir, y solo si esas apps están en este PC:
- Chats de Claude: `%APPDATA%/Claude/claude-code-sessions` y `~/.claude/projects/*.jsonl` (contexto y resúmenes de `wrap_up`).
- Grok Bot: `%APPDATA%/Grok Bot/sand-client-persistence` (bots, grupos, mensajes recientes).
- Cursor: `~/.cursor/projects/*/agent-transcripts`.
- PRs abiertas: el archivo `prs.prsFile`, si está configurado.
- El registro de chats, si `chatRegisterPath` apunta a un archivo.

Son archivos internos de otras apps: si una actualización cambia su formato, esa parte sale vacía. Empieza por ahí si «desaparece» Grok o Cursor.

## `tarea.js`
```bash
node tarea.js lista --tasks ./tasks
node tarea.js nueva Claude "Título" --next "Siguiente paso"
node tarea.js empezar Claude "Título"
node tarea.js soltar Claude "Título" --status waiting --toca Me
```
Acepta `--tasks` y `--config`. `lista` con cero tareas termina con código 0 y no imprime nada.

## Reglas de funcionamiento
- **Brilla = trabajando ahora**, no «asignada». Claude y Cursor: actividad en 3 min. Grok: 10 min. O una firma de menos de 4 h.
- Color: naranja Claude, azul Cursor, morado Grok. Cada piso de una caja = 50k de contexto; ámbar desde 100k, rojo desde 150k.
- En los selectores del panel, de Grok solo sale el orquestador (el bot llamado «Grok»), que elige bot. Un bot concreto se asigna al arrastrarlo o en «Nueva tarea».
- Arrastrar un chat a una caja lo suma al equipo. Si no hay chat principal, o Grok está por repartir, queda como principal.
- Las cajas no cambian de sitio solas. No recolocar al refrescar.
- Sin `trackers` ni `prs` en la config, `refs.js` no detecta nada y el panel no ofrece fijar PRs ni tickets.

## Avatares
- Sale el bot que firma (`ia_bot`) o el chat de Grok vinculado, si su nombre está en `bots` de alguna piel de `PIELES`. Los demás bots siguen como antes. Con varios en una tarea sale uno: el que trabaja o, si no, el primero.
- Estado, por este orden: `done` = sentado y contento; un chat de la tarea pregunta = brazo en alto y «?»; ese bot trabaja = gafas puestas y matraz burbujeando; `parked` = dormido; si no, de pie esperando. Así nunca contradice al brillo ni a «Te pregunta».
- Otra piel es otra entrada en `PIELES`: `bots`, `cuerpo`, `accesorio`, `gafas`, `pelo` y colores. Un cuerpo nuevo va en `CUERPOS`; un accesorio nuevo, en `ACC`. No uses naranja, azul, morado, turquesa, ámbar ni rojo como color dominante: ya significan algo en el tablero.
- Coste: `tick()` dice en cuántos ms quiere el próximo fotograma. Trabajando va a ~15 fps; preguntando saluda ~3 s de cada 7; quieto, aparcado y hecho no piden ninguno. Con movimiento reducido solo cambia de pose.
- La carta deja libre la esquina inferior derecha si hay avatar (`av` en `face`), para que se lea el título.

## Mensajes
- Claude en marcha: `mensajes.js` lanza un ayudante Haiku con la única herramienta `SendMessage`. Tarda 10-30 s y tiene un coste pequeño por envío. Un chat parado no lo recibe.
- Llega como mensaje de otra sesión, no del dueño: no sirve para aprobar permisos. No lo disfraces.
- Grok (hasta 1000 caracteres), Cursor y chats nuevos: el enlace solo deja el texto escrito; hay que pulsar Intro en esa app.
- El binario de Claude se resuelve con `CLAUDE_BIN`, luego `claudeBin` de la config, luego `claude` en el `PATH`, y en Windows el fallback global de npm si existe.

## Seguridad: no quitar
- Escucha solo en 127.0.0.1, comprueba Host y Origin, y solo escribe en la carpeta de tareas.
- Cabeceras `X-Frame-Options: DENY` y `X-Content-Type-Options: nosniff`.
- Escritura atómica (`*.tmp-tablero` + rename).
- `expect` en cada escritura: si otro chat cambió la nota, responde 409 y no pisa nada.
- Todo texto de notas y chats se escapa antes de pintarse (`esc`, `inline`).
- Nada de contraseñas, tokens ni archivos de credenciales de Grok, Cursor o Claude.

## Cambiar algo sin romperlo
1. No toques archivos fuera de `tablero-3d/` salvo que el cambio lo pida.
2. Prueba con una copia de las notas, nunca con las reales: `node server.js --port 8771 --tasks "<carpeta copia>"`. El título de la página pone «PRUEBA». `tarea.js` también acepta `--tasks`.
3. Al probar botones, intercepta los enlaces para no abrir chats ni enviar mensajes de verdad.
4. Reinicia el servidor si cambiaste un `.js`, y comprueba que `/api/state` devuelve JSON con `tasks`.
5. Actualiza esta guía si cambia un campo, un archivo o una regla.
