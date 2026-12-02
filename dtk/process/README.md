# DTK process: MP3 → partitura de batería

`python -m dtk process cancion.mp3` (o `python -m dtk.process`) ejecuta la fase 1:

1. **separate**: Demucs `htdemucs` → `stems/drums.wav`, `bass.wav`, `other.wav`, `vocals.wav`.
2. **transcribe**: ADTOF (port PyTorch, 5 clases) sobre el stem de batería → `events.json`.
   Clases: bombo → `kick`, caja → `snare`, toms → `tom_mid`, charles → `hihat_closed`, platos → `crash`.
3. **beats**: beat_this (`final0`) sobre la mezcla → `beats.json` (beats y compases); si beat_this no está
   instalado usa madmom (`RNNDownBeatProcessor` + DBN).
4. **score**: el núcleo (`python -m dtk.core score`) → `score.alphatex`, `score.mid`, `tempo.json`.
5. **lyrics**: faster-whisper (`medium`, CPU int8, sin VAD: con él se saltaba estrofas cantadas) sobre la pista de voz → `lyrics.json`
   (líneas con el tiempo de cada palabra, cortadas en pausas de 2 s y en ≤ 8 s; fuera las líneas sobre voz en silencio;
   un tramo cantado de 8 s o más sin letra se transcribe otra vez por separado).

Todo se guarda en `<biblioteca>/<sha256 del mp3>/` con `meta.json` (tiempos y versiones por etapa).
Una etapa cuyos ficheros ya existen se salta: reabrir una canción procesada tarda ~0,1 s.
Cada etapa guarda su `version` en `meta.json`; si el código de una etapa cambia (sube su versión), esa etapa y las
que dependen de ella se rehacen, sin repetir las demás. `python -m dtk process <carpeta de la canción>` las rehace sin
el MP3 cuando no lo necesitan; `dtk serve` lo hace solo al arrancar.
La biblioteca por defecto es `dtk/library/` (ignorada por git: las canciones de cada uno se quedan en local).

## Desde un enlace

`python -m dtk process <enlace>` acepta, además de un MP3:

- **YouTube** (`youtube.com/watch?v=…`, `youtu.be/…`, `shorts/…`, `music.youtube.com`): yt-dlp descarga el mejor
  formato de solo audio, sin convertirlo (no hace falta ffmpeg), y la canción sigue por las mismas etapas.
- **Spotify, una canción** (`open.spotify.com/track/…`): su audio tiene DRM y no se descarga. DTK lee el título y el
  artista de la página pública (sin cuenta ni clave), busca `ytsearch1:"<artista> <título>"` en YouTube y descarga
  ese vídeo; el vídeo elegido se muestra (`picked: <url> <título>`) por si no es el bueno: entonces pega su enlace
  de YouTube. Álbumes, listas, artistas y podcasts de Spotify, y listas de YouTube, no se importan.

El audio descargado se queda en la carpeta de la canción (se rehace sin volver a bajarlo) y `meta.json` guarda
`links` (`youtube:<id>`, `spotify:track:<id>`) y `link` (el enlace, el vídeo y su título): pegar otra vez el mismo
enlace, en cualquiera de sus formas, abre la canción desde la caché sin descargar nada. Un enlace que no vale
(privado, borrado, no soportado) acaba con `LinkError: <motivo en español>` y código 2.

## Instalación

Python 3.10–3.12, `ffmpeg` en el PATH.

```
python -m venv .venv-dtk && . .venv-dtk/bin/activate
pip install --index-url https://download.pytorch.org/whl/cpu torch==2.5.1 torchaudio==2.5.1   # solo CPU
pip install -r dtk/process/requirements.txt
```

Con GPU NVIDIA, instala torch con CUDA (sin `--index-url`); el pipeline la usa sola si está disponible.
Los pesos (Demucs ~80 MB, beat_this ~80 MB) se descargan la primera vez a `$TORCH_HOME` (`~/.cache/torch`);
los de ADTOF vienen en el paquete.

## Uso

```
python -m dtk process cancion.mp3 [--library DIR] [--force]
python -m dtk process "https://youtu.be/<id>"
```

`--force` repite todas las etapas aunque estén en caché.

## Tiempos en CPU

Canción sintética de 28 s, 16 núcleos sin GPU, máquina cargada (load ~15): separate 73 s (incluye descargar
el modelo), transcribe 65 s, beats 6 s, score 0,03 s; reabrir desde caché 0,13 s. Una canción de 4 min en
CPU tardará del orden de 10–20 min; el objetivo de ≤ 2 min es con GPU.

## Pruebas

```
python -m unittest discover -s dtk/process/tests -t .
```

Prueban el pegamento (mapa ADTOF → piezas, caché por hash, etapa score, enlaces con yt-dlp y Spotify simulados
en `fake_ytdlp.py`) sin cargar modelos ni usar la red.
Canción de prueba inventada, con batería conocida (GM soundfont TimGM6mb de pretty_midi):

```
python -m dtk.process.tests.synth_song make /tmp/synth
python -m dtk process /tmp/synth/song.mp3 --library /tmp/lib
python -m dtk.process.tests.synth_song eval /tmp/synth /tmp/lib/<sha256>
```

Resultado (F1, 50 ms): bombo 1,00, caja 1,00, charles 0,99, platos 0,80, toms 0,55 (ADTOF tiene una sola
clase de tom), charles abierto 0 (sin clase propia); beats 0,98, compases 1,00.
