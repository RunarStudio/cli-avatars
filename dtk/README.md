# Drum Tab Karaoke (DTK)

Practica batería con cualquier canción: DTK separa las pistas, escribe la partitura de batería y la letra, y te deja
tocar encima con bucle y velocidad. Todo en tu ordenador; nada sale de él.

## Empezar (carpeta portable)

1. Descomprime `DTK-windows.zip` o `DTK-linux.zip` donde quieras (escritorio, USB…). Sin instalador ni permisos de
   administrador.
2. Arranca DTK:
   - Windows: doble clic en `DTK.cmd`.
   - Linux: `./DTK.sh`.
   La primera vez descarga Python y las librerías dentro de la carpeta (`runtime/`, ~1,5 GB con CPU, más con GPU
   NVIDIA) y tarda unos minutos; después arranca en segundos. Con una GPU NVIDIA usa CUDA; si no, la CPU.
3. Se abre el navegador en http://127.0.0.1:8765/ (solo accesible desde este ordenador).
4. **Añadir canción** (o suelta un MP3 en la página), o pega un enlace de YouTube o de una canción de Spotify (de
   Spotify se toman el título y el artista y el audio se busca en YouTube; se descarga a la carpeta de la canción). Verás cada etapa: pistas, batería, pulso, partitura y letra.
   La primera canción descarga además los modelos (~1,7 GB, una sola vez). En CPU una canción de 4 min tarda del orden
   de 10 minutos; con GPU, unos 2.
5. Pulsa la canción para tocarla. Para cerrar DTK, cierra la ventana de la consola.

## La biblioteca

Vive en `library/` dentro de la carpeta: una subcarpeta por canción, con el nombre de la huella (SHA-256) del MP3.
Añadir otra vez el mismo MP3, o pegar el mismo enlace, no repite nada: se abre la que ya está. **Quitar** borra su carpeta (tu MP3 original no se
toca). Para llevarte DTK a otro ordenador, copia la carpeta entera; si cambia de sitio, el primer arranque rehace
`runtime/env` desde la caché, sin volver a descargar.

## Para desarrollar

- `python -m dtk process cancion.mp3`: el pipeline ([process/README.md](process/README.md)).
- `python -m dtk serve [--library DIR] [--open]`: el reproductor y la biblioteca ([player/README.md](player/README.md)).
- `python -m dtk pack [--out DIR] [--os linux windows]`: construye las carpetas portables y sus zip.
