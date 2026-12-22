# Skins de V3

Cada carpeta es un paquete. Su nombre es el `id` de `skin.json`: minúsculas, números y `_`.

| Archivo | Para qué |
|---|---|
| `skin.json` | Obligatorio. El sprite de un bot, según `cav3:skin`. |
| `<hoja>.png` | Obligatorio. La hoja que nombra `sheet.file`. |
| `tokens.json` | Opcional. El tema de pantalla: los 24 colores van juntos; el resto de grupos, los que se quieran. |
| Otros PNG | Opcionales. Solo los que nombra `assets`: `scene_bg`, `surface_texture`, `human_avatar`. |

PNG de 1 MB y 2048 px por lado como máximo.

## Añadir una

1. Copia una carpeta, cámbiale el nombre y pon ese nombre en `id`.
2. Con el servidor no hay que hacer más. Para verla con `?mock=1`, añade su `id` a `SKINS` en `front/dev/mock.js`.
3. Abre `front/dev/skins-test.html`: prueba el motor con paquetes buenos y rotos.

Los sprites de ahora son provisionales (`placeholder`) y los dibuja `front/dev/make_sprites.py`.
Signal Deck se ve antes de leer su paquete: si cambias su `tokens.json`, cambia también `DECK` en `front/boot.js`. Lo mismo con `clean` y `front/app.css`.

## Si algo está mal

| Qué | Resultado |
|---|---|
| `skin.json` no cumple el contrato | El paquete no aparece |
| Falta un color, está mal escrito o no llega al contraste | Los 24 colores de `clean`, nunca una mezcla |
| Otro token no vale | Ese token, como en `clean` |
| Un estado se sale de la hoja | Usa `idle`; si tampoco cabe, silueta |
| `range` con `min` ≥ `max` o `default` fuera | Se ignora ese parámetro |
| `select` con `default` fuera de `options` | La primera opción |
| Preferencia guardada fuera de rango | El `default` del parámetro |
| Falta un PNG de `assets` | Color plano |
| Falta la hoja, o tarda más de 5 s | Sigue la skin anterior; si era la guardada, silueta |
