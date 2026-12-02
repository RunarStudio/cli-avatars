# DTK player: el reproductor web y la biblioteca (fases 3 y 4)

La biblioteca lista las canciones (título, BPM, duración, estado), añade un MP3 (lo procesa `dtk process` en este
ordenador, etapa a etapa), abre, renombra y quita. El reproductor toca cada canción con su partitura de batería, la
mezcla por pistas y la letra. Todo en local: el servidor solo escucha en `127.0.0.1`.

## Arrancar

```
python -m dtk serve [--library DIR] [--port 8765] [--open]
```

Abre http://127.0.0.1:8765/ (`--open` abre el navegador) y elige o añade una canción. La biblioteca por defecto es `dtk/library/`. Sin dependencias:
Python 3.10+ estándar y un navegador moderno (Chrome, Edge, Firefox); añadir canciones necesita además el entorno
de `dtk process` en el mismo Python (lo instala la carpeta portable, ver `dtk/README.md`).

## Controles

| Control | Qué hace |
|---|---|
| ▶ / espacio | Reproduce o pausa. |
| Cuenta 1·2·3·4 | Activa un compás de clics antes de sonar; empieza al principio del compás. |
| Onda | Clic: salta ahí. Arrastrar: busca. Flechas ±2 s (Mayús ±10 s), Inicio vuelve al principio (o al bucle). |
| Drum Learning | La batería en carriles de semicorcheas (platos, hi-hat, toms, caja, bombo) contando «1 e y a». |
| Music Mode | La misma batería en notación (alphaTab). |
| Quitar la batería / M | Silencia la pista de batería para tocarla tú. |
| Bajo, Voz, Resto | Silencian su pista; el deslizador de debajo ajusta su volumen. |
| Velocidad − / + | 50 % a 100 % en pasos de 5 %, sin cambiar el tono. Teclas − y +. |
| Bucle A / B / Quitar | A marca el compás actual como inicio, B el final; repite esos compases. Teclas A, B y Esc. |
| Partitura | Clic en un compás para saltar a él; el cursor sigue al audio y pasa de página solo. |
| Añadir canción | En la biblioteca: elige un MP3 o suéltalo en la página. Se ven las 5 etapas (pistas, batería, pulso, partitura, letra); el mismo MP3 otra vez no repite nada. |
| Pega un enlace | En la biblioteca: un vídeo de YouTube o una canción de Spotify → Importar. Se ve la descarga (%) y luego las 5 etapas; con Spotify, qué vídeo de YouTube se eligió. El mismo enlace otra vez abre la canción sin descargar. |
| Renombrar | En la lista de canciones: cambia el nombre (se guarda en el `meta.json` de la canción, solo en local). |
| Quitar | En la lista: pide confirmación y borra la carpeta de la canción (no el MP3 original). |
| Letra | La línea que se canta se rellena palabra a palabra; en una pausa larga sale ♪ hasta la siguiente; arrastra la barra de debajo para darle más o menos sitio. |

## Cómo está hecho

- `server.py`: `/api/songs` (canciones con partitura, mapa de tempo y las 4 pistas) y `/api/songs/<sha256>/<fichero>`
  solo para `score.alphatex`, `tempo.json`, `beats.json`, `lyrics.json`, `meta.json` y `stems/*.wav`.
  `POST /api/songs/<sha256>/title` con `{"title": "..."}` renombra (solo desde la propia página: Host y Origin locales,
  JSON). `POST /api/songs` con el MP3 en el cuerpo (nombre en `X-File-Name`) lo guarda por su SHA-256: si ya está
  procesada responde `{"id", "cached": true}`, si no pone en cola un trabajo. `POST /api/songs` con
  `{"url": "..."}` (JSON) hace lo mismo con un enlace: 400 `{"error"}` en español si no se puede importar, 200 si ese
  enlace ya es una canción lista, si no 202 con un trabajo cuyo id es el SHA-256 del enlace. `DELETE /api/songs/<sha256>` la quita
  (409 mientras se procesa). `/api/songs` devuelve también `jobs` (en cola, en curso o con error, con la etapa).
  El nombre es el que puso el usuario, si no el título ID3, si no el del fichero sin el prefijo de subida; una
  subida sin nombre (`…-liaison-<id>-<n>`) se llama «Canción N».
- `jobs.py`: una cola, un trabajo a la vez: `python -m dtk process <mp3> --library <biblioteca>` en un proceso hijo;
  la etapa en curso sale de sus líneas `<etapa>: … s` / `<etapa>: cached`.
- La intro (compases sin batería) es una sola fila en Drum Learning y un silencio de varios compases en Music Mode.
- `web/worklet.js`: un AudioWorklet mezcla las 4 pistas en un mismo reloj de muestras, ralentiza con WSOLA
  (segmentos de 40 ms unidos en el punto más parecido), baja la mezcla 3 dB con un techo suave para que no sature,
  hace el bucle y la cuenta, y avisa de qué segundo de la canción
  está sonando. `web/engine.js` lo convierte en la posición audible (`getOutputTimestamp`) para el cursor.
- `web/score.js`: alphaTab lee `score.alphatex`; `tempo.json` da el tiempo de cada tick.

## Pruebas

```
python -m unittest discover -s dtk/player/tests -t .
```

`test_server.py` prueba las rutas del servidor, `test_link.py` y `test_link_browser.py` los enlaces (YouTube, Spotify,
caché, errores) con yt-dlp, Spotify y los modelos simulados (`fake_link_process.py`), `test_library.py` las de la biblioteca (añadir, caché por hash,
progreso, quitar) con `dtk process` sustituido por `fake_process.py`, `test_library_browser.py` añade una canción
desde la página, la abre, la vuelve a añadir y quita otra (`DTK_TEST_MP3=<mp3> DTK_REAL_PROCESS=1` usa el pipeline
real), y `test_browser.py` abre una canción sintética en Chromium sin
ventana y sin sonido (partitura, cursor, mezcla, velocidad, bucle, cuenta, modos y el retardo cursor-audio).
`DTK_CHROME` elige el binario; sin Chromium esa prueba se salta. `DTK_TEST_SONG=<biblioteca>/<sha256>` la pasa
sobre una canción procesada.
