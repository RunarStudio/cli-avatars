# DTK core: cuantizador y generador de partitura

Convierte golpes de batería detectados (`tiempo, pieza, velocidad`) y los tiempos de beat y compás
en una partitura de batería cuantizada:

- `score.alphatex`: pista de percusión para alphaTab (articulaciones `K S H O C R T1 T2 T3`).
- `score.mid`: MIDI estándar, canal 10, mapa GM, 960 ticks por negra (los mismos que alphaTab).
- `tempo.json`: tiempo de audio de cada beat y compás con su tick, para sincronizar el cursor con el audio.

Flujo: eventos → rejilla de beats → cuantizador → compases → alphaTex / MIDI / mapa de tempo.
Cada beat elige entre semicorcheas y tresillos de corchea según el menor error. La rejilla sigue los
beats reales (deriva de tempo), rellena los beats que el detector se salta (un hueco de ~2× el beat
medio) y parte en dos los compases detectados a medio tempo, une flams y golpes dobles (< 30 ms, misma pieza) y crea un compás de
anacrusa para golpes antes del compás 1. El tempo impreso es la media de cada sección estable: una marca
`\tempo` nueva (y un evento de tempo en el MIDI) solo cuando un compás se aleja ≥ 2 BPM de esa media; `tempo.json`
guarda los tiempos exactos de cada beat. Solo Python 3.10+ estándar, sin dependencias.

Octava de tempo: si el detector de beats va al doble o a la mitad de velocidad, la caja cae en el 3 (o a
contratiempo). La rejilla prueba la detectada, la mitad (un beat de cada dos, dos compases en uno, empezando donde
el bombo y el plato caen en el 1) y el doble, y se queda con la que pone más cajas en 2 y 4 (al menos 20 puntos
más que la detectada, y solo con 8 cajas o más). A media velocidad cada beat admite fusas y tresillos de semicorchea.
Intro: los compases vacíos antes del primer golpe van como un silencio de varios compases (`multiBarRest`) con el
texto «Intro · N compases»; `tempo.json` conserva cada compás.

## Uso

Desde la raíz del repo:

```
python -m dtk.core score eventos.json beats.json -o salida/
```

- `eventos.json`: `{"hits": [{"time": 0.5, "piece": "kick", "velocity": 110}, ...]}`; la pieza puede ser
  `kick snare hihat_closed hihat_open crash ride tom_high tom_mid tom_low`, un alias (`hh`, `bd`...) o una nota GM.
- `beats.json`: `{"beats": [0.5, 1.0, ...], "downbeats": [0.5, 2.5, ...]}` en segundos.

`f1_per_piece(referencia, estimado)` mide F1 por pieza con tolerancia de 50 ms (objetivo MVP: ≥ 0.80 en bombo y caja).

## Pruebas

```
python -m pytest -q dtk/core/tests
python -m unittest discover -s dtk/core/tests -t .
```

Fixtures sintéticos inventados en `tests/fixtures/` (rock, semicorcheas, shuffle, redoble de toms,
anacrusa, deriva ±3 %, jitter ±20 ms, flam) y `steady110/`: los beats de la canción sintética a 110 BPM de T2090
(±1 BPM por compás), que debe dar una sola marca de tempo. Se regeneran con `python -m dtk.core.tests.make_fixtures`
y los `.alphatex` golden con `DTK_UPDATE_GOLDEN=1 python -m unittest dtk.core.tests.test_core`.
