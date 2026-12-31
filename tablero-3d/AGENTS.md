# Tablero 3D: guía para la IA que lo administre

Panel local de tareas en 3D y de las IAs que trabajan en cada una. Esta carpeta es autocontenida: no depende de notas, vaults ni rutas de un equipo concreto.

## Abrir y parar
- Doble clic en `Abrir Tablero.cmd` (Windows), o `node server.js` / `node server.js --tasks ./tasks`. `node server.js` pasa por `arranca.js`, que vigila el hijo y lo cierra si el vigilante muere. Deja el proceso en marcha; al pararlo, se cierra. Dirección por defecto: http://localhost:8770. Si una vuelta atrás dejó la copia en un commit anterior, la rama no se movió: `git switch` esa rama, o `node arranca.js --adelante`.
- En Windows, `windows\instalar.cmd` construye `Tablero3D.exe` (csc de .NET Framework, sin más herramientas), activa «Iniciar con Windows» para este usuario y crea el acceso del menú Inicio. `windows\desinstalar.cmd` quita el inicio y el acceso. El `.exe` no se versiona: lanza `node server.js` de esta carpeta, así que `git pull` y «Actualizar» siguen valiendo. Doble clic: sin consola, abre el navegador. Con Windows: en silencio. Bandeja: Abrir tablero, Reiniciar, Iniciar con Windows, Salir. Una segunda instancia solo abre el tablero. Si el puerto de `config.json` ya es este tablero, se une. Si el proceso sigue abierto y no responde tres veces seguidas, lo reinicia. No cuenta esos fallos mientras arranca, hasta que contesta la primera vez o pasan 90 s, ni en los 30 s siguientes a un salto de reloj de más de 15 s, como al despertar. El `.exe` instalado no cambia con `git pull`: hay que volver a pasar `windows\instalar.cmd`. `tasksDir` puede estar fuera de la carpeta. Registro: `tablero-lanzador.log`.
- `EADDRINUSE` al arrancar: ya hay uno abierto en ese puerto. Usa ese, o cambia `--port`. El `.exe` se une solo si ese puerto es el tablero.
- Necesita Node, y conexión a internet para cargar three.js 0.160.0 desde jsDelivr. El tablero no tiene `npm install`. El `.exe` de Windows se construye aparte, con `windows\build.cmd`.

## Configuración
Copia `config.example.json` a `config.json` (este último no se versiona) y ajusta solo lo que necesites.

| Campo | Uso |
|---|---|
| `owner` | Nombre del dueño del tablero. Por defecto `Me`. Las tareas nuevas nacen con `toca` igual a este valor |
| `port` | Puerto local. Por defecto `8770` |
| `origin` | La única dirección https, además de este PC, desde la que se puede abrir el tablero: la que da `tailscale serve`. Vacío por defecto. Ver «Desde el móvil» |
| `tasksDir` | Carpeta de notas `.md`. Por defecto `./tasks` |
| `vaultName` | Nombre opcional de un vault de Obsidian, solo para el botón de abrir la nota |
| `chatRegisterPath` | Markdown opcional con una tabla de chats antiguos |
| `defaultArea` | Texto opcional que se escribe en `area:` al crear una nota |
| `coordinator` | Nombre del bot de Grok que reparte las tareas. Si falta, es «Grok Bot» o, si no existe, «Grok» |
| `claudeBin` | Ruta opcional al CLI de Claude. Si falta, se usa `CLAUDE_BIN` o `claude` en el `PATH` |
| `goblinBots` | Lista de nombres de los bots de Grok que llevan el duende verde, su propia figura. Vacía, ninguno |
| `claudeFolder` | Carpeta en la que se abre un chat nuevo de Claude: la de tu proyecto, por ejemplo. Vacía, la del tablero. Si no existe, lo dice la consola del servidor y se usa la del tablero. Solo cambia eso: los textos siguen dando la ruta entera de `AGENTS.md` y `tarea.js` |
| `trackers` | Prefijos de ticket y plantilla de URL (`{id}`, `{prefix}`, `{n}`) |
| `prs.urlTemplate` | Plantilla de URL de PR (`{n}`) |
| `respaldoDir` | Dónde guardar copias, versiones y eliminadas. Vacío: `.respaldo`, junto a la configuración. Si cae dentro de la carpeta de tareas, no se usa |
| `copiaGitRepo` | Repositorio privado de GitHub para la copia de notas. Vacío: apagada. Solo `https://github.com/OWNER/REPO.git` o `git@github.com:OWNER/REPO.git`. No se pone desde el tablero |
| `copiaGitRama` | Rama de esa copia. No puede ser la rama principal. Vacía: apagada |
| `soloLectura` | `true`: la página no puede cambiar nada, como con `--solo-lectura`. `tarea.js` y las copias siguen |
| `prs.prsFile` | JSON local opcional con PRs abiertas. El tablero no llama a ningún tracker |

Prioridad: flags `--tasks`, `--port`, `--origin`, `--config`, `--solo-lectura` → variables `TABLERO_TASKS_DIR`, `TABLERO_PORT`, `TABLERO_ORIGIN`, `TABLERO_CONFIG`, `CLAUDE_BIN` → `config.json` → valores por defecto.

Sin `config.json`, el tablero arranca igual: dueño `Me`, tareas en `./tasks` (se crea si no existe) y sin enlaces de tickets ni PRs.

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html` | Toda la página: escena 3D, panel, arrastre, cámara, enlaces |
| `skins.js`, `skins.css` | Las skins del tablero: `skins.js`, la escena 3D (colores, piezas, suelo y paisaje); `skins.css`, los paneles |
| `mazmorra.js`, `mimic.js`, `forja.js` | La skin Mazmorra, el Mimic que vigila su oro y las herramientas de las dos: la luz de las antorchas, sillares, llamas, monedas y pincel |
| `cyberpunk.js`, `koi.js`, `ciber.js` | La skin Cyberpunk, su koi holográfico y las herramientas de los dos: el metal mojado, los charcos, el neón y los glifos inventados. El reloj, las piezas y el pincel los toma de `forja.js` |
| `playa.js`, `castillo.js`, `orilla.js` | La skin Playa, su castillo de arena y las herramientas de los dos: la arena y el mar, las rocas, las palmeras, las sombrillas y las conchas. El reloj, las piezas y el pincel los toma de `forja.js` |
| `columna.js`, `columna.css` | La columna: su lado (izquierda o derecha), su ancho (el borde que se arrastra) y, con una tarea abierta, la fila de la zona, «Quién la trabaja» y la nota sin lo que ya sale en «Avances» |
| `columnas.test.js` | `node --test`: que la columna, «Por responder», el vestidor y el borde vayan en la fila del tablero. Pásalo si tocas la rejilla de la página |
| `ficha.js`, `ficha.css`, `ficha.test.js` | La ficha limpia: archivos e IAs de la lista; pestañas Resumen e Historial; lectura, «Editar» y el compositor de abajo |
| `compositor.js`, `compositor.test.js` | Siguiente paso y bot: la caja de abajo empieza vacía y pide el paso nuevo; vacía no borra el de ahora. «Enviar a …» guarda e invoca; «Solo guardar» solo escribe la nota |
| `envio.js`, `envio.test.js` | A dónde va un envío: `/api/enviar`, enlace de Grok, chat nuevo o el enlace del chat |
| `indice.js`, `indice.test.js` | El índice de una tarea, listo para pegar en un chat, y la ficha corta de tres líneas para una persona. «Copiar índice» y «Copiar ficha» en la barra |
| `enlaces-nota.js`, `enlaces-nota.test.js` | «Enlaces», en el resumen: las direcciones https de PR y commits que lleva la nota, como botones. No usa `config.json` (eso es `refs.js`) y el tablero no las visita |
| `plegar.js`, `plegar.css` | Plegar la columna entera con el botón del borde, y devolverla |
| `mapa.js`, `mapa.css` | El minimapa de la esquina: zonas, cajas y lo que ve la cámara. En un teléfono no sale |
| `lista.js`, `lista.css` | «Lista», en móviles y tabletas: las tareas en tarjetas, sin dibujar el 3D |
| `columnas-lista.js`, `columnas-lista.test.js` | Qué columnas salen en la «Lista», en «Vista». `lista.js` lo aplica con `sale(z)`; `asoma` es la oculta a la que se ha ido por un enlace, «TÚ» o el 3D |
| `junta.js`, `junta.css` | «Tablero y lista», en «Vista»: los dos a la vez en un PC con la ventana de 1200 px o más. Es la misma lista de `lista.js`, sacada de `#stage` (`lista.al_lado`); `lista.si` sigue en falso porque el 3D se dibuja. Se pinta con los datos, los filtros y la búsqueda, no con cada fotograma |
| `presencia.js`, `presencia.css` | Cuántos trabajan en cada tarea, zona y total (minimapa, lista, móvil). Encima, la barra de bots distintos: retratos, ×N, «solo activos», carga y salto al siguiente |
| `avatares-caja.js`, `avatares-caja.test.js` | Un avatar por bot en la caja, sitios para varios y tope de 8 con +N. Va en la lista de `traeFuentes()` de `avatares.js`, delante de `avatares`. `node --test` si tocas quién se dibuja encima |
| `caja-marcas.js`, `caja-marcas.css`, `caja-marcas.test.js` | Fecha, «Espera» en «Me toca», «Firma» de la última firma, «Sin firma» en «IAs», «Por probar» y filo de prioridad en la caja y en la lista. `sitios()` reparte el hueco entre el título y la banda |
| `fecha-paso.js`, `fecha-paso.test.js` | Si el siguiente paso dice una fecha clara. La marca la pinta `distintivos.js`. Ante la duda, no |
| `dato-caja.js`, `dato-caja.test.js` | «Dato de la caja», en «Vista»: qué dice la franja de la caja en este navegador. Con varias IAs siguen saliendo ellas |
| `anterior.js`, `anterior.test.js` | «↩», en la tarea abierta: vuelve a la que se abrió antes |
| `leidas.js`, `leidas.test.js` | «Marcar leída»: la pregunta sigue abierta y cuenta, pero va al final, sin «?» en la caja y sin aviso. Por navegador |
| `de-bot.js`, `de-bot.css`, `de-bot.test.js` | Las tareas de un bot, por columnas, en `#debot`: ocupa el sitio de `#panel` y sigue sus reglas de ancho, lado y pliegue. Solo «Ver en el tablero» mueve la cámara |
| `plegadas.js`, `plegadas.test.js` | Columnas plegadas a una franja, en el tablero y en la «Lista» de escritorio. `reparte()` da el sitio y el ancho de cada columna a `plan()`. Las cajas de una plegada no se dibujan; abrir una tarea suya, o ir a ella, la abre (`select()`, `vuela()`) |
| `resultados.js`, `resultados.test.js` | «‹ 2/55 ›» en el aviso del filtro: el resultado anterior y el siguiente, en el orden en que se ven |
| `aperturas.js`, `aperturas.test.js` | Cuándo abrió el dueño cada tarea en este navegador. No es `abiertas.js`, que es del servidor |
| `de-hoy.js`, `de-hoy.test.js` | «De hoy», en «Vista»: de las IAs a «Me toca», siguiente paso nuevo y abiertas sin cambios. Sus dos marcas llevan `calla`: son las primeras que se van de la caja |
| `quien-antes.js`, `quien-antes.test.js` | Dos bots distintos en una tarea el mismo día, y quién la firmó antes que el de ahora. Sale de `firmas` |
| `ocupada.js`, `ocupada.test.js` | «Abrirla en solo lectura» mientras una IA la tiene firmada, en «Ajustes», apagado. Esconde lo que edita la nota (`EDITAN`), no lo que contesta o la mueve. Es de la página: el servidor y `tarea.js` no lo miran |
| `reabre.js` | Al recargar, reabre la tarea de esa pestaña; «Empezar con el panel cerrado», en «Ajustes» |
| `cambios-nota.js` | «Cambios» en «Historial»: los de columna y los de la nota, por separado. Pide `GET /api/cambios?file=` (`cambios()` en `rastro.js`) |
| `ayuda-tarea.js` | La ayuda de `tarea.js` en «Ajustes». `GET /api/ayuda` da la cabecera de `tarea.js`: se cambia allí |
| `imprime.js`, `imprime.test.js` | «Me toca» en PDF: monta `#hoja` y abre la ventana de imprimir del navegador. No sale nada del PC |
| `sin-titulo.js` | El aviso de «Nueva tarea» si falta el título |
| `edad.js`, `edad.test.js` | La marca discreta de la caja y la tarjeta: «Hoy 14:20», «12 días» y, en las cerradas, «Hecho a las 14:20» si fue hoy, «Hecho el martes» (semana de lunes a domingo) o «mar 23 dic»; «hacia el…» si `aprox`. Días de calendario. Se dibuja la última y solo si queda un hueco |
| `hoja-paso.js`, `hoja-paso.css` | El siguiente paso entero al mantener el dedo en una caja (el tiempo lo lleva `crearDedos`) o en una tarjeta (lo lleva ella). `press.larga`: se mantuvo; al soltar no abre la tarea |
| `rastro.js`, `rastro.test.js`, `rastro-log.js` | Lo que el tablero apuntó al guardar, sin inventar: quién cerró, choque de dos IAs, bots de hoy, reaperturas, cambios de columna y de prioridad, y de quién es cada cambio. Las versiones no bastan: un cierre que no cambia el texto no deja versión |
| `ias-historial.js`, `ias-historial.css`, `ias-historial.test.js` | «Pasar a otra IA», avisos en la tarea, y los resúmenes de IAs e historial dentro de «Resumen del día» |
| `lote-h.js`, `lote-h.css`, `lote-h.test.js` | Búsqueda por bot y títulos de antes, pasos repetidos, pregunta más antigua, criterio de hecho, bots libres y permanentes quietas. El rastro cuenta las vueltas a «Me toca» sin guardar otra copia de la nota |
| `toca-marcas.js`, `toca-marcas.test.js` | Sellos `toca_desde` y `aparcada` al entrar en «Me toca» o aparcar. En notas viejas, la hora sale de una versión, de la última suelta o del mtime, sin escribirla en la nota |
| `limpieza.js`, `limpieza.test.js` | Filtros de limpieza, «Hecho» de hoy, orden de «Me toca» y reactivar aparcadas de un proyecto. «Sin proyecto» y el grupo a reactivar usan solo el campo `proyecto` |
| `cierre-nota.js`, `cierre-nota.test.js` | Nota corta opcional al pasar a «Hecho», sin frenar el cierre |
| `presencia.test.js` | `node --test`: zonas y total, y el recuento de bots distintos. Pásalo si tocas `presencia.js` |
| `trabajan.js` | Quién trabaja ahora en la tarea abierta, en la fila de la ✕, con los solo asignados atenuados |
| `trabajan.test.js` | `node --test`: que nadie salga en los dos grupos. Pásalo si tocas `trabajan.js` |
| `pila.js`, `tocada.js` | La pila de «Deshacer», que avisa cuando entra o sale algo, y el aro fino de la última caja que tocó el dueño |
| `tactil.js`, `tactil.css` | Feedback al tocar: hundido, contorno, sombra y rótulo al arrastrar, rebote, ✓ al guardar, desliz de prioridad, respuesta marcada, avatar al invocar y caja encendida al deshacer |
| `seguimiento.js`, `seguimiento.css`, `linea-tiempo.js` | Qué cambió desde la última visita, filtro `>48h`, cola de lo que te toca, mapa de bloqueos, «solo lo mío de hoy», aviso de IAs paradas, las que volvieron de «Hecho», exportar lo que te toca y la línea de tiempo de la tarea |
| `seguimiento.test.js` | `node --test`: las 8 ideas de seguimiento y cola. Pásalo si tocas `seguimiento.js` o `linea-tiempo.js` |
| `tactil.test.js` | `node --test`: curvas de hundido y rebote, contorno, rótulo de zona, desliz, ✓ y deshacer. Pásalo si tocas `tactil.js` |
| `tocada.test.js` | `node --test`: que la pila avise y que el aro no pida fotogramas mientras está quieto. Pásalo si tocas `tocada.js` o `pila.js` |
| `ultimas.js` | La tira de abajo: lo último que hizo el dueño, «Deshacer» y las cinco últimas |
| `ultimas.test.js` | `node --test`: cómo se dice cada acción, y que solo la última se deshaga. Pásalo si tocas `ultimas.js` |
| `calma.js` | «Modo calma», debajo de «Animaciones» en «Ajustes» |
| `leyenda.js`, `hud.css` | Los tres estados de un avatar en la leyenda, y los estilos de todo lo anterior |
| `foto.js` | «Foto»: el tablero como se ve, en un PNG que se queda en el aparato. Dibuja un fotograma a 2x (hasta 16 millones de píxeles) y lo copia antes de volver a la medida de siempre |
| `foto-columna.js`, `foto-columna.test.js` | «Foto» de «Me toca»: la columna entera, también lo que no está en pantalla, con una cámara propia sin perspectiva. Las cajas de las demás se esconden solo en ese fotograma y la cámara del tablero no se mueve |
| `preguntas.js` | Qué preguntas siguen abiertas: la única lista, para la columna, la bandeja, los números y los avisos. `crearNuevas()` dice cuáles acaban de llegar |
| `preguntas-extra.js`, `preguntas-extra.css`, `preguntas-extra.test.js` | Posponer una pregunta, historial de respondidas, respuesta corta, motivo al aparcar, aviso de tarea parecida, foto desde el móvil y recuento de preguntas por IA |
| `turno.js` | «Te toca a ti»: qué tareas esperan al dueño y por qué (su turno o una pregunta). La única respuesta, para la caja, la columna, la lista, el minimapa, «te tocan» y el botón del móvil |
| `turno.test.js` | `node --test`: qué espera al dueño, en qué orden y qué dice la línea. Pásalo si tocas `turno.js` |
| `marca-turno.js`, `turno.css` | La etiqueta «TÚ» o «?» de lo que le toca en la página. Sobre la caja 3D y en el minimapa solo va el «?» |
| `preguntas.test.js` | `node --test`: qué está abierto, cuándo dos son la misma y cuándo se da por contestada. Pásalo si tocas `preguntas.js` |
| `preguntas-extra.test.js` | `node --test`: posponer y despertar, historial, respuesta corta, motivo, parecidas, foto y recuento por IA. Pásalo si tocas `preguntas-extra.js` |
| `pregunta.js`, `pregunta.css` | «Última pregunta»: respuestas, caja para escribir y «Responder a». El comentario de una opción (`comentarios`, por pregunta) sale detrás de ella: «Opción. Comentario»; el texto a medias de la caja no se toca. También el envío de las fichas de la bandeja |
| `pregunta.test.js` | `node --test`: que la pregunta se pliegue antes de repintar, venga de la nota, de un chat o se guarde. Pásalo si tocas el envío de `pregunta.js` |
| `bandeja.js`, `bandeja.css` | «Por responder»: todas las preguntas abiertas en la columna |
| `entregas.js` | Respuestas desde el móvil, lado servidor: guardarlas en su nota, entregarlas una sola vez (a la IA o en el PC) y quitarlas |
| `por-entregar.js`, `por-entregar.css` | «Respuestas desde el móvil»: las que esperan, el clic que las abre en el PC y cómo acabó cada una |
| `entregas.test.js` | `node --test`: recogida por la IA o abierta en el PC, dos seguidas, renombrar, papelera y reintentos. Pásalo si tocas `entregas.js` o `tarea.js` |
| `casillas.js` | Las casillas de una nota: cuántas hay marcadas y cómo se ve en la caja |
| `casillas.test.js` | `node --test`: qué es una casilla y qué no. Pásalo si tocas `casillas.js` o `md()` |
| `avisos.js` | Lo que se ve sin mirar el tablero: el número y la marca de la pestaña, el aviso del sistema y la línea de «mientras no mirabas» |
| `conexion.js`, `conexion.css` | La franja «Sin conexión con el servidor» |
| `cabecera.js` | Qué le pasa a la cabecera de una nota que parece una tarea y no se lee bien, lado servidor |
| `cabecera.test.js` | `node --test`: qué está roto y qué no, y que en una nota rota no se escribe. Pásalo si tocas `cabecera.js`, `parse()` o `patch()` |
| `enlace.js` | «Copiar enlace», copiar el título exacto y abrir la tarea al llegar con `#tarea=<nombre>` |
| `enlace.test.js` | `node --test`: nombres raros, enlaces cortados y a qué tarea llevan. Pásalo si tocas `enlace.js` |
| `firma.js`, `firma.css` | Las firmas en la columna de una tarea: cuánto lleva cada una (`hace()`, `lleva()`), si caduca (`estado()`, el reloj de la caja y los dos botones), su historial y quién creó la tarea |
| `actividad.js` | En «Por IA», la última actividad y la última lectura de cada una |
| `lecturas.js` | Lado servidor: apunta y lee `lecturas.json`, junto a la configuración y fuera de git |
| `permisos.js`, `permisos.test.js` | Lado servidor: qué IA puede crear tareas, en `permisos.json`, junto a la configuración y fuera de git |
| `frecuentes.js`, `mis-respuestas.js`, `mis-respuestas.css` | Las respuestas frecuentes: hasta 20, en `frecuentes.json` junto a la configuración y por carpeta de tareas, así que el PC y el móvil ven las mismas. El botón vive en la respuesta corta (`preguntas-extra.js`); elegir una solo la escribe ahí, nunca envía. `POST /api/frecuente`: `{s}` añade, `{s,antes}` cambia, `{antes}` borra. |
| `crean.js` | «Quién puede crear tareas», en «Ajustes» |
| `comparar.js`, `comparar.css`, `comparar.test.js` | «Comparar con…»: dos tareas en paralelo, solo para mirar. Las líneas las empareja `lineas()`, de `anteriores.js` |
| `resumen.js`, `resumen.test.js` | Lo que las notas dicen de un día, y el año de sus líneas con fecha. Sin DOM y sin IA |
| `dia.js`, `dia.css` | La ventana «Resumen del día», con las hechas de la semana y los cambios de hoy por quién. El botón que la abre está en `index.html` |
| `lecturas.test.js` | `node --test`: `lista` con nombre y sin él, y lo que cuenta como actividad. Pásalo si tocas `lecturas.js` o `actividad()` en `server.js` |
| `firma.test.js` | `node --test`: lo que dice la columna de una firma puesta. Pásalo si tocas `firma.js` |
| `firmas.js` | El historial de firmas, lado servidor: lo saca `update()` de comparar las firmas de antes y después. También las 4 h que dura una (`LIMITE`), en un solo sitio: `tarea.js` la importa y la página la recibe en `S.limite` |
| `firmas.test.js` | `node --test`: coger, renovar, soltar, caducar, relevar, deshacer, renombrar y duplicar. Pásalo si tocas `firmas.js`, `tarea.js` o la escritura en `server.js` |
| `cerrar.js` | La pregunta antes de pasar a «Hecho»: cuándo sale y qué dice |
| `cerrar.test.js` | `node --test`: cuándo se pregunta. Pásalo si tocas `cerrar.js` |
| `medio.js` | Un texto a medias sobre una nota que otro cambia: la nota entera, «Siguiente paso» y el nombre |
| `medio.test.js` | `node --test`: que nada de otro se pise sin «Guardar igual». Pásalo si tocas `medio.js`, `update()`, `text()` o `renombrar()` |
| `rotas.js` | El aviso «N notas no se leen bien», su lista en «Vista» y la línea en la columna |
| `invocar.js` | «+ Invocar IA» y el camino del coordinador de Grok |
| `varias.js`, `varias.css` | Invocar varias a la vez: marcarlas y ver cómo queda cada una. Llama a `una()`, de `invocar.js` |
| `relevos.js` | Los chats nuevos abiertos desde aquí que faltan por vincular. Puede haber varios |
| `varias.test.js` | `node --test`: tandas y chats por vincular |
| `franja.js` | «Archivos y datos relacionados»: las pastillas de archivos, PRs y tickets, y sus iconos |
| `visor.js`, `visor.css` | El visor con pestañas sobre el tablero: páginas, datos del lateral y «Abrir fuera» |
| `enlace-filtro.js` | «Copiar enlace» en el aviso de los filtros, y ponerlos al llegar con `#filtros=…&buscar=…` |
| `enlace-filtro.test.js` | `node --test`: ida y vuelta con tildes y etiquetas, y lo que no existe. Pásalo si tocas `enlace-filtro.js` |
| `filtros.js`, `filtros.css` | Los filtros que se suman, la búsqueda y el aviso «N tareas: …» con «Quitar todo» |
| `resalta.js`, `resalta.test.js` | Lo que se busca, marcado en los títulos con la misma manga ancha que la búsqueda. En la caja lo dibuja `face`, y al escribir solo se redibujan las cajas a las que les cambia la marca; en la lista y en «Por responder» va con `CSS.highlights`, sin tocar la tarjeta (en un navegador viejo, sin marca) |
| `vista.js`, `vista.css` | «Vista»: la hoja que dice qué se ve en el tablero. Cada parte suma su sección con `suma()` |
| `presenta.js`, `presenta.css` | «Presentar», en «Vista», y la tecla F: solo el tablero y la cámara, a pantalla completa si el navegador deja. Lo demás se esconde sin cerrarse. Los avisos callan y lo último que tocaba decir sale al terminar. No se recuerda |
| `etiquetas.js`, `etiquetas.css` | Las etiquetas: ponerlas y quitarlas en la columna, dibujarlas en la caja y filtrar por ellas en «Vista» |
| `tocadas.js`, `tocadas.test.js` | «Tocadas», en «Vista»: hoy, ayer o esta semana, por la fecha del archivo de la nota. Vale también lo que escriba una IA |
| `dependencias.js`, `dependencias.test.js` | «Espera a»: leer y escribir los `[[enlaces]]`, buscar el círculo y decir cómo está cada una. Lo usan el servidor y `tarea.js` |
| `espera.js`, `espera.css` | «Espera a» y «La esperan» en la columna, la cinta de la caja y el aviso de «ya se puede empezar» |
| `hilos.js` | Los hilos de la tarea abierta a las que espera |
| `pausa.js` | «Ocultar en pausa»: qué tareas quita de la vista, el aviso «N en pausa» y las etiquetas en pausa |
| `fijar.js` | Las tareas fijadas: su orden, su chincheta y el botón |
| `orden.js` | El orden a mano: qué hueco se abre al soltar entre dos cajas, quién se corre, «Subir» y «Bajar» |
| `orden.test.js` | `node --test`: insertar, mover, las fijadas, la que se va y varias a la vez. Pásalo si tocas `orden.js` o `acomodo()` |
| `seleccion.js` | Elegir varias cajas (Ctrl o Cmd + clic, o «Seleccionar» en «Vista»), su aro con ✓, la barra de abajo y llevarlas juntas |
| `grupo.js` | Mover varias tareas y devolverlas de una vez: qué se guarda, qué se corre y cuál no se pudo. Sin página |
| `grupo.test.js` | `node --test`: mover en grupo, deshacer, la que falla y la que ya no existe. Pásalo si tocas `grupo.js` u `orden.js` |
| `seguir.js` | La cámara que acompaña a un bot mientras anda, y a quién has tocado |
| `seguir.test.js` | `node --test`: seguir, soltar, otro salto y el vuelo. Pásalo si tocas `seguir.js` o `camara.js` |
| `volver.js` | «Volver a mi vista»: guarda la vista antes del primer salto y la olvida con la mano del dueño. Un salto nuevo llama a `volver.antes()` |
| `cartel.js`, `cartel.test.js` | Doble toque en el nombre de una columna: acercar la cámara a ella y, con otro, volver. Cuenta solo el texto del rótulo, y ahí no se pica |
| `vista-guardada.js` | La vista de este aparato: qué se guarda, cuándo, y cómo se repone si el tablero o la ventana han cambiado |
| `vista-guardada.test.js` | `node --test`: datos raros, otro tamaño, un salto que no se guarda. Pásalo si tocas `vista-guardada.js` |
| `vuelve-icono.js` | La moneda con ↻ de las permanentes, con el filo de cada skin (`losaFilo`) |
| `libres.js` | «Ocultar los libres», en «Vista». Quién descansa lo dice `Poule.descansa()` |
| `archivadas.js` | Archivar tareas hechas, una o todas las viejas, y la lista del archivo |
| `elegida.js` | La caja elegida con el teclado: la vecina, su aro y sus botones para el lector de pantalla |
| `elegida.test.js` | `node --test`: a qué caja lleva cada flecha y por cuál se empieza. Pásalo si tocas `elegida.js` |
| `teclas.js` | Las teclas de trabajo, N y P, y la lista que enseña «Ajustes» |
| `plantillas.js` | Las dos plantillas de «Nueva tarea»: «Revisar PR» y «Arreglar bug» |
| `acciones.js` | Los botones bajo el título de una tarea: reabrirla, cambiarle el nombre y duplicarla; `mudanza()` pasa al nombre nuevo lo que la página guarda por archivo |
| `nombres.js` | El nombre de una tarea en el servidor y en `tarea.js`: cambiarlo, encontrarla por los de antes y duplicarla |
| `nombres.test.js` | `node --test`: que no se pierda, ni se pise otra, si algo falla a medias. Pásalo si tocas `nombres.js`, `tarea.js` o la escritura en `server.js` |
| `ordenes.js`, `ordenes.test.js` | La lista de `tarea.js ordenes`: leerla, qué admite cada orden y el tope (`TOPE`). El ensayo sin escribir es `ensaya()`, en `server.js`: quien escriba una nota sin pasar por `save()` o `create()` se lo salta. `node --test` si tocas la escritura en `server.js` o `tarea.js` |
| `tarea-json.test.js` | `node --test`: que `tarea.js` sin `--json` diga letra por letra lo de siempre, y con él un solo objeto. Pásalo si tocas `tarea.js`. Si cambias un texto a propósito, cambia `SALIDA` |
| `ident.js`, `ident.test.js` | El `id` de cada tarea: hacerlo, ponerlo al guardar una nota que no lo tenga y leer `id:xxxx`. `node --test` si tocas `ident.js`, `save()` o `find()` en `tarea.js` |
| `hechas.js` | Cuándo se cerró y se archivó una tarea, lado servidor: ponerlo, quitarlo y no perderlo |
| `hechas.test.js` | `node --test`: la fecha de cierre y la de archivo desde la página y desde `tarea.js`, las notas sin ella y las CRLF. Pásalo si tocas `hechas.js` o la escritura en `server.js` |
| `marcas.js` | Las etiquetas de una nota, lado servidor: leerlas y dejarlas sin repetidas |
| `marcas.test.js` | `node --test`: etiquetas raras, largas, escritas a mano y en notas CRLF, y fijar una tarea. Pásalo si tocas `marcas.js` o la lectura y escritura de notas en `server.js` |
| `organiza.js` | Lo que el dueño le pone a una tarea para reconocerla, lado servidor: qué campos son y qué valores valen |
| `organizar.js`, `organizar.css` | Lo mismo en la columna: los botones de «Editar» y los del resumen |
| `recordar.js`, `recordar.test.js` | «Recordar»: cuándo llega, qué se escribe entonces, cómo se dice y sus botones |
| `privada.js` | La nota privada de cada tarea: leerla, guardarla y que la siga al cambiar de nombre, a la papelera y de vuelta. Fuera de la carpeta de tareas |
| `nota-privada.js` | Su apartado en la tarea abierta |
| `privada.test.js` | `node --test`: que no sale por ningún otro sitio. Pásalo si tocas algo que lea, copie o envíe tareas |
| `filtros-guardados.js`, `mis-filtros.js` | «Mis filtros» en «Vista»: hasta 12, con nombre, en `filtros-guardados.json` junto a la configuración y por carpeta de tareas, como las respuestas frecuentes. Al ponerlos, `enlace-filtro.js` deja fuera y dice los que ya no existen. `POST /api/filtro`: `{n,l,q}` añade, con `v` opcional (la cámara: `{az,el,zoom,entero,x,z,tel,c}`), `{antes,n}` cambia el nombre, `{antes}` borra |
| `filtros-guardados.test.js` | `node --test`: guardarlos, sus topes y el archivo roto. Pásalo si tocas `filtros-guardados.js` |
| `skins-vista.js` | Las skins en «Vista», solo en el teléfono. Cambian con `viste()`, lo mismo que en «Ajustes» |
| `proyectos.js` | «Proyectos» en «Ajustes»: cuántas tareas tiene cada uno, su filtro (`p:nombre`, uno a la vez) y sus tareas en texto |
| `proyectos.test.js` | `node --test`: cómo se juntan, se cuentan y se escriben. Pásalo si tocas `proyectos.js` |
| `nueva-proyecto.js` | «+ Del mismo proyecto»: el proyecto que lleva la tarea nueva y su línea en el diálogo. No copia nada más |
| `subtareas.js` | Las subtareas: las de la tarea abierta con cómo van, el enlace a la madre, crear una y colgar o soltar otra |
| `distintivos.js` | Los distintivos: los mismos dibujos en la caja, en la tarjeta de la lista y en la columna |
| `distintivos.test.js` | `node --test`: qué cuenta como adjunto. Pásalo si tocas `distintivos.js` |
| `organiza.test.js` | `node --test`: poner y quitar cada campo sin dejar rastro, lo escrito a mano, lo que no vale y que `tarea.js` sigue igual. Pásalo si tocas `organiza.js` |
| `puerto-libre.js` | Un puerto libre para cada servidor de prueba, por debajo de los que el sistema reparte a las conexiones |
| `archivos.js` | Qué archivos cita una tarea y su lectura, lado servidor. Sus límites, en «Seguridad» |
| `archivos.test.js` | `node --test`: lo que se puede leer y lo que no. Pásalo si tocas `archivos.js` o sus rutas en `server.js` |
| `abiertas.js` | Preguntas sin contestar, lado servidor: las respuestas de la nota y la ventana de opciones de un chat de Claude |
| `skins.webp` | Las fotos de «Ajustes»: un cuadro por skin, en el orden de `SKINS` |
| `avatares.js` | Avatares 3D de los bots y las IAs: pieles, figura, esqueleto y gestos. `index.html` solo llama a `quien()`, `posar()`, `sinSitio()`, `tick()` y `fuera()` |
| `elenco.js`, `elenco-neon.js`, `elenco-clasicos.js` | El elenco: nombre, pose, gesto y objeto de cada cuerpo, cuáles pueden salir, quién lleva cada uno y el reparto de Shuffle. Los diez de neón y los nueve clásicos, en su archivo |
| `cuerpos1.js`, `cuerpos2.js`, `escultor.js` | Los diez primeros cuerpos y las herramientas con las que se esculpen |
| `neon1.js`, `neon2.js`, `neon.js` | Los diez cuerpos de neón y sus herramientas: tubos de luz, tela y luces con ritmo |
| `clasicos1.js`, `clasicos2.js`, `clasicos.js` | Los nueve cuerpos clásicos y sus herramientas: pelo, telas, colas y llamas trazados como mallas sueltas |
| `taller.js` | El hilo aparte que esculpe los cuerpos, para que la página no se pare |
| `vestidor.js` | Elegir el avatar de cada IA, el retrato de su fila y el botón Shuffle. También la rejilla de retratos de «Ajustes» |
| `elenco.webp` | Los retratos: una columna por cuerpo, en el orden de `ELENCO`, y una fila por color: Claude, Cursor, Grok y, solo el duende, el verde de los `goblinBots` |
| `camara.js` | Cómo vuela la cámara a otro sitio |
| `camara.test.js` | `node --test`: que no se pase, que no dé tirones y que la mano la corte. Pásalo si tocas `camara.js` |
| `contraste.js`, `contraste.css` | «Alto contraste»: los colores de la página y las caras de las cajas, por encima de la skin |
| `pasos.js`, `pasos.css` | Los pasos de una tarea al tocar el «3/5» de su caja o de su tarjeta, para marcarlos ahí |
| `pasos.test.js` | `node --test`: que cada paso lleve la línea que marca `tick()` y qué toque acierta en el «3/5». Pásalo si tocas `pasos.js` o `casillas.js` |
| `pagina.js` | La marca de los archivos de la página, que va en `index.html` y en `/api/state`, y si el servidor sigue con código anterior |
| `pagina.test.js` | `node --test`: que la marca cambie cuando debe, que no lea de más y que todo lo que carga la página se sirva. Pásalo si añades un archivo a la página |
| `version-nueva.js` | La franja «Hay una versión nueva», con «Recargar», o cómo reiniciar el servidor |
| `salud.js` | «Comprobar»: arranca una vez `tarea.js lista`, con tope de 10 s, y dice si responde o por qué no |
| `salud.test.js` | `node --test`: que responda, que falle, que se cuelgue y que no escriba nada. Pásalo si tocas `salud.js` o `tarea.js` |
| `errores.js`, `errores.test.js` | Los errores inesperados del servidor (respuesta 500, una versión que no se guarda, una caída) en `errores.json`, y el informe para un bot. Hasta 50, los repetidos contados. Solo entra lo de `FORMA`: ruta sin su consulta, tipo, código, archivo y línea, versión, Node y sistema. Nunca `e.message`: lleva títulos y rutas. `node --test` si lo tocas |
| `salud-ajustes.js` | La sección «Salud del tablero» de Ajustes, con «Copiar informe de errores» |
| `letra.js`, `letra.css` | El tamaño de letra de la columna, en tres pasos |
| `movimiento.js` | Los tres niveles de «Animaciones» y `mov`, lo que mira quien dibuja: `quieto`, `suave`, `notas` y `seco` |
| `movimiento.test.js` | `node --test`: que lo elegido antes siga valiendo y cuándo se coloca todo sin más. Pásalo si tocas `movimiento.js` |
| `cambios.js` | Cuándo una IA releva a otra en una tarea |
| `cambios.test.js` | `node --test`: qué cuenta como relevo y qué no. Pásalo si tocas `cambios.js` |
| `pisos.js` | El piso nuevo que crece bajo la tapa cuando el chat gana contexto |
| `pisos.test.js` | `node --test`: cuándo crece y cuándo aparece sin más. Pásalo si tocas `pisos.js` |
| `signo.js` | El «?» de una pregunta recién llegada, que sube y baja una vez |
| `estela.js` | El rastro de quien va andando a una tarea |
| `aro.js` | El aro que se abre alrededor de la caja a la que alguien llega andando |
| `brillo.js` | El brillo de una caja y el que se apaga cuando alguien deja de trabajar en ella |
| `viaje.test.js` | `node --test`: por dónde se desliza una caja. Pásalo si tocas `traza()` |
| `viaje.js`, `fundido.js` | Cómo cambia de sitio una caja, y fundir algo entero, con copias de sus materiales mientras dura |
| `paseo.js` | Por dónde andan: los pasillos y el camino más corto entre dos puntos |
| `poule.js` | La poule: el estanque donde esperan los bots y chats libres. Tamaño, sitios, piedra, agua y turnos |
| `puente.js` | La luz naranja y morada de un Grok que dirige a Claude: el filo del cuerpo y las dos llamas |
| `lava.js` | La fosa de lava: qué IA está caída, quiénes van, piedra, lava y clavija |
| `hora.js` | El día y la noche: la luz de cada skin a cada hora (`LUCES`) y su sección de «Ajustes» |
| `sonido.js` | El sonido, hecho en código: qué suena en cada skin (`SONIDOS`), la mesa y cuándo calla; sus perfiles de «Ajustes» y el altavoz de la cabecera |
| `microsonidos.js` | Los sonidos cortos de lo que hace el dueño (`PALETA`): abrir, soltar, guardar, deshacer, pregunta, «no se pudo» e invocar. También los perfiles (`PERFILES`) |
| `microsonidos.test.js` | `node --test`: que duren menos de 150 ms y que deshacer sea guardar al revés. Pásalo si tocas `microsonidos.js` |
| `picar.js` | Picar el suelo: el golpe, lo que salta en cada skin y el hoyo que se cierra solo |
| `server.js` | Servidor en 127.0.0.1. Lee y escribe las notas, y une chats, bots y refs en `/api/state` |
| `actualizar.js` | Buscar y traer actualizaciones, lado servidor: git y relevo del proceso |
| `boton-actualizar.js` | Los dos botones de actualizar, lado página: avisos y recarga |
| `VERSION`, `CHANGELOG.md` | La versión, que sale en «Ajustes», y lo que trae cada una en palabras sencillas. Un cambio visible se apunta aquí, además de en `novedades.js` |
| `ajustes.js` | Ventana «Ajustes»: versión, actualizaciones, conexión de cada IA, si se puede entrar desde el móvil, skins, lado de la columna, avatares, avisos, animaciones y repaso de novedades |
| `respaldo.js` | «Tus notas a salvo», en «Ajustes»: el botón que baja todas las notas y cómo van las copias automáticas |
| `copia-git.js` | Subida opcional de las notas a una rama aparte de un repositorio privado. Clon propio, solo avance rápido, y antes comprueba que el destino es privado |
| `guardado.js` | Dónde se guarda lo de respaldo: una carpeta por carpeta de tareas, nunca dentro de ella, y escribir un archivo entero o nada |
| `fotos.js`, `fotos.css` | Las fotos de una tarea: pegarlas, soltarlas o elegirlas con «Foto», achicarlas antes de subirlas y enseñarlas en la nota y en la franja |
| `capturas.js`, `capturas.test.js` | La última foto de `adjuntos/` de cada tarea, en pequeño, en su caja y en su tarjeta. Se reduce una vez a 320×240 y se cargan de dos en dos; al irse la tarea o la foto se suelta. En la caja va abajo a la derecha solo si no toca nada de lo que ya hay (`ocupa`, en `face`), y con varias IAs no va |
| `voz.js`, `voz.css` | Las notas de voz: grabar hasta 2 minutos con «Voz» (solo en el móvil), oírla antes de guardarla y el botón que la toca en la nota, también en el PC |
| `voz.test.js` | `node --test`: qué grabación entra, su tope, que se oye y va en el ZIP, y qué se dice si no se puede grabar. Pásalo si tocas `voz.js`, `adjuntos.js` o `archivos.js` |
| `notas.js`, `notas.css` | Las notas aparte de una tarea: «Nota nueva», volver a escribir en una y su enlace. El editor es el de siempre, `bigNote()` |
| `adjuntos.js` | Lo que el tablero guarda en `adjuntos/`, lado servidor: qué es de verdad cada foto, su nombre y su tamaño, y crear y guardar las notas aparte |
| `adjuntos.test.js` | `node --test`: tipo falso, demasiado grande, otra página, solo lectura, una ruta en la petición, y una nota que no está en `adjuntos/`, que la tarea no enlaza o que cambió fuera. Pásalo si tocas `adjuntos.js`, `archivos.js` o el ZIP |
| `copias.js` | Las copias automáticas, lado servidor: cuándo se hace una y cuáles se quedan |
| `copias.test.js` | `node --test`: la carpeta, la rotación, y que una carpeta de tareas vacía o borrada no eche copias buenas. Pásalo si tocas `guardado.js` o `copias.js` |
| `bajar.js` | Dar un archivo hecho en la página: descarga o, en un iPhone, su hoja de compartir. Lo usan la foto y el ZIP |
| `zip.js` | El ZIP de las notas, lado servidor y sin dependencias: `notas()` lee la carpeta, `adjuntos()` lo de `adjuntos/` y `zip()` lo escribe |
| `zip.test.js` | `node --test`: que otro programa (Python) lo abra con los mismos bytes, y 403 a otra dirección. Pásalo si tocas `zip.js` o `/api/exportar` |
| `versiones.js` | Las versiones anteriores de una nota, lado servidor: `save()` guarda cómo estaba y cómo queda, hasta 30 por nota. Los cambios pequeños y seguidos se juntan |
| `versiones.test.js` | `node --test`: editar, renombrar, volver, y que una nota nueva no herede la historia de otra. Pásalo si tocas `versiones.js`, `nombres.js` o la escritura en `server.js` |
| `anteriores.js` | «Versiones» de una nota: la lista, qué cambiaría y volver a una. También `hora()`, para decir cuándo |
| `papelera.js` | La papelera, lado servidor: sacar una nota de la carpeta con sus versiones, devolverla y borrarla para siempre. Copia, comprueba y solo entonces quita |
| `papelera.test.js` | `node --test`: los mismos bytes al volver, el nombre cogido, dos discos y un fallo a medias. Pásalo si tocas `papelera.js` o `find()` en `tarea.js` |
| `eliminadas.js` | «Eliminar tarea», en su columna, y «Papelera», en «Ajustes» |
| `solo.js` | «Solo lectura»: el interruptor de «Ajustes», el letrero de arriba y la lista `ESCRIBEN` de lo que se va. Si añades un botón que escriba, ponlo en esa lista |
| `solo.test.js` | `node --test`: con `--solo-lectura`, 403 en cada ruta de escritura, y `tarea.js` y las copias siguen. Pásalo si añades una ruta a `server.js` |
| `conexiones.js` | Estado de la conexión con cada IA y el texto para conectarla |
| `novedades.js` | Recorrido por lo nuevo. La lista de entradas está al principio |
| `movil.js`, `movil.css` | El tablero en un móvil o una tableta: qué aparato es, los dedos sobre el suelo 3D, a qué tarea apunta un toque, la barra de pestañas, el teclado y el aspecto. Lo que cambia, en «Desde el móvil» |
| `prueba-500.js`, `coste.test.js` | Lo que cuesta el tablero. `node prueba-500.js`: 500 tareas en una carpeta temporal, tiempos en veces una calibración de este equipo, sale con 1 si algo pasa de `LIMITE`. Córrela si tocas `state()` o `tarea.js lista`. `coste.test.js`, en la suite, cuenta archivos y bytes por tarea, sin relojes. Si un límite salta, busca qué lo encareció antes de subirlo |
| `primera.js`, `primera.test.js` | La lista de mientras se abre: módulo aparte, antes que el del tablero, que no puede importar three ni nada que lo importe. Pinta al segundo; o antes de montar el 3D (`antes()`), que bloquea la página, si la última vez tardó (`apertura`); `quita()` la llama `index.html` con el primer dibujo. Pasa la prueba si lo tocas |
| `ritmo.js`, `ritmo.test.js` | Cuándo se dibuja: seguido mientras algo se mueve, suelto si solo laten luces y avatares, nunca con la pestaña oculta ni en la «Lista». Tras 8 s sin que el dueño toque nada, lo suelto baja de 20 a 10 por segundo (`QUIETO`, `LENTO`). `wake()` y el final de `frame()` lo llaman. Pasa la prueba si lo tocas |
| `calidad.js`, `calidad.test.js` | La calidad del dibujo: mide los fotogramas seguidos y, si van a menos de 24 por segundo, baja un paso (`PASOS`). Solo sube al recargar, al cambiar de skin o con «Calidad siempre completa». `aplica()` va justo antes de dibujar. Pasa la prueba si lo tocas |
| `ahorro.js`, `ahorro.test.js` | El ahorro de batería: `si` y `pon()`. `movimiento.js`, `calma.js`, `calidad.js` y `ritmo.js` lo preguntan (`ahorra`, `poco`) y no guardan nada por él. Pasa la prueba si lo tocas |
| `rendimiento.js` | La sección «Rendimiento» de «Ajustes». `abierto()` apunta cuánto tardó en verse el tablero; los dibujos por segundo salen de `ritmo.js`. Solo mira, y con la ventana abierta: no pide fotogramas |
| `reparto.js`, `reparto.test.js` | El suelo en un teléfono, en cuentas: cuántas cajas caben a lo ancho, dónde va cada zona y a qué tamaño se ve. Pasa la prueba si lo tocas |
| `telefono.css` | Los mandos sobre el 3D en un teléfono: la franja de arriba, la barra de pestañas y lo que se acorta |
| `plena.js`, `plena.css` | Una columna a pantalla completa en el móvil: abrirla desde su pestaña, tirar de ella y cerrarla |
| `plena.test.js` | `node --test`: cuándo tira el dedo y cuándo la cierra. Pásalo si tocas `plena.js` |
| `alta.js` | «Nueva tarea» en el móvil: título y siguiente paso, y el resto en «Más opciones» (`#nmas`). Un campo nuevo del formulario que no sea imprescindible se añade a su lista |
| `gestos.js`, `gestos.css` | Deslizar una tarjeta de la lista del móvil: cuándo es de lado, qué hace cada lado y la tarjeta que sigue al dedo |
| `gestos.test.js` | `node --test`: el eje, el borde, el tercio y a qué zona lleva cada lado. Pásalo si tocas `gestos.js` |
| `manifest.webmanifest`, `icono-*.png` | El tablero como aplicación en la pantalla de inicio: nombre, colores e icono. Los pasos y «Recargar el tablero», en `ajustes.js` |
| `ligero.js` | Lo que sale hacia el móvil, comprimido una vez por contenido y solo si ha cambiado |
| `paquetes.js`, `paquetes.test.js` | Junta en el servidor el JS y el CSS de la página. La dirección lleva el hash. Si falla, se sirven los archivos sueltos. `node --test` si lo tocas |
| `fuera.js`, `sw.js`, `fuera.test.js` | Copia de las tareas en el aparato, cola sin conexión y service worker. No guarda notas privadas ni tokens |
| `idem.js`, `idem.test.js` | Una escritura con la misma clave no se aplica dos veces, tampoco tras reiniciar |
| `acceso.js` | Desde qué direcciones se puede pedir algo: este PC y, si está puesto, `origin` |
| `acceso.test.js` | `node --test`: lo que entra y lo que recibe 403. Pásalo si tocas `acceso.js` o la parte http de `server.js` |
| `config.js` | Carga flags, entorno y `config.json`. `prueba` solo si `--tasks`, `TABLERO_TASKS_DIR` o `prueba`/`test` en la config; una `tasksDir` de `config.json` no marca la pestaña |
| `config.test.js` | `node --test`: `claudeFolder` puesta, vacía y mal. Pásalo si tocas `config.js` |
| `lanzador.js`, `lanzador.test.js`, `windows/` | Lanzador de Windows: lee puerto y `tasksDir`, sondea si el tablero ya escucha, reintentos. `Tablero3D.cs` es la bandeja. `windows\build.cmd` / `instalar.cmd` / `desinstalar.cmd`. `node --test` si tocas `lanzador.js` |
| `otras-ias.js` | Actividad de Grok Bot y Cursor (solo lectura) |
| `sesiones.js` | Las carpetas donde la app de Claude guarda sus chats |
| `sesiones.test.js` | `node --test`: los chats de Claude salen desde cada carpeta, sin repetirse. Pásalo si tocas `sesiones.js` |
| `otras-ias.test.js` | `node --test`: qué bot de Grok es el coordinador. Pásalo si tocas `otras-ias.js` |
| `mensajes.js` | Envía un mensaje a un chat de Claude en marcha |
| `mensajes.test.js` | `node --test`: si no se entrega, sale el motivo real. Pásalo si tocas `mensajes.js` |
| `refs.js` | Detecta PRs y tickets si hay trackers configurados; si no, no hace nada |
| `permanentes.js`, `permanentes.test.js` | Tareas permanentes: horario, próxima fecha, racha e iteraciones. `node --test` si tocas el horario, el frontmatter o `tarea.js hecha` |
| `cuentas.test.js`, `losa.test.js` | Barra limpia con popover de recuentos, y losa 3D de las permanentes en cada skin |
| `consumo.js`, `consumo-ui.js`, `consumo.test.js` | Consumo de Claude por tarjeta: `node consumo.js asociar <session_id> "<título>" [--desde ISO] [--hasta ISO]`. El registro va en `~/.claude/consumo-tarjetas.json` (`consumoFile` o `TABLERO_CONSUMO_FILE`), nunca en el repositorio. Solo tokens, sin porcentajes de cuota. `node --test` si lo tocas |
| `tarea.js` | Comando con el que las IAs firman tareas: `lista`, `empezar`, `soltar`, `nueva`, `preguntar`, `respuestas`, `permanente`, `hecha`, `ordenes`, `errores`. `soltar` admite `--prueba` y `--nota` |

Cambios en `index.html`, `plegadas.js`, `resultados.js`, `aperturas.js`, `de-hoy.js`, `quien-antes.js`, `ocupada.js`, `reabre.js`, `cambios-nota.js`, `ayuda-tarea.js`, `imprime.js`, `sin-titulo.js`, `fecha-paso.js`, `dato-caja.js`, `anterior.js`, `leidas.js`, `de-bot.js`, `de-bot.css`, `edad.js`, `hoja-paso.js`, `hoja-paso.css`, `columnas-lista.js`, `nueva-proyecto.js`, `proyectos.js`, `skins-vista.js`, `mis-filtros.js`, `voz.js`, `voz.css`, `gestos.js`, `gestos.css`, `plena.js`, `plena.css`, `reparto.js`, `telefono.css`, `alta.js`, `fotos.js`, `fotos.css`, `notas.js`, `notas.css`, `actividad.js`, `firma.js`, `firma.css`, `conexion.js`, `conexion.css`, `rotas.js`, `medio.js`, `cerrar.js`, `seleccion.js`, `grupo.js`, `seguir.js`, `volver.js`, `vista-guardada.js`, `vuelve-icono.js`, `libres.js`, `enlace.js`, `enlace-filtro.js`, `letra.js`, `letra.css`, `salud-ajustes.js`, `version-nueva.js`, `pasos.js`, `pasos.css`, `contraste.js`, `contraste.css`, `elegida.js`, `columna.js`, `columna.css`, `ficha.js`, `ficha.css`, `plegar.js`, `plegar.css`, `foto.js`, `hora.js`, `sonido.js`, `microsonidos.js`, `bajar.js`, `respaldo.js`, `anteriores.js`, `eliminadas.js`, `solo.js`, `mapa.js`, `mapa.css`, `presencia.js`, `presencia.css`, `trabajan.js`, `tocada.js`, `pila.js`, `tactil.js`, `tactil.css`, `ultimas.js`, `calma.js`, `leyenda.js`, `hud.css`, `lista.js`, `lista.css`, `preguntas.js`, `preguntas-extra.js`, `preguntas-extra.css`, `turno.js`, `marca-turno.js`, `turno.css`, `pregunta.js`, `pregunta.css`, `bandeja.js`, `bandeja.css`, `por-entregar.js`, `por-entregar.css`, `avisos.js`, `casillas.js`, `invocar.js`, `crean.js`, `comparar.js`, `comparar.css`, `resumen.js`, `dia.js`, `dia.css`, `varias.js`, `varias.css`, `relevos.js`, `enlaces-nota.js`, `tocadas.js`, `presenta.js`, `presenta.css`, `cartel.js`, `mis-respuestas.js`, `mis-respuestas.css`, `foto-columna.js`, `resalta.js`, `capturas.js`, `junta.js`, `junta.css`, `franja.js`, `visor.js`, `visor.css`, `filtros.js`, `filtros.css`, `vista.js`, `vista.css`, `archivadas.js`, `etiquetas.js`, `etiquetas.css`, `organizar.js`, `organizar.css`, `distintivos.js`, `subtareas.js`, `recordar.js`, `nota-privada.js`, `pausa.js`, `fijar.js`, `orden.js`, `teclas.js`, `plantillas.js`, `acciones.js`, `skins.js`, `skins.css`, `mazmorra.js`, `mimic.js`, `forja.js`, `cyberpunk.js`, `koi.js`, `ciber.js`, `playa.js`, `castillo.js`, `orilla.js`, `avatares.js`, `elenco.js`, `elenco-neon.js`, `elenco-clasicos.js`, `cuerpos1.js`, `cuerpos2.js`, `neon.js`, `neon1.js`, `neon2.js`, `clasicos.js`, `clasicos1.js`, `clasicos2.js`, `puente.js`, `escultor.js`, `taller.js`, `poule.js`, `lava.js`, `picar.js`, `paseo.js`, `boton-actualizar.js`, `ajustes.js`, `vestidor.js`, `movil.js`, `movil.css`, `manifest.webmanifest`, los `icono-*.png`, `seguimiento.js`, `seguimiento.css`, `linea-tiempo.js`, `avatares-caja.js`, `caja-marcas.js`, `caja-marcas.css`, `limpieza.js`, `cierre-nota.js` o `novedades.js`: basta recargar la página. Cambios en otro `.js`: hay que reiniciar el servidor. Un archivo nuevo para la página necesita su propia línea en `server.js`: solo se sirven `/`, `/fotos.js`, `/fotos.css`, `/columna.js`, `/columna.css`, `/ficha.js`, `/ficha.css`, `/plegar.js`, `/plegar.css`, `/foto.js`, `/mapa.js`, `/mapa.css`, `/presencia.js`, `/presencia.css`, `/trabajan.js`, `/tocada.js`, `/pila.js`, `/tactil.js`, `/tactil.css`, `/ultimas.js`, `/calma.js`, `/leyenda.js`, `/hud.css`, `/lista.js`, `/lista.css`, `/pregunta.js`, `/pregunta.css`, `/preguntas-extra.js`, `/preguntas-extra.css`, `/invocar.js`, `/crean.js`, `/comparar.js`, `/comparar.css`, `/resumen.js`, `/dia.js`, `/dia.css`, `/varias.js`, `/varias.css`, `/relevos.js`, `/enlaces-nota.js`, `/tocadas.js`, `/presenta.js`, `/presenta.css`, `/cartel.js`, `/mis-respuestas.js`, `/mis-respuestas.css`, `/foto-columna.js`, `/resalta.js`, `/capturas.js`, `/junta.js`, `/junta.css`, `/franja.js`, `/visor.js`, `/visor.css`, `/filtros.js`, `/filtros.css`, `/vista.js`, `/vista.css`, `/archivadas.js`, `/etiquetas.js`, `/etiquetas.css`, `/organizar.js`, `/organizar.css`, `/distintivos.js`, `/subtareas.js`, `/recordar.js`, `/nota-privada.js`, `/espera.js`, `/espera.css`, `/hilos.js`, `/pausa.js`, `/fijar.js`, `/orden.js`, `/teclas.js`, `/plantillas.js`, `/acciones.js`, `/skins.js`, `/skins.css`, `/skins.webp`, `/mazmorra.js`, `/mimic.js`, `/forja.js`, `/cyberpunk.js`, `/koi.js`, `/ciber.js`, `/playa.js`, `/castillo.js`, `/orilla.js`, `/manifest.webmanifest`, `/icono-*.png` (los cuatro que hay), `/avatares.js`, `/elenco.js`, `/elenco-neon.js`, `/cuerpos1.js`, `/cuerpos2.js`, `/neon.js`, `/neon1.js`, `/neon2.js`, `/puente.js`, `/escultor.js`, `/taller.js`, `/elenco.webp`, `/poule.js`, `/lava.js`, `/picar.js`, `/paseo.js`, `/boton-actualizar.js`, `/ajustes.js`, `/vestidor.js`, `/movil.js`, `/movil.css`, `/reparto.js`, `/telefono.css`, `/novedades.js`, `/conexion.js`, `/conexion.css`, `/firma.js`, `/firma.css`, `/compositor.js`, `/envio.js`, `/indice.js`, `/microsonidos.js`, `/seguimiento.js`, `/seguimiento.css`, `/linea-tiempo.js`, `/avatares-caja.js`, `/caja-marcas.js`, `/caja-marcas.css`, `/limpieza.js`, `/cierre-nota.js` y `/api/*`.

## Datos
La fuente de verdad son las notas `tasksDir/*.md` con `type: task`. No hay base de datos. El repositorio no incluye notas de ejemplo. El navegador guarda en localStorage solo cosas visuales: `junta` (el tablero y la lista a la vez, en ese PC), `huecos` (sitio de cada caja, también el orden a mano), `vista` (zoom, ángulo y sitio de la cámara), `pestana` (la última columna elegida en la barra del móvil: `mine`, `claude`, `wait`, `parked` o `done`), `ocultar-libres`, `grupos` (desplegables), `relevo` (chats nuevos pendientes de vincular), `vistos` (bots con figura que ya han salido, para la poule), `gente` (los últimos de cada IA, para saber quién cae en la fosa), `skin` (la elegida), `calidad` (`completa` si el dueño no quiere que baje sola), `ahorro` (el ahorro de batería), `apertura` (ms que tardó el 3D la última vez), `lado` (`izq` o `der`, el de la columna), `ancho` (el de la columna, en píxeles, solo si se cambió), `plegada` (si está plegada), `letra` (`grande` o `enorme`, la de la columna; sin ella, normal), `contraste` (`1` o `0`; sin ella, lo que pida el sistema), `mapa` (si se ve el minimapa), `lista` (si en este navegador se ve la lista), `columnas-fuera` (las columnas que no salen en ella), `archivar` (los días de «Archivar las cerradas»), `pausa` (si se oculta lo que está en pausa y con qué etiquetas), `invocadas` (cuándo se pasó cada tarea al coordinador), `avisos` y `avisos-no` (si se encendieron y si se dijo «Ahora no»), `avisadas`, `recordadas` y `mirando` (para que dos pestañas no avisen de lo mismo), `contestadas` (a qué pregunta de cada chat se contestó desde aquí, una semana), `pospuestas` (hasta cuándo está apartada cada pregunta), `leidas` (las preguntas leídas sin contestar, 60 días), `dato-caja` (qué dice la franja de la caja, `lineas` incluido; sin ella, lo de siempre), `orden-aparcado` (si «Aparcado» va por fecha), `columnas-plegadas` (las columnas plegadas a una franja), `abiertas` (cuándo abriste cada tarea, 90 días), `panel-cerrado` (si el tablero empieza sin tarea abierta), `lee-si-firmada` (si una tarea firmada se abre en solo lectura), `respondidas` (las últimas respuestas, por si la nota aún no las tiene), `animaciones` (solo si se tocó el interruptor), `calma` (si está el «Modo calma»), `sonido` y `sonido-perfil` (si suena y cómo), `solo` (si este navegador está en solo lectura), `elenco` (los avatares desmarcados, el cuerpo de cada chat y cuáles se eligieron a mano), `novedades` (entradas ya vistas), `novedades-ofrecidas` (las que ya salieron solas una vez), `visita` (foto ligera de la última visita: zona, pregunta y si está cerrada) `ias-paso` (desde cuándo no cambia el siguiente paso de una tarea en «IAs») y `leido` (el texto de la nota la última vez que cerraste esa tarea, para decir cuánto cambió). En sessionStorage, `abierta`: la tarea abierta en esa pestaña.

Las fotos están en `adjuntos/`, dentro de la carpeta de tareas, y la nota lleva su enlace: `![Foto](adjuntos/2026-12-26-101530-a1b2c3.jpg)`. No hay otra lista. Git no las ve. Ahí van también las notas aparte: `[Ideas](adjuntos/Ideas.md)`, sin `type: task`, con los espacios del nombre como `%20`.

Fuera de la carpeta de tareas, el tablero guarda lo de respaldo en `respaldoDir` (o `.respaldo`, junto a la configuración): `<carpeta de tareas>-<id>/copias` (ZIP), `versiones/<nota>.md/`, `papelera/<cuándo>/`, `errores.json` y `privadas/` (del dueño: no la abras). No escribas ahí ni lo uses como fuente: la verdad son las notas. Usa `tarea.js` con el mismo `--config` que el servidor, o las versiones y la papelera serán otras.

| Campo | Significado |
|---|---|
| `status` | `active`, `waiting`, `parked`, `done` |
| `toca` | De quién es el turno: el dueño, `Claude`, `Cursor`, `Grok` u otra persona. Con `status`, decide la zona |
| `priority` | `high`, `medium`, `low`: la fila |
| `next`, `due`, `created` | Siguiente paso, fecha límite y fecha de creación |
| `mtime` | Último cambio del archivo de la nota, en ms. Lo pone el servidor al leer; no va en la nota |
| `creada_por` | Quién la creó: el dueño, `Claude`, `Cursor`, `Grok` o `Grok · Nombre del bot`. Lo pone el servidor al crearla o duplicarla; la página no puede cambiarlo. Las de antes no lo tienen |
| `creada_hora` | A qué hora se creó, `HH:MM`. Lo pone el servidor, también con `tarea.js nueva`; la página no puede cambiarlo. Las de antes no la tienen: solo se dicen los días |
| `ia` | IA principal: decide qué app abren los botones |
| `chat` | Chat principal: `local_…` (Claude), `grok_…`, `cursor_…` |
| `ia_bot`, `ia_desde` | Firma: bot y hora. Las pone `tarea.js`; caduca a las 4 h. Única excepción: el dueño, con «Renovar» o «Liberar» |
| `puente` | `Claude` si el Grok que firma dirige a un Claude. Es parte de la firma: la pone `tarea.js --puente Claude` y se va con ella |
| `equipo` | Otras IAs, separadas por espacios: id de chat o nombre de la IA, con `@hora` si ha firmado y `>Claude` detrás si es un Grok que lo dirige. Máximo 6 |
| `pregunta`, `respuestas`, `pregunta_de` | Pregunta abierta para el dueño, hasta 5 respuestas separadas por ` | ` (la recomendada acaba en «(recomendada)») y quién la hizo, con `@hora`. Las pone `tarea.js preguntar` |
| `pospuesta` | Hasta cuándo una pregunta queda apartada. Un sello `AAAA-MM-DDTHH:MM` o un JSON de clave → sello. Lo pone la página al pulsar «Posponer»; al pasar la hora se quita |
| `aparque` | Motivo al aparcar: `luego`, `bloqueada` o `descartada`. Vacío si no se dijo. Se quita al salir de `parked` |
| `prueba` | `1` si una IA pide que el dueño pruebe lo hecho. Lo pone `tarea.js soltar <IA> "Título" --prueba`. El dueño lo quita. No es una pregunta |
| `criterio` | Qué hace falta para dar la tarea por hecha. Opcional, hasta 600 caracteres. En la página, «Para darla por hecha». `tarea.js` lo pone con `--criterio "<texto>"` en `nueva`, `empezar` o `soltar`. Vacío, se quita |
| `toca_desde` | Cuándo pasó a «Me toca». Lo pone el servidor. Si falta, la página usa una versión, la última suelta o el mtime. No se escribe una fecha inventada |
| `aparcada` | Cuándo se aparcó. Lo pone el servidor. Si falta, el filtro de una semana usa una versión o el mtime como mínimo |
| `area` | Proyecto o área de la nota. Si falta, vale la primera etiqueta |
| `antes` | Los nombres que tuvo la tarea, separados por ` | `, el último al final. Lo pone el servidor al cambiarlo; no lo escribas a mano |
| `id` | El nombre fijo de la tarea para las órdenes: 8 letras y cifras. Lo pone el servidor al crearla o, en una de antes, la próxima vez que se escriba en su nota; nunca por leerla. Se queda al cambiar de nombre y una copia recibe otro. No lo escribas a mano |
| `firmas` | El historial: una entrada por cada vez que una IA la ha tenido, separadas por ` | `, la más vieja primero. `2026-12-25T10:00 renovada 2026-12-25T12:30 prorrogada 2026-12-25T12:50 soltada 2026-12-25T13:00 Grok: Nombre del bot`. Con `~` delante, ya la tenía a esa hora. Hasta 15. Lo escribe el servidor; no lo escribas a mano |
| `renovaciones` | Opcional: cuántas veces renovó la IA cada firma viva. Lo pone el servidor o `tarea.js` a la vez que `firmas`; una firma de antes, sin número, se queda sin él |
| `entregas` | Respuestas del dueño desde el móvil que esperan a su IA, y las tres últimas entregadas. Las pone y las quita el tablero: no la escribas a mano, léelas con `tarea.js respuestas` |
| `cerrada` | Cuándo pasó a `done`. La pone y la quita el servidor, venga de la página o de `tarea.js`; no la escribas a mano. Con `~` delante es aproximada |
| `archivada` | Cuándo se archivó. La tarea sigue en `done`, en su nota y en la misma carpeta. Se va al salir de `done` |
| `etiquetas` | Etiquetas libres, separadas por ` | `: `ui | año nuevo`. Hasta 12, de 40 letras. También se lee una lista de YAML, con sus comentarios (`# …`); si va entre corchetes en varias líneas, se lee pero no se cambia desde la página |
| `espera` | Tareas a las que espera, como lista de enlaces: `["[[Título]]", "[[Otra]]"]`. Hasta 20. También se lee en varias líneas con `- ` |
| `fijada` | Cuándo se fijó. La página manda `1` y el servidor pone la hora |
| `favorita` | `1` si es favorita. La pone el dueño; no cambia su sitio. Vacía, la línea se va |
| `madre` | De qué tarea es subtarea: `"[[Título]]"`, una sola. Un solo nivel: una subtarea no tiene subtareas. Vacía, la línea se va |
| `proyecto` | Un proyecto, de 40 letras como mucho. Su color sale del nombre. Vacía, la línea se va |
| `ambito` | `trabajo` o `personal`. Otra cosa no cuenta |
| `talla` | Tamaño estimado: `S`, `M` o `L`. Solo es una marca |
| `silenciada` | `1` si no avisa: ni sonido, ni aviso del sistema, ni marca en la pestaña. Sus preguntas se cuentan igual (`calla` en `avisos.js`) |
| `recordar` | A qué hora vuelve: `AAAA-MM-DDTHH:MM`. Con `~` delante, ya ha llegado y espera un «Visto», que la quita. El `~` lo pone la página |
| `permanente`, `repite`, `weekdays`, `times_per_week`, `every_n_days` | Tarea que se repite. `repite` es `weekdays` (días 1–7, lunes=1), `times_per_week` o `every_n_days`. Sin `permanente`, la nota no cambia |
| `proxima`, `racha`, `veces`, `iteraciones` | Próxima fecha, racha, total e historial JSON de cada vez (`t`, `por`, `nota`). Los escribe el servidor al marcar «Hecha esta vez»; una permanente no pasa a `done` |
| `refs` | PRs y tickets fijados a mano, si hay trackers: `pr:123`, `PROJ-42` o la dirección de una PR de otro repositorio |
| `archivos` | Archivos fijados a mano, separados por ` | `: `docs/plan.md` |

También lee, sin escribir, y solo si esas apps están en este PC:
- Chats de Claude: `claude-code-sessions` en `%APPDATA%/Claude` y en `%LOCALAPPDATA%/Claude-Data/<paquete>` (según cómo se instaló la app en Windows), y `~/.claude/projects/*.jsonl` (contexto y resúmenes de `wrap_up`).
- Grok Bot: `%APPDATA%/Grok Bot/sand-client-persistence` (bots, grupos, mensajes recientes).
- Cursor: `~/.cursor/projects/*/agent-transcripts`.
- PRs abiertas: el archivo `prs.prsFile`, si está configurado.
- El registro de chats, si `chatRegisterPath` apunta a un archivo.

Son archivos internos de otras apps: si una actualización cambia su formato, esa parte sale vacía y «Ajustes» dice qué falla. Empieza por ahí si «desaparece» una IA.

## `tarea.js`
```bash
node tarea.js lista Claude --tasks ./tasks
node tarea.js nueva Claude "Título" --next "Siguiente paso"
node tarea.js empezar Claude "Título"
node tarea.js empezar Grok "Título" --puente Claude
node tarea.js soltar Claude "Título" --status waiting --toca Me
node tarea.js soltar Claude "Título" --prueba --toca Me
node tarea.js soltar Claude "Título" --status done --nota "Probado en el móvil"
node tarea.js preguntar Claude "Título" "¿Pregunta?" --recomendada "Una respuesta" --otras "Otra | Otra más"
node tarea.js respuestas Cursor
node tarea.js nueva Claude "Correr" --permanente --repite times_per_week --times-per-week 3
node tarea.js permanente Claude "Correr" --repite weekdays --weekdays 1,3,5
node tarea.js hecha Claude "Correr" --nota "5 km"
```
**Al volver a una tarea, y siempre que hayas preguntado algo, mira si te contestaron desde el móvil**: `respuestas` con tu nombre, y `--bot` si eres un bot de Grok. Te da la pregunta y la respuesta, y las apunta como recogidas: salen una sola vez, así que hazles caso en ese momento. Con un título detrás, solo las de esa tarea. `lista` y `empezar` te avisan si hay alguna. Si hay varias, van en orden y manda la última.
**Si necesitas que el dueño decida algo, usa `preguntar`**: lo ve arriba de la tarea y contesta con un clic. Hasta 5 respuestas cortas, que se entiendan solas. `--recomendada` solo si de verdad recomiendas una. Un bot de Grok añade `--bot`. Repetirlo cambia tu pregunta; la de otra IA no se pisa.
**Si eres Grok y diriges a un Claude**, firma con `--puente Claude` (con `empezar` o `nueva`): tu avatar arde en naranja y morado. Dura lo que tu firma: ponlo también al renovarla, y repite `empezar` sin él si sigues solo. Vale igual si estás en `equipo`.
**Si `tarea.js` dice que una tarea está en la papelera**, la eliminó el dueño: no la crees otra vez ni la saques de ahí. Para de trabajar en ella y, si crees que es un error, pregúntaselo en tu chat. Ninguna IA elimina ni restaura: solo el dueño, desde la página.
**Si `nueva` dice que no puedes crear tareas**, lo ha apagado el dueño para ti en «Ajustes». No la crees de otra forma, tampoco escribiendo el archivo: pídesela en tu chat o con `preguntar` en una tarea tuya. Lo demás de `tarea.js` funciona igual.
**Si `empezar` dice «OJO»**, la tarea espera a otras sin terminar. Tu firma queda puesta: haz solo lo que no dependa de ellas y, si no hay nada, suéltala con `soltar` o pregunta. No quites la espera por tu cuenta. `lista` también dice a qué espera cada una.
**Pide la lista con tu nombre** (`lista Claude`, `lista Cursor`, `lista Grok`): así el tablero dice cuándo la leíste por última vez. Sin nombre sale igual, pero no queda apuntado.
**`--json`, en cualquier orden**, da un solo objeto en la salida y nada más: `{"ok":true,"orden":"empezar","tarea":{…}}`, o `{"ok":false,"error":"…"}` con código 1. `lista` trae `tareas`; `respuestas`, `respuestas`; lo demás, `tarea` como ha quedado. Cada tarea lleva `id`, `title`, `file`, `status`, `toca`, `priority`, `next`, `ia`, `ia_bot`, `ia_desde`, `puente`, `equipo`, `espera`, `en_circulo` y `permanente`; lo vacío es `""`. Si los hay, `avisos` (los «OJO») y `te_esperan` (tareas con respuestas para ti). Úsalo en vez de leer el texto.
**Varios cambios de una vez**: `node tarea.js ordenes Claude cambios.json`, o la lista por la entrada. En PowerShell usa un archivo: la tubería estropea las tildes.
```json
[{"orden":"soltar","tarea":"id:k3f9a0c1","toca":"Me","nota":"Probado"},
 {"orden":"nueva","tarea":"Revisar textos","next":"Leerlos"},
 {"orden":"preguntar","tarea":"Revisar textos","pregunta":"¿En inglés?","recomendada":"No","otras":["Sí"]}]
```
Hasta 50, de una sola IA: `empezar`, `soltar`, `nueva`, `preguntar`, `permanente` y `hecha`, con sus mismas opciones sin guiones (`times_per_week`; `prueba`, `quita` y `permanente`, con `true`) y las mismas reglas. Se miran todas antes: si una no vale, no se escribe nada. Si luego falla una escritura, para ahí y dice cuáles quedaron hechas (`hechas`) y cuáles no (`sin_hacer`): manda solo esas. No avisa ni despierta a nadie.
**Si el tablero falla**, `node tarea.js errores` da los últimos errores del servidor: qué, en qué archivo y línea, y cuántas veces. Es el mismo informe de «Ajustes», y se puede pasar a otro: no lleva mensajes, títulos, rutas ni claves.
**`id:xxxx` vale en lugar del título** en cualquier orden, menos `nueva`: `node tarea.js empezar Claude id:k3f9a0c1`. Es el campo `id` de la nota y no cambia aunque la tarea cambie de nombre; una de antes puede no tenerlo aún. Si dos notas llevan el mismo, da error y nombra las dos.
Acepta `--tasks` y `--config`. `lista` con cero tareas termina con código 0 y no imprime nada.

## Reglas de funcionamiento
- **Presencia** (`presencia.js`): el recuento de arriba cuenta bots distintos que trabajan ahora, no tareas. Sale de las mismas firmas y chats que `curran()`, más quien trabaja sin que ninguna nota abierta lo nombre. Un clic en el recuento deja tenues las cajas vacías; no las quita. **B** pasa al siguiente bot activo.
- **Avatares de la caja** (`avatares-caja.js`): un avatar por bot que trabaja o pregunta, no uno por IA. Un Grok con `--puente Claude` y otro bot de la misma tarea son dos figuras. Hasta 8; el resto, +N. Con 4 a 8 van algo más grandes y más juntos, sin tapar el título.
- **Brilla = trabajando ahora**, no «asignada», y siempre con su avatar encima: los dos salen de `curran()`. No los separes. Claude y Cursor: actividad en 3 min. Grok: 10 min. O una firma de menos de 4 h. El latido da una vuelta cada 4 s, a 20 fotogramas por segundo (10 si nadie toca nada): más rápido pide atención. Cuando una firma caduca, se suelta o se para, su luz se apaga en 1,5 s (`APAGA`, `brillo.js`) y su avatar se queda ese rato y se va con ella (`adios` en `posar()`); con dos IAs solo se apaga la que se va. Si se ha ido a otra tarea, no espera. En «quietas», al abrir y al volver, de golpe.
- **Cuántos trabajan** en el minimapa, la lista y el móvil lo cuenta `crearPresencia()`: un bot en dos tareas cuenta en las dos, así que las cajas, las zonas y ese total siempre suman. Sin nadie no hay número, ni pastilla, ni bloque. La barra de arriba usa el recuento de bots distintos.
- **Aro de lo que tocas** (`tocada.js`): claro y con filo oscuro, sin color de IA. Uno a la vez, unos 4 s, y solo por lo que hace el dueño: lo dispara la pila de «Deshacer» o abrir una tarea. Va con su propio reloj y no deja el bucle despierto.
- **Tacto** (`tactil.js`): pulsar hunde la caja; el hover dibuja un contorno; arrastrar enseña sombra, hueco y el nombre de la zona; soltar rebota; guardar destella y pone ✓; la prioridad y el deshacer deslizan; la respuesta elegida se marca y la pregunta se pliega; invocar gira al avatar. En «suaves», «quietas» o calma no hay hundido, rebote ni desliz: queda el color, el ✓ y el rótulo.
- **Últimas acciones** (`ultimas.js`): son la pila de «Deshacer» de esta visita, no un registro. Solo la última lleva botón, y es el mismo `doUndo()`.
- **Modo calma** (`calma.js`) no depende del nivel de «Animaciones» ni lo cambia. Para los turnos y el vapor de la poule y deja un tercio de las partículas; andar, el brillo, el «?» y la fosa de lava siguen.
- **Vibrar al soltar** (`movil.js`): 10 ms, solo con el dedo y solo si la caja cambia de sitio. Nunca en «quietas» ni si el sistema pide menos movimiento. Safari en iPhone no deja vibrar a una página.
- **Cajas que cambian de zona** (`viaje.js`): si lo dicen las notas, la caja se desliza por el suelo. `traza()` busca el paso con menos cajas en medio y la levanta solo lo justo para pasar por encima de las que no puede rodear; sus avatares van con ella, sin gesto de volar. En «Hecho» las demás se corren a la vez. Si cambian más de cinco en una lectura, se funden. Lo que arrastra el dueño sigue con su muelle, y coger una caja corta su viaje. Si el suelo se recoloca, las que no han cambiado de hueco van con él.
- **Pisos** (`pisos.js`): uno nuevo crece en 0,7 s solo si la caja ya se había visto con menos. Todo lo que va sobre los pisos cuelga de `v.cima`, que sube con él: tapa, título, filo de luz, chincheta, etiqueta y avatares. Ponlo ahí, no en `v.g`. Si bajan, cambia sin más.
- **Cámara** (`camara.js`): un cambio en `V` que no venga de la mano es un vuelo de 0,5 a 0,8 s, que sale despacio y frena sin pasarse; otro salto a medio camino sigue con la velocidad que lleva. Lo que mueve la mano (arrastrar, girar, rueda, dedos, flechas, minimapa) va envuelto en `manual()` o llama a `camara.mano(V)`: corta el vuelo donde esté. Un gesto nuevo que toque `V` tiene que hacerlo. En «suaves», igual; en «quietas», directa.
- **Rastro** (`estela.js`): solo lo deja quien va a una tarea, por donde pisa de verdad; quien vuelve a la poule, no. Se borra en 0,8 s al llegar o si el paseo se corta.
- **Aro** (`aro.js`): uno por llegada, medio segundo, y solo tras un paseo a una tarea. Ni al abrir, ni al cambiar de skin, ni en la poule.
- **Relevo** (`cambios.js`): si en una tarea se va una IA y llega otra, juntas o con menos de 10 s entre las dos, la que se va saluda 1 s y la nueva ocupa su mismo sitio, nunca antes de que quede libre (`espera`). Si la primera ya iba de camino, se para y saluda desde allí. No lo es que una firma suelta resulte ser un chat de su misma IA. El brillo es de quien trabaja ahora: el nuevo sube mientras el otro baja.
- Color: naranja Claude, azul Cursor, morado Grok. Cada piso de una caja = 50k de contexto; ámbar desde 100k, rojo desde 150k.
- **«Sin conexión con el servidor»** (`conexion.js`) sale con dos lecturas seguidas falladas, o al momento si `post()` no llega, y se va con la primera buena, que trae todo de nuevo. Tiene su sitio en la cabecera: ningún aviso (`say`) la quita ni la tapa. Un error con el formato del servidor (JSON) no es falta de conexión y lo dice; otra respuesta sí, porque Tailscale contesta 502 si el tablero no está abierto. Durante «Actualizar» no se lee, así que no sale.
- **Notas que no se leen bien** (`cabecera.js`, `rotas.js`): solo se avisa de una nota que parece una tarea y tiene la cabecera rota, con su línea. Una nota corriente no sale nunca. YAML válido que el tablero no lee entero (un valor en varias líneas) tampoco está roto, pero ese campo no se cambia desde aquí. En una nota rota no se escribe nada (422) y nadie la arregla sola; las demás siguen igual. El fallo tiene que durar 3 s: hasta entonces vale lo último que se leyó bien, porque otro programa puede estar a medio guardarla.
- **Nada de otro se pisa sin verlo** (`medio.js`): quien edita la nota, «Siguiente paso» o el nombre guarda sobre lo que vio al empezar. Si eso ya no es lo que hay, sale una línea sin tocar lo escrito, y se elige: lo nuevo o «Guardar igual», que vale solo para la versión enseñada; si cambia otra vez, pregunta otra vez. La comprobación buena es la del servidor (`old`, `expect`, 409). «Guardar igual» en la nota cambia solo el texto: la cabecera de fuera se queda. Una casilla se marca sobre la nota tal como estaba pintada: si ya es otra, no se guarda. Todo campo nuevo que se escriba a mano tiene que hacer lo mismo.
- **Varias a la vez** (`seleccion.js`): cada nota se guarda por separado con el mismo `write()`, y en la pila de «Deshacer» entra una sola entrada con `varias`. Si una falla se queda donde estaba, elegida, y se dice cuál; las demás siguen movidas. Pasa por `alCerrar()`, que pregunta una vez por el grupo. La selección no se guarda: vive en la página.
- **Pasar a «Hecho» pregunta** (`cerrar.js`) si quedan casillas sin marcar o una IA está en ella (`ias()`), y solo entonces. Pasa por `moveTo()`, así que vale igual al arrastrar que en la lista «Zona». Se pregunta antes de tocar nada: cancelar no mueve la caja ni su hueco. Al confirmar se vuelve a leer, y si hay algo más que no se había dicho, pregunta otra vez. «Deshacer» y `tarea.js` no preguntan.
- **Enlace a una tarea** (`enlace.js`): `#tarea=<nombre>` con la dirección en la que está abierto el tablero, así que uno copiado en `localhost` solo vale en ese PC. Encuentra también por un nombre de antes. Abre la columna y centra la caja; si no se ve (archivada, en pausa o fuera de los filtros), una línea dice por qué y los filtros no se tocan. La dirección queda limpia al abrirlo. No tira nada a medias, y ese día el recorrido de novedades espera.
- **Enlace a un filtro** (`enlace-filtro.js`): `#filtros=<claves de FIL, con comas>&buscar=<texto>`. No se guarda nada en el servidor. Al abrirlo quita los que hubiera, pone los suyos y deja limpia la dirección. Una clave desconocida, o que ahora no cumple ninguna tarea, se salta y se dice. Si renombras una clave de `FIL`, los enlaces guardados dejan de traerla.
- **Los filtros se suman** (`filtros.js`): una tarea tiene que cumplir todos, y con dos IAs vale cualquiera de ellas. `FIL` (`index.html`) dice qué mira cada uno; el de una IA son las tareas que lleva o en las que está, trabaje o no. Los números de los botones son totales y no cambian al filtrar; lo que queda lo dice el aviso, también si no queda ninguna. «Sin siguiente paso» (`vacia`) son las que están en marcha con `next` vacío o solo con espacios.
- **Lo que espera al dueño lo dice solo `turno.js`**: una pregunta abierta, esté donde esté la tarea, o su turno (zona «Me toca»). El «?» de la caja, la línea de arriba de la columna, la lista, el minimapa, «N te tocan» y «Te toca N» del móvil salen de ahí; no lo cuentes por tu cuenta. El número de «Me toca» en el suelo es otra cosa: las cajas de esa columna.
- «N te tocan» (`#tocan`) va fuera de `#counts`, que se desliza, para que se vea siempre. «N te preguntan» son las que además tienen una pregunta.
- **La etiqueta** (`marca-turno.js`) es marfil y negra, con una forma suya: no usa ningún color de IA ni de piso, y no brilla. En la página, «?» va en claro y «TÚ», en oscuro. Sobre la caja 3D y en el minimapa solo se dibuja el «?» de una pregunta abierta: el «TÚ» flotante estorbaba. Tiene un tamaño mínimo en pantalla (`mide()`), para que se lea con el tablero entero. Está quieta, con una excepción: «?» sube y baja una vez, en 1 s, cuando llega una pregunta nueva, también si solo está en la nota (`signo.js`; en «suaves» aparece poco a poco y en «quietas», nada). Cuál es nueva lo dice `avisos.js` con `crearNuevas()`: nunca al abrir, al rehacer la caja ni al volver de detrás.
- La búsqueda mira título, siguiente paso, a quién le toca, chats y el texto de la nota, sin tildes. El texto de cada tarea se prepara una vez por cambio de datos (`textos`), nunca en cada fotograma.
- **Sello de «Hecho»**: `remate(g,w,h,t,tapa)` recibe `tapa(x,y,r)`, que dice si un círculo pisa las letras del título. El adorno que caiga encima se aparta o no se dibuja.
- **Alto contraste** va encima de la skin: `contraste.css` cambia las variables y `contraste.js` sustituye `cara`, `remate`, `caraLosa` y `rotulo` de cada skin. Un color nuevo de la página va en una variable o se mira también así: 4,5:1 en textos y en bordes de lo que se pulsa.
- **La letra de la columna** (`letra.css`) es un `zoom` en `#tray`, `#panel`, `#bandeja` y `#vestidor`, así que crece todo, botones incluidos. Lo que ahí dentro mida la pantalla o el teclado se divide entre `--zl`. Con la letra grande la ficha se desliza entera, en vez de repartirse el alto entre la nota y la caja de escribir.
- **La caja elegida con el teclado** (`elegida.js`) es la que tiene el foco en `#keys`, que solo tiene una parada de tabulador. `vecina()` mira el sitio de cada caja con el giro que haya, y salta las que un filtro apaga. Su aro es doble y blanco: el cian es de `seleccion.js`, que es para mover. La cámara solo va si la caja no se ve. Sin ninguna elegida, las flechas mueven la cámara; con Mayús, siempre. En la lista del móvil no hay cajas y no hace nada.
- **N** abre «Nueva tarea», **P** la siguiente que pregunta, **B** el siguiente bot activo y **M** quita o pone el sonido (`teclas.js`), nunca al escribir ni con una ventana abierta. P y «Te toca N» del móvil comparten `siguiente()`, en `crearAtajos`: P va solo por las preguntas; el botón, por todo lo que le toca, las preguntas primero. Una tecla nueva va también en `TECLAS`, que es lo que sale en «Ajustes».
- **Plantillas** (`plantillas.js`): rellenan el título y el siguiente paso de «Nueva tarea» solo si están vacíos o con el texto de otra plantilla. El siguiente paso tiene que bastarle a una IA que no lea nada más, en 600 caracteres.
- **Reabrir** (`acciones.js`) deja la tarea en `active` con el `toca` que tenía (sin él, el dueño) y quita las firmas: una de menos de 4 h la haría brillar sin que nadie trabaje. No avisa a nadie.
- **Renombrar** cambia el nombre del archivo y el primer `# título` si era el mismo. La nota vieja no se borra hasta que la nueva está entera. `/api/*` y `tarea.js` la encuentran también por un nombre de `antes`; una tarea que se llame así ahora va siempre primero. Pone al día los `[[enlaces]]` de las otras notas de la carpeta de tareas, no los de fuera de ella. El registro de chats solo se lee, también con los nombres de antes.
- **Duplicar** copia la nota sin lo que es de quien ya trabajó en ella: firma, chats, equipo, pregunta, fecha, PRs y archivos fijados, y líneas con fecha. Nace en `active`, del dueño, creada por él ese día. «Deshacer» borra la copia solo si sigue tal como nació; con cambios ofrece aparcarla. Es lo único que borra una nota.
- **Todo lo que la página guarde por archivo** (cajas, huecos, borradores, pestañas…) tiene que pasar por `muda()` en `index.html`: si no, se pierde al renombrar. Y una función que vive más que un repintado busca su tarea con `byF(archivo)`.
- Si eres una IA y la ruta de tu nota ya no existe, no la crees otra vez: `tarea.js empezar` con el título que conoces te dice cómo se llama ahora y dónde está.
- **La columna de una tarea dice cada cosa una vez.** En lectura: título, «Copiar índice», «Editar», pestañas Resumen e Historial; en Resumen, zona/prioridad/fecha/etiquetas, IAs con su hora, archivos, siguiente paso y nota; abajo, el compositor (pregunta, respuestas, foto, línea, siguiente paso y bot). El paso de ahora se lee arriba; la caja de abajo empieza vacía y lo que se escribe ahí lo sustituye. Vacía, no lo borra, y el envío usa el de ahora. Tocar el de arriba, o «Editar», deja corregirlo; «Añadir» le suma una línea. «Enviar a …» guarda el paso nuevo, si hay, y despierta a esa IA; «Solo guardar» solo escribe la nota. En «Editar»: zona, prioridad, fecha, etiquetas, espera, quién la trabaja, siguiente paso, archivos y la nota. El historial (avances, firmas, versiones) va en su pestaña. Antes de añadir algo, mira si ya está.
- **El resumen del día** solo dice lo que está en las notas: cierres, `created`, `firmas`, líneas `- dd/mm hh:mm:` y preguntas. El día es el del PC. Esas líneas no llevan año: `fechadas()` lo saca de su orden y de `created`, y si no se puede saber, lo dice. Lo de la papelera no sale. Las preguntas abiertas las da `preguntas.js`.
- **Comparar** no escribe nada y sale también en solo lectura. Dos notas muy largas no se emparejan línea a línea: solo sale lo que la otra no tiene, y se dice.
- **Esperar a otra tarea** no la mueve de zona ni impide trabajarla: solo se dice, en la caja, la lista y la columna. Cuenta como hecha si está cerrada, también archivada. Una que está en la papelera o no existe se enseña como tal y no frena. El servidor rechaza un círculo con los nombres; si alguien lo escribe a mano, se enseña. Al cerrarse la última, un aviso dice cuáles se pueden empezar: no despierta a ninguna IA. Los hilos son solo los de la tarea abierta.
- **El lado** es `data-lado` en `html`, puesto antes de pintar como la skin; mueve `#tray` y `#panel` juntos y solo por encima de 860 px. No des por hecho que el tablero empieza a 300 px: mide el lienzo.
- **El ancho** es `--ancho` en `html`, también puesto antes de pintar. Lo cambia `#borde` (`crearBorde`), de 300 px a media pantalla, y `--col` lo recorta si la ventana encoge, sin olvidar el elegido. Mientras se arrastra solo se reencuadra; al soltar se recalculan las columnas del suelo. En un teléfono no hay borde.
- **Plegada** es `data-plegada` en `html`, puesto antes de pintar; no deja tira, solo `#pliega`. Con una tarea, la bandeja o el vestidor abiertos la columna vuelve mientras duran (`pliegue.deRato`): entonces solo se reencuadra, las cajas no se recolocan. El botón, con algo abierto, lo cierra y pliega.
- «Zona» escribe `status` y `toca`. Con varias IAs en la tarea ofrece «IAs · Claude», «IAs · Cursor»…, una por cada una. En «Otros / espera», «Aparcado» y «Hecho» sale además el campo «Le toca a», que admite cualquier nombre.
- «Añadir o cambiar» es el único sitio para meter una IA o un chat: primero se elige y luego se suma o se pone en lugar del principal. El último resumen del chat sale en «Avances», no en su tarjeta.
- En los selectores del panel, de Grok solo sale el orquestador (el bot llamado «Grok Bot» o «Grok», o el de `coordinator`), que elige bot. Un bot concreto se asigna al arrastrarlo o en «Nueva tarea».
- Arrastrar un chat a una caja lo suma al equipo. Si no hay chat principal, o Grok está por repartir, queda como principal.
- La columna del centro, «IAs», es de las tres: ahí va toda tarea `active` cuyo `toca` es una IA. En la nota se escribe el nombre de la IA, nunca «IAs». Al soltar una tarea ahí sigue con la que tenía (`iaOf`); sin ninguna, Claude. `waiting` va siempre a «Otros / espera».
- Las cajas no cambian de sitio solas. No recolocar al refrescar. Las excepciones son las fijadas y «Hecho», que va por fecha de cierre (`porCierre`), la última primero: ahí el hueco no se elige.
- **La fecha de cierre** (`hechas.js`) se escribe dentro de `update()`: así vale para todos, y «Deshacer» la devuelve porque va en `prev`. Una tarea cerrada a mano, o antes de existir el campo, usa la del último cambio de su nota y sale como «hacia el». Leerla no toca la nota; lo que escriba en ella pasa antes por `sella()`, que le apunta esa fecha con `~`. Sin eso, un cambio cualquiera la haría parecer recién cerrada.
- **El historial de firmas** (`firmas.js`) es una entrada por firma, con su principio y su final, no una por clic. Se saca dentro de `update()` y `create()`: `tarea.js` pasa quién es (`por`); sin eso es el dueño, y la página no puede mandar el campo. Finales: `soltada` (la IA), `liberada` (el dueño), `caducada` (otra la cogió pasadas las 4 h; con la hora en que caducó) y `relevada` (otro bot de Grok). Renovar, o cambiar principal y equipo, no es otra entrada. «Deshacer» devuelve la firma con su hora de antes, y con eso se reabre su entrada. Al pasar de 15 se van las más viejas, nunca la que sigue puesta. Empieza el 25-12-2026: de una firma anterior solo se dice que ya estaba.
- **«Cogida hace 1 h 20 min»** cuenta desde el principio de su entrada en el historial: renovar no lo pone a cero. Si solo se sabe que ya la tenía, dice «hace al menos»; sin entrada, «Firmada hace». `firmas.cuenta()` cambia ese texto cada 10 s sin repintar la columna, así que no estorba a quien escribe.
- **Una firma avisa antes de caducar**: `estado()` dice `pronto` en los últimos 30 min y `caducada` al llegar a las 4 h. Sale como un reloj en la banda de la caja, junto al nombre de esa IA (en «+N», la peor), y en la columna con «Renovar» y «Liberar». Los dos van a `/api/firma` con el sitio y la hora de la firma que se ve: si ya es otra, 409. Renovar pone la hora de ahora (`prorrogada` en el historial, porque no es actividad de la IA) y conserva `puente`; liberar quita la hora y `puente`, y no toca `ia`, `ia_bot`, `status` ni `toca`. Ninguno avisa a la IA, y el tablero lo dice. En «Hecho» no hay aviso, ni si la IA trabaja en su chat sin firmar.
- **Última actividad y última lectura** son dos cosas. Actividad: lo más reciente de sus chats, de lo que firmó, renovó o soltó con `tarea.js` y de su pregunta abierta; lo que haga el dueño con su firma no cuenta. Lectura: solo `tarea.js lista <IA>`; que la página lea las notas para el dueño no lo es. Va en `lecturas.json`, por carpeta de tareas, y si no se puede escribir la orden sigue igual. Sin dato, «sin datos».
- **Archivar** es solo un campo: ni mueve ni borra la nota, y nada se archiva solo. El servidor escribe la hora (la página manda `1`) y `/api/archivar` lo hace con varias; con `quita` lo deshace solo en las que siguen con esa misma marca. `tarea.js empezar` en una archivada la devuelve a `active`.
- **«3/5» en la caja** (`casillas.js`) cuenta justo las casillas que `md()` deja marcar: las dos usan `ITEM` y `vallas()`. Dentro de un bloque de código no cuentan. Solo se lee; sin casillas no sale nada.
- **Etiquetas**: «Bug» y «bug» son la misma, también sin tildes; la ñ cuenta (`llano()` en `filtros.js` y en `marcas.js`, iguales). Al añadir una que ya existe se usa su forma más repetida. Cada una es un filtro más: `FIL['e:'+nombre]`.
- En la caja van en gris, porque los colores ya significan otra cosa, y las que no caben se cuentan con «+N». Nunca tapan el título, el aviso rojo ni a los avatares.
- **Ocultar en pausa** no toca las notas. Lo aparcado y las etiquetas en pausa dejan de verse, menos lo que pregunta algo. «N en pausa» lo dice siempre, también en un teléfono tumbado. Sin nada aparcado a la vista su zona desaparece y «Hecho» ocupa el ancho (`sinAparcado()`); entonces se aparca con «Zona» o soltando la caja en «Aparcar». Lo que vuelve recupera su hueco si sigue libre.
- Quien trabaja en una tarea que no se ve está en la poule, con la luz de su IA, y al señalarlo dice en cuál.
- **Fijadas** (`fijar.js`): ocupan los primeros huecos de su zona y prioridad, por orden de llegada, y en «Hecho» van antes que la última cerrada. Quien estaba ahí pasa al primer hueco libre; nadie más se mueve. Una fijada se queda fuera de «Archivar las cerradas», y una copia nace sin fijar. La chincheta toma su color de `pin`, en cada skin.
- **Marcas de la caja** (`caja-marcas.js`): fecha, «Por probar», «Espera», «Parada», «Reabierta» y «Firma» van en su fila, sobre los pasos y distintivos o, sin hueco, junto a ellos. Si no caben, quedan las de `prisa` más baja y «+N»; en la «Lista» salen todas menos «Parada», que va aparte. Lo nuevo que se pinte ahí pide sitio en `sitios()`, no una coordenada fija.
- **Días abierta** (`edad.js`): lo menos urgente de la caja. No cuenta en el «+N», no encoge el título ni mueve nada; con la caja llena no sale. Lo nuevo de la cara apunta su sitio en `ocupa` antes de `dibujaMarca()`.
- **Distintivos** (`distintivos.js`): lo que el dueño le pone a una tarea, en fila sobre la banda de la caja y en la tarjeta de la lista. El título, el «?» y la banda van antes: sin sitio, salen menos. El último es el clip, que no lo pone el dueño: hay algo en `adjuntos/` que no es una imagen. La estrella no cambia el orden; eso es la chincheta.
- **Proyectos**: uno por tarea, y solo un campo. El color sale del nombre (`colorProyecto()`), igual en todos los aparatos: ocho colores, lisos o a trozos, lejos de los de las IAs y los estados. Dos pueden coincidir, por eso el nombre se lee siempre en la tarjeta y en la tarea. La franja va dentro de la caja: el borde queda libre. No hay forma de ocultar un proyecto.
- **Recordar** (`recordar.js`): lo mira la página en cada lectura; el servidor no hace nada solo. Al llegar escribe una vez, con la hora vieja en `expect`: la segunda pestaña recibe un 409 y calla. Lo que ya se dijo por aviso está en `recordadas` (localStorage). En solo lectura se ve, pero no se escribe.
- **Nota privada** (`privada.js`, `nota-privada.js`): es del dueño, no la leas ni la uses. La pide un solo módulo, para la tarea abierta. No la juntes con `S`, con el estado, con un mensaje, con un ZIP ni con `tarea.js`, ni la guardes en el navegador. Renombrar el archivo fuera del tablero la deja con el nombre viejo, como las versiones.
- **Subtareas** (`subtareas.js`): son tareas normales, con su nota y su caja. El servidor dice de quién es cada una (`deMadre`) y no deja un segundo nivel. Nada pasa de una a otra: cerrar la madre no cierra las suyas, solo avisa (`cerrar.js`).
- **`S.tasks` son todas; `vistas`, las que están en el tablero** (`aparta()` en `index.html`, con `oculta()`). Las cajas, las cuentas y los filtros usan `vistas`. Una caja abierta, en la mano o con texto a medias no se va hasta que deja de estarlo.
- Cada ticket usa la plantilla de su propio tracker. Una PR de otro repositorio conserva su dirección. Una plantilla sin `https://` lo recibe; si aun así no es una dirección web, la ref sale sin enlace: nunca un `href` vacío, que abriría el propio tablero.
- El navegador solo deja abrir una pestaña por clic: «Abrir los N» abre la primera y ofrece las demás una a una.
- El panel no se repinta con el ratón pulsado: se perdería el clic en un enlace.
- Sin `trackers` ni `prs` en la config, `refs.js` no detecta nada y la franja solo lleva archivos.

## Archivos y visor
- La franja sale de lo que cita la nota (título, siguiente paso y texto): rutas sueltas, entre comillas de código, enlaces de Markdown y `[[enlaces]]`. Una ruta relativa se busca primero en la carpeta de tareas y luego en las de los chats de Claude de la tarea (`carpetas()` en `server.js`). Grok y Cursor no dicen en qué carpeta trabajan.
- Un archivo citado que no existe sale como «no está». Solo se callan los dudosos: un nombre suelto acabado en `.js` («Node.js») y un `[[enlace]]` sin extensión.
- «+142 / -18» en un PR sale solo si lo dice la nota, detrás del número, o `prs.json` (`additions`, `deletions`).
- **La página de un PR o un ticket no se enseña**: esos sitios no se dejan ver dentro de otra página y el tablero no los consulta. Su pestaña dice lo que se sabe aquí. No pongas datos que no se conozcan.
- Las pestañas son de cada tarea y viven en memoria: minimizar, Escape o cambiar de tarea las guardan; cerrar o recargar las olvidan.
- El visor está fuera de `#panel`, así que repintar la columna no lo toca. Si el archivo cambia en el disco, su hoja se rehace sin mover la lectura.
- Con el visor abierto, el tablero no anima: un fotograma por cambio (`visor.tapa`). A 860 px o menos ocupa la pantalla, y «Volver a la tarea y responder» lo minimiza.

## Fotos
- Pegadas en el editor van donde está el cursor; en cualquier otro sitio de la tarea, al final de la nota (`cola` en `/api/text`), en una sola escritura aunque sean varias. Con texto y dibujo a la vez en el portapapeles (una celda copiada), dentro de un campo vale el texto.
- El navegador las achica a 2200 px y las vuelve a dibujar, y así pierden el sitio donde se hicieron. Una captura PNG que cabe y un GIF van tal cual.
- Una que no sube se queda en memoria con «Reintentar», y se dice por qué. Si el editor se cierra mientras sube, va al final de la nota.
- «Deshacer» quita el enlace, no la foto. Eliminar una tarea tampoco la borra: otra puede citarla.
- «Descargar todas las notas» las lleva en `adjuntos/`, y los enlaces siguen valiendo al abrir el ZIP. Las copias de cada hora llevan las notas aparte pero no las fotos: hasta 38 copias con todas llenarían el disco.
- No cuentan en el tope de 24 archivos por tarea; tienen el suyo (`MAX_ADJUNTOS`).

## Notas de voz
- `[Nota de voz 0:12](adjuntos/2026-….m4a)`: un enlace al final de la nota, como una foto. «Deshacer» quita el enlace, no la grabación. Va en «Descargar todas las notas» y no en las copias de cada hora.
- **Una IA no puede oírla** y nada la transcribe. Si lees una en una nota, pide al dueño que lo escriba.
- El micrófono se abre solo con el toque y se suelta al parar, al cerrar y al salir de la página. Si la página se esconde, la grabación para ahí y se queda para guardarla.
- El iPhone graba MP4 y Android MP4 o WebM. Se oye desde memoria (`crudo()`): Safari pide trozos y el servidor no los da.
- Los 2 minutos los cuenta la página; el servidor mira el tipo y los 5 MB.

## Escribir en una tarea
- «Escribir», «Nota nueva» y «Foto» están arriba (`#pmano`) y los dos últimos también junto a `#pref`: son las mismas funciones. «Escribir» abre el editor con el cursor al final.
- Una nota aparte no es una tarea. Se crea al guardar, no al pulsar «Nota nueva», y su enlace va al final de la nota. Si el enlace no se puede poner, el archivo no se queda. «Deshacer» quita el enlace, no la nota.
- Si cambió fuera mientras se escribe, se pregunta, como en la nota de la tarea (`medio.js`).
- Sus fotos están a su lado, así que las enlaza por su nombre: `![Foto](2026-….jpg)`. `archivos.js` las suma a los archivos de la tarea; a un nivel, sin seguir más enlaces.
- `#padd` se guarda con Intro o «Guardar», y `#pref` con Intro o «Añadir». Cerrar el teclado no guarda: el texto se queda en `drafts`. Esos botones no quitan el foco al campo (`onmousedown`): si el teclado se cerrara, el botón se movería bajo el dedo.

## Preguntas e invocar
- **Nunca se inventa una respuesta ni una recomendación.** Salen de `tarea.js preguntar` o de una ventana de opciones (`AskUserQuestion`) abierta en un chat de Claude. La pregunta suelta del último resumen (`asks`) no trae opciones: solo la caja.
- La ventana de opciones solo se contesta en su chat: su resultado lo escribe ese chat, y un mensaje no la cierra. Por eso el botón dice «Abrir su chat».
- **Una pastilla envía con un clic**, y solo su texto: lo que haya a medias en la caja sigue ahí sin enviarse. Hace lo mismo que el botón para ese destino (`envia(op)`). Un doble clic cuenta como uno (`listo`). Lo escrito a mano sale con Intro o el botón. Con texto a medias, la pregunta y el destino quedan fijos (`fijo`) aunque llegue otra más nueva.
- **Qué está abierto lo dice solo `preguntas.js`**: la columna, «te preguntan», la bandeja y su número salen de ahí. La misma pregunta en la nota y en su chat cuenta una vez. No mires `duda` ni `asks` por tu cuenta.
- «N por responder» cuenta preguntas; «te preguntan», tareas a la vista. La bandeja lleva también las ocultas y los chats sin tarea que preguntaron hace menos de una semana.
- El título de la pestaña lleva ese mismo número, también con filtros o tareas ocultas. Nada más escribe en `document.title`.
- **Un aviso sale solo por una pregunta que no estaba y con la página oculta** (`avisos.js`), sin sonido: ni al cargar ni otra vez por la misma. Varias a la vez van en uno, y con dos pestañas avisa una. El permiso se pide solo desde un clic («Ajustes» o la bandeja). El service worker guarda el casco de la página; la copia de las tareas vive en el aparato, sin rutas. No hay avisos con el tablero cerrado.
- Sin permiso, en un móvil o si el navegador no deja, queda la marca en el icono de la pestaña y, al volver, una línea con lo que ha llegado.
- **La bandeja no tiene un envío propio**: cada ficha es una vista de `pregunta.js` (`ficha()`) y sale por `envia()`. Las fichas no cambian de orden mientras está abierta: las nuevas van al final y las contestadas se pliegan en su sitio.
- El texto a medias es de su pregunta y lo comparten columna y bandeja: el último, en `drafts['r:'+archivo]`; los demás de esa tarea, en `drafts[archivo+'|'+clave]`.
- El botón dice lo que va a pasar (`rotulo`, `aviso`). Si cambias `deliver()`, cámbialos también.
- Contestar una pregunta de la nota la quita y deja una línea con fecha (`/api/contestada`). Si el envío falla, no pasa ninguna de las dos cosas. Con Grok, Cursor y chats nuevos «enviado» es que se abrió el enlace: el tablero no sabe si se pulsó Intro. «Deshacer» devuelve la pregunta.
- **Lo que se contesta en el móvil a quien allí no se puede escribir** (Cursor, Grok y un Claude sin chat o con el suyo parado) espera en `entregas`, en su nota, y por eso la sigue si se renombra o va a la papelera. Guardarla cierra la pregunta en la misma escritura. Se entrega una vez: la recoge la IA (`tarea.js respuestas`) o el dueño la abre en el PC, que sale por `deliver()`. En los dos casos se apunta antes de entregarla, y si no salió vuelve a esperar. Si no se sabe si llegó, se dice y no se repite sola. No despierta a ninguna IA ni abre nada en el PC desde el móvil.
- **Asignar no despierta a nadie**: `addMate`, `linkChat`, `makeMain`, arrastrar, cambiar de zona y «Nueva tarea» solo escriben en la nota. Envían o abren algo «+ Invocar IA» y los botones que lo dicen.
- «+ Invocar IA» mete a la IA en la tarea si no estaba. Si tiene chat, va a ese; si ya trabaja, solo lo abre; si no tiene, abre uno nuevo. Grok es siempre el coordinador.
- **Varias a la vez** («Varias…»): entran todas en la nota con una escritura y se las llama por el mismo camino, `una()`. Al Claude que tiene chat le llega ya; las demás salen de una en una con «Siguiente», porque el navegador abre una sola app por clic y el portapapeles guarda un solo texto. La que ya trabaja no recibe nada. Si una falla, las otras siguen; si no se sabe si llegó, no se ofrece repetir.
- «Invocado» sale de `invocadas`, en este navegador; «Bot», de la firma `ia_bot`.
- El verde de la recomendada (`--si`) y el ámbar del marco (`--duda`) no son colores de estado.

## Skins
- Hay cinco: `pradera`, la de fábrica (la pone el guion del principio de `index.html`), `synthwave`, `mazmorra`, `cyberpunk` y `playa`. `ponSkin(id)` cambia `SKIN` y `viste()` (`index.html`) rehace la escena sin recargar. Quien dibuja algo del tablero pregunta a `SKIN` en ese momento: no copies un color suyo a una constante.
- **Una skin nueva**: su entrada en `SKINS` con los mismos campos que las otras, su bloque `[data-skin=…]` en `skins.css` con las mismas variables, y su cuadro en `skins.webp`.
- En la página, los colores salen de variables CSS. Un guion al principio de `index.html` pone `data-skin` antes de pintar, para que no se vea la otra al abrir. Los de estado (bien, ámbar, rojo) cambian de tono, nunca de significado; los de cada IA no cambian.
- El paisaje, la piedra y las zonas se guardan por skin y reparto, y solo se rehacen si cambian. Los rótulos van aparte, porque llevan la cuenta.
- El brillo de quien trabaja se suma a la luz en Synthwave; sobre la hierba clara eso no se ve, y Pradera lo mezcla normal (`halo`).
- `camino` es la altura del suelo por donde se anda: en Pradera va más alto, encima del césped.
- **La hierba** es una sola malla repetida, con las matas del borde primero. `aligera()` mide una vez por skin lo que tarda un fotograma y quita matas del campo si no cabe en 28 ms; las del borde se quedan siempre.
- **La Mazmorra** no usa luces de verdad: `alumbra()` (`forja.js`) suma en cada material hasta 14 focos, que pone `enciende()`. Un material sin `alumbra()` no ve las antorchas. Llamas y Mimic van con `late()`: avanzan solo con los fotogramas que el tablero ya dibuja, no piden ninguno y se paran sin animaciones.
- Sus cajas sobresalen más, por el marco de piedra: `pulsa()` estira el filo de luz para que lo rodee. La fragua nunca se apaga del todo (`lava.rescoldo`); arde de verdad solo si una IA no conecta. Los colores de la fosa y del minimapa son `lava` y `charcos`, y la skin que no los traiga usa los de siempre.
- **El Mimic** (`mimic.js`) es un cofre propio, no el de ningún juego. Va bajo la poule; en un teléfono, o si la poule es muy larga, más pequeño en el pasillo de la derecha. No es un avatar ni un sitio donde soltar: un clic lo hace morder (`muerde()`) y nada más. Su oro no lleva gemas de color, porque verde, ámbar y rojo ya significan algo.
- **La Cyberpunk** tampoco usa luces de verdad: `moja()` (`ciber.js`) suma en cada material los focos de `enciende()`. Lo que cambie el sombreador va en su `customProgramCacheKey`, o dos materiales comparten el primero. Con `abismo`, el suelo de base se apaga, porque taparía la ciudad de abajo.
- Lo que cambia de forma en ella lo pide el campo de la skin: `tanque` y `matAgua` (poule), `reactor` y `nucleo` (fosa), `atras` (cuánto se aparta su título). Una skin sin ellos se queda con la piedra de siempre.
- **Los charcos** los da `charco()` en la gráfica y `charcoEn()` aquí, con el mismo ruido, para que el pico salpique donde se ve agua. Si tocas uno, toca el otro.
- **Brillar es «trabajando ahora»**: por eso el filo de abajo de las cajas es un hilo frío y el neón de «Hecho» y «Aparcado» va más bajo. No le subas la luz a nada que parezca una IA en marcha.
- **El koi** (`koi.js`) nada con `late()`. Va bajo la poule y encoge si no cabe; en una columna va pequeño en el pasillo de la derecha. Un clic lo hace colear con un fallo del holograma (`colea()`) y nada más. Lo que lleve se cuelga directo de `g`: `vacia()` solo libera a los hijos directos.
- **La Playa** es la única clara con `claro`: el brillo de una IA oscurece la arena a su alrededor, porque sumar luz ahí no se ve. El coral, el azul y el amarillo de las toallas van lavados a propósito: no subas su color, que pasarían por chat lleno, Cursor y Claude.
- Su suelo es un solo plano: `playa()` (`orilla.js`) dibuja arena, orilla, olas y foso, y `terreno()` dice aquí lo mismo, con el mismo ruido (`nc`), para que el pico salpique donde se ve agua. Si tocas uno, toca el otro.
- **El castillo** (`castillo.js`) va bajo la poule y encoge si no cabe; en una columna va pequeño a la derecha, con la orilla apartada. Un clic suelta un hilo de arena por la torre más cercana y agita la banderita (`desgrana()`), y nada más: nunca se rompe. Olas, palmas y chorro van con `late()`.

## Picar el suelo
- Un clic o un toque donde no hay caja, avatar ni fosa (con el dedo, tampoco cerca de una tarea) da un golpe de pico (`picar.js`). Mover, girar, pellizcar o arrastrar no pica. Es solo un juego: no guarda nada y no toca ninguna tarea.
- `sitio()` dice qué hay debajo, y salta eso: hierba y tierra del campo, la tierra de esa zona, tiza de un rótulo, ceniza junto a la fosa, piedra o agua; en Synthwave, píxeles del color de la zona; en la Mazmorra, lo de cada suelo (`LOSA`): esquirlas, hilos de alfombra, pizarra y tiza, astillas o musgo; en la Cyberpunk (`PLACA`), asfalto, virutas, chispas, óxido o baldosa, y en los charcos salpica sin abrir hoyo; en la Playa (`ARENA`), arena seca, mojada o quemada, que resbala de vuelta al hoyo (`vuelve`), hilos de toalla y astillas, y en el mar y el foso salpica. Un color que ya significa algo no sale donde no toca.
- El hoyo no pasa de una zona a otra (`borde()`). Otro golpe en el mismo sitio lo ahonda, hasta tres. Caben ocho; el noveno cierra el más viejo.
- El suelo de cada skin lee los golpes en `golpes` (`forja.js`): en Pradera la hierba se aparta, falta en el hoyo y vuelve a crecer; en Synthwave la onda enciende los cables del valle; en la Cyberpunk la onda corre por el agua; en la Playa deja un aro de espuma en el mar. Una skin nueva necesita su entrada en `EQUIPO` y su `camino`.
- Coste: las piezas son montones con tope, así que muchos clics seguidos no se acumulan. Mientras algo se mueve va a fotogramas completos; con el hoyo quieto no pide ninguno, y un reloj lo despierta para cerrarlo. `calienta()` dibuja cada pieza una vez sin tamaño, para que el primer golpe no dé un tirón.
- Sin animaciones queda solo la marca del hoyo, quieta, y se va sola.

## Día y noche
- `LUCES[skin]` (`hora.js`) da la luz de cada momento y `DIA` dice a qué hora está cada uno. Una skin que no esté ahí se queda con su `hemi` y su `sol`, siempre igual: así van la Mazmorra y la Cyberpunk, y «Ajustes» lo dice.
- Solo cambian luces y tintes, así que el paisaje no se rehace. Mira la hora cada minuto y pide un fotograma solo si la luz ha cambiado: de día y de noche, ninguno.
- Lo que no recibe luz (títulos, rótulos, la cal) se tiñe con `papel`, y `piso` hace que verde, ámbar y rojo se distingan de noche. Si añades algo así, tíñelo también, o de noche parecerá encendido. Una skin con agua o chispas sin luz da su `tinte`, y la hora lo cambia (Playa).
- El brillo de una IA que trabaja no se atenúa nunca.

## Sonido
- Suena lo que hace el dueño, bajito, y una pregunta nueva con el tablero a la vista (`avisos.js`): una vez por tanda, y nunca al cargar, al volver a la página o si ya la dijo un aviso del sistema, que sale sin sonido. Nada más de lo que hace una IA suena.
- Nada suena antes del primer clic, con la página detrás o con el sonido quitado. No depende de «Animaciones». Se guarda por navegador: `sonido` es si suena y `sonido-perfil`, el último perfil que sonaba (`suave` o `arcade`), al que vuelven el altavoz y la tecla M. El perfil solo cambia los sonidos cortos; picar y «Hecho» son de la skin.
- Un sonido corta al anterior, así que muchos golpes seguidos no se suman. Los cortos (`breve()`) van aparte: se cortan entre ellos, pero no cortan ni el golpe ni la melodía de «Hecho». Cuando no suena nada, el audio se apaga solo a los 2,5 s.
- Sin archivos de audio: cada sonido es una función en `SONIDOS[skin]`, con `tono` y `ruido`. Una skin nueva pone ahí los suyos; los que no traiga son los de Pradera. Los cortos son iguales en todas: están en `PALETA`, acaban antes de 150 ms y su pico queda por debajo del de picar. `pico` recibe lo que dice `sitio()`: `de`, `n` (la columna, si es una zona) y `cal` si da en un rótulo.
- Los cortos se piden con `sonido.da()`, que pasa por `crearCriba()`: una acción, un sonido.
- `abrir` suena en `abreTarea()`, que es por donde el dueño abre una tarea. `select()` a secas no suena: también lo llama el tablero.
- `soltar` suena en `moveTo()` cuando la caja cambia de sitio y se ha guardado; en «Hecho», nunca. Se le pasa a `write()` y suena en `post()`, al contestar el servidor.
- Lo que se guarda suena en `post()`, por donde pasan todos los envíos: `delEnvio()` dice qué suena con cada dirección. Quien haga dos envíos en una acción calla uno con `son=''` (guardar el paso y mandarlo suena solo al salir).
- `invocar` suena cuando el encargo sale: al contestar `/api/enviar`, que puede tardar, o al abrir el enlace que lo lleva (`go(u,1)`). Abrir un chat sin mandarle nada no suena.
- `deshacer`: `doUndo()` corre dentro de `sonido.deshaciendo()`, y lo que se guarde ahí suena a deshacer y no a guardar.
- `no` suena en `post()` si el servidor no contesta o dice que no, y a mano donde se para antes de enviar: un cambio hecho fuera, Esc con una caja en la mano, cancelar el paso a «Hecho». Soltar fuera de una zona no suena.
- `hecho` suena en `moveTo()`, cuando el dueño pasa una tarea a «Hecho» y se ha guardado. No suena si la cierra una IA, al cargar ni al deshacer.
- Para medir uno sin altavoces: `mesa()` con un `OfflineAudioContext`.

## Avatares
- **Todo el que trabaja tiene figura.** Un bot de Grok cuyo nombre está en `bots` de alguna piel de `PIELES` usa la suya; los demás, la de su IA (pieles `Claude`, `Cursor` y `Grok`: naranja, azul o morado) con uno de los treinta cuerpos del elenco.
- Identidad: `quien(c)` da `{id, piel, ia, nombre}`, y cada avatar la lleva en `av.bot`. El `id` es la piel si es propia y, si no, el del chat; una firma sin chat es `IA@nota` y solo existe mientras dura.
- **El elenco.** El cuerpo no es parte de la identidad: lo da `elenco.cuerpo(id, puestos)` cuando el avatar se viste (`viste()`). Cada chat conserva el suyo; el primero sale al azar entre los que menos se ven. Un bot con piel propia empieza con el duende de su piel y solo cambia a mano o con Shuffle; con otro cuerpo va del color de su IA.
- **Elegir y Shuffle** (`vestidor.js`). Lo elegido a mano vale aunque el avatar esté desmarcado en «Ajustes». Shuffle (`elenco.baraja`) reparte solo los marcados entre todos los que están en el tablero: con las menos repeticiones y sin que nadie se quede el suyo si hay otro. Los dos pasan por `elenco.pone()`, que devuelve lo que había para «Deshacer».
- **El cambio se ve** (`hechizo`, en `muda()`): la luz sube por el cuerpo, gira hasta que llega el nuevo y se va. Con Shuffle va en ola. Sin animaciones, cambia sin más.
- **El puente** (`puente.js`): un Grok que dirige a Claude (`dirige()`) lleva naranja a un lado y morado al otro. Es de la IA, no del cuerpo: `tiende()` lo pone en el avatar, así que sigue ahí con otro cuerpo, andando o al cambiar de skin. Los dos colores no se mezclan nunca, porque darían rosa; por eso los separa un hilo claro. Se pinta normal, sin sumar luz, para que se vea sobre la hierba. Sin animaciones, igual pero quieto. El brillo de la caja no cambia: dice quién trabaja en ella, y un equipo con Claude no es un puente.
- En «Ajustes» se marcan los que pueden salir. `cambia(c, si)` guarda la elección y viste de otro a quien llevaba uno desmarcado, esté donde esté. Siempre queda uno. Se guardan los desmarcados: un cuerpo nuevo sale sin tocar nada.
- **Los cuerpos se hacen en hilos aparte** (`taller.js`, hasta cuatro, que se cierran al quedarse sin trabajo) y solo los que hacen falta: `pide()` guarda cada `cuerpo-IA`, y el mismo cuerpo en otro color solo se repinta. Hasta que llega, el avatar no se ve o sigue con el que tenía; `alLlegar()` despierta el bucle. Un hilo no entiende el mapa de imports: `traeFuentes()` baja los módulos y les cambia las rutas, así que cada `import` va en una sola línea. Un módulo nuevo se añade a esa lista detrás de los que importa.
- **Un cuerpo nuevo**: una función en `cuerpos2.js` que devuelve `{ t, objeto }` sobre el mismo esqueleto (`HUESOS`), y su entrada en `ELENCO` con el mismo nombre. Lo único obligatorio es `nombre`, `que`, `mano` y `pose`; `trabaja` es su gesto y `adapta()` le presta los demás del duende. Rehaz `elenco.webp` si añades o cambias uno, con sus cuatro filas; cuántas columnas tiene va en el CSS de `vestidor.js` y el color de su cuadro en `FILAS` (`ajustes.js`). Si empieza un grupo del selector, va en `GRUPOS` (`vestidor.js`). Construye cada `curva()` fuera de la función del campo: dentro se rehace en cada punto y tarda segundos.
- **Los de neón** llevan solo luces del color de su IA: nada de otro tono, que se leería como otra IA. Usan campos que los demás no: `ancla` (lo que llevan flota ante el pecho), `solo` (se ve solo mientras trabaja), `camina` (patina o se desliza), `veces` (copias de cada pieza) y `mueve()` (las piezas sueltas, después de la pose). `late(canal, nivel)`, en `neon.js`, da a un trozo del cuerpo una luz con ritmo: la mueve `ritmo` en el material, sin más llamadas de dibujo, y se apaga al dormir.
- **Los clásicos** son los dibujos 2D de antes: Kosmo, Glup, Bravo y Rombo llevan nombre y diseño propios, y no deben volver a parecerse a personajes de estudio. Usan los mismos campos que los de neón. El pelo, las telas, las colas y las llamas van con `barra()`, `tela()` y `llama()`, no con `capa()`: esculpirlos tardaba diez veces más. Las túnicas cuelgan de los muslos (`caida`) y así andan y se sientan. Con dos o tres en una caja el título queda bajo: ni el salto ni el objeto pueden subir mucho.
- **Trabaja o pregunta = en su caja; si no, en la poule.** `enCaja()` pone uno por cada IA que brilla, en el orden del brillo (cada uno con su gesto de trabajo), y detrás los chats que preguntan (brazo en alto y «?»). Caben tres. Si trabajan varios de la misma IA sale uno, antes el que tiene piel propia; los otros no están en la poule, porque no están libres.
- Con dos o tres, van más pequeños entre el título (dos líneas) y la franja del equipo. Los sitios están en `LUGAR`.
- Al pasar la tarea a `done` lo celebran en la caja y luego se van (`adios`). Entre caja y poule van a pie.
- **En la poule esperan** los bots con piel propia, siempre (`S.bots` y `vistos`), y los chats sin archivar de tareas en `active` o `waiting` con actividad en 7 días, o en `done` con actividad en 1 día. Lo decide `reparte()`. Cada uno está una sola vez y nunca a la vez que en una caja. El orquestador de Grok no sale. Sin nadie que esperar no hay poule.
- Un chat que trabaja y está en dos tareas sale en las dos cajas, porque las dos brillan.
- **El paseo.** `fuera()` deja en `idos` el sitio de quien se va; el siguiente avatar con ese `id` (o `alias`) sale de ahí y anda por los pasillos hasta el suyo. El avatar ya pertenece a su destino mientras camina: por eso no se pierde ni se dobla si lo llaman a mitad, y si el tablero cambia recalcula desde donde está. Los pasillos se trazan en `pasillos()` (`index.html`), y prefieren el borde del tablero.
- Quien empieza en una caja sin venir de ningún sitio sale del agua de la poule; quien acaba y no se queda va hasta ella y se hunde (`despide()`). Al abrir la página nadie camina.
- **Una firma sin chat** la hace un libre cualquiera de esa IA (`prestados`), que mientras tanto falta de la poule. En la caja se llama como la IA: el tablero no sabe qué chat es, y no debe decirlo.
- **Quien trabaja sin que ninguna tarea abierta lo nombre** está en la poule de pie en el borde, trabajando y con la luz de su IA; no cuenta como libre. Al señalarlo dice cómo sumarlo a su tarea. No adivines cuál es.
- La poule va a la derecha, a la altura de «Alta»; con una sola columna por zona, encima del tablero. Crece con los conocidos (probada con 58) y «Centrar» la encuadra. Un clic en un bot libre dice su nombre y no abre ninguna tarea.
- **La fosa de lava** (`lava.js`), a la derecha de la poule: los de una IA con `conectada: false` en `S.conexiones`. En calma no es caída. Con `sin-app` solo cuenta si alguna vez se la vio aquí. Quien está en la fosa no está en la poule ni en una caja. Van tres por IA (dos si caen las tres); los demás se hunden allí y se cuentan al señalar. Sin nadie recordado va uno con el nombre de la IA.
- Cuando los chats de una IA desaparecen de golpe, los suyos esperan en la poule hasta 14 s, porque `conexiones.js` tarda 8 s en dar un fallo por bueno.
- Con todo conectado la fosa está fría, con la clavija puesta, y no pide fotogramas; encendida va a ~12 fps. Su color es frambuesa: naranja, ámbar y rojo ya significan otra cosa. Un clic lleva a la fila de esa IA en «Ajustes» (`ajustes.abrir(ia)`).
- Otra piel es otra entrada en `PIELES`: `bots`, `cuerpo`, `accesorio`, `gafas`, `pelo` y colores. Otro goblin va en `CUERPOS`; un accesorio suyo, en `ACC`. No uses turquesa, ámbar ni rojo como color dominante, porque ya significan algo en el tablero. Naranja, azul y morado son solo para los ayudantes: dicen qué IA es.
- Coste: `tick()` dice en cuántos ms quiere el próximo fotograma. Trabajando va a ~15 fps; preguntando saluda ~3 s de cada 7; en la poule siempre se mueven uno o dos por turnos de 3 s, a ~15 fps, y los demás duermen. Quien camina va a fotogramas completos mientras dura.
- **Tres niveles** (`movimiento.js`): «completas», «suaves» y «quietas». Sigue al sistema en vivo hasta que se elige en «Ajustes»; entonces manda lo elegido. Antes era un interruptor: `true` guardado es «completas» y `false`, «quietas».
- «Quietas» (`calm`, `mov.quieto`, `html.quieto`): solo cambian de pose, de golpe, y nadie camina. «Suaves» (`mov.suave`, `html.suave`): nada anda, salta, viaja ni suelta trozos; quien cambia de sitio se funde en uno y aparece en el otro. Quedan el brillo, el color, los fundidos y los gestos sin despegar los pies. Todo movimiento nuevo tiene que decir qué hace en los tres.
- **Al abrir y al volver no hay función**: `load()` pasa por `lee()`, que pone `mov.seco` si la página estaba detrás o llevaba 15 s sin leer. Con él, todo se coloca sin más. `mov.notas` dice que el cambio viene de las notas y no de la mano del dueño.
- La carta deja sitio a los avatares para que se lea el título (`hueco` en `face`).

## Novedades
- **Todo cambio visible lleva su entrada** en `NOVEDADES` (`novedades.js`), al principio de la lista: `id` nuevo, `fecha`, `titulo` y `pasos`. Cada paso es `{en, t}`: qué señala y una frase de 180 caracteres como mucho.
- `en` es un selector de la página, también de dentro de «Ajustes» (abre la ventana), o un nombre de `SITIOS` en `index.html` para el suelo 3D: una función que devuelve puntos en el espacio. **Lo que no se puede enseñar no sale**: `hay(en)` lo mira, y una entrada con algún paso así sigue nueva hasta que se pueda (sin tareas, las de la columna y el visor). «Novedades · N» cuenta solo las que saldrían. Uno que empieza por `#v` está en el visor, y abre antes un archivo. Un `en` que empieza por `#p` está en la columna de una tarea, y abre antes una con archivos o refs. Las dos las elige `tareaPara(en)`.
- Sale sola una vez por entrada, nunca encima de otra ventana, un arrastre o un texto a medias. Si no pudo salir o se recarga a mitad, queda el aviso «Novedades · N». Quita las entradas viejas cuando la lista moleste.

## Conexión con cada IA
- `/api/state` trae `conexiones: {Claude, Grok, Cursor}`, cada una con `estado`, `conectada`, `linea` (la frase de «Ajustes»), `ultima` (ms, 0 si no se sabe) y, según el caso, `prompt` y `nota`. Usa `conectada` para decidir si algo está roto; una IA en calma no lo está.

| `estado` | `conectada` | Cuándo |
|---|---|---|
| `bien` | sí | Se leen sus chats y hubo actividad en 24 h |
| `quieta` | sí | Se lee su carpeta, sin actividad reciente o sin chats todavía |
| `firma` | sí | No se leen sus chats, pero firmó una tarea con `tarea.js` en las últimas 24 h |
| `sin-app` | no | No existe la carpeta de la app |
| `sin-sesion` | no | Está la app, pero no ha guardado chats, bots o proyectos |
| `ilegible` | no | La carpeta o el archivo da error al leerse |
| `formato` | no | Hay archivos y ninguno se entiende |
| `sin-historial` | no | Claude: hay chats, pero no `~/.claude/projects` |
| `solo-terminal` | no | Claude: hay CLI o historial, pero no chats de la app de escritorio |

- `prompt` solo va en los cuatro últimos: si falta la app o la sesión, un texto no lo arregla.
- Un fallo nuevo no cuenta hasta que dura 8 s: la app puede estar escribiendo su archivo. Es por IA; por bot solo se sabe la última actividad de los de Grok (`bots`).

## Actualizar
- Está en «Ajustes». «Buscar actualizaciones» hace `fetch` y cuenta, sin aplicar nada. «Actualizar» está gris hasta que la búsqueda encuentra algo, o ve que el servidor sigue con un código anterior al del disco. Nada busca solo.
- «Actualizar» trae lo último de la rama en la que está la copia, desde su propio upstream: `fetch` y avance rápido. Nunca cambia de rama ni hace `reset`, `stash` o una fusión. Si algo choca o la rama ha divergido, no toca nada y lo dice.
- Git solo corre al pulsar, con argumentos fijos y sin shell; nada del navegador llega al comando. Nunca pide contraseña: sin sesión, falla y avisa.
- Si cambió algún `.js` que el servidor tiene cargado, se reinicia: el primer proceso se queda en su consola y lanza al nuevo con los mismos flags. Cerrar la consola cierra los dos.
- No recarga la página con un arrastre, un envío o un texto a medias: `aMedias()` en `index.html`. Un campo de texto nuevo debe contar ahí.
- Pruébalo con un repositorio desechable (`git init --bare` y un clon), nunca con el real.

## Mensajes
- Claude en marcha: `mensajes.js` lanza un ayudante Haiku con la única herramienta `SendMessage`. Tarda 10-30 s y tiene un coste pequeño por envío. Un chat parado no lo recibe. Si falla, el aviso lleva lo que respondió `SendMessage`, y la consola del servidor, la respuesta completa con la versión de Claude Code.
- Llega como mensaje de otra sesión, no del dueño: no sirve para aprobar permisos. No lo disfraces.
- Grok (hasta 1000 caracteres), Cursor y chats nuevos: el enlace solo deja el texto escrito; hay que pulsar Intro en esa app. El texto se copia siempre antes de abrirlo, porque en Windows el de Grok puede dejar el chat vacío.
- El binario de Claude se resuelve con `CLAUDE_BIN`, luego `claudeBin` de la config, luego `claude` en el `PATH`, y en Windows el fallback global de npm si existe.

## Desde el móvil
- El dueño lo enciende en su PC con `tailscale serve --bg 8770` y pone en `origin` la dirección que le da. Los pasos están en el README. No lo enciendas por tu cuenta: quien entra en su tailnet puede leer las notas y escribir a las IAs.
- **Nunca `tailscale funnel`** ni escuchar en otra dirección que 127.0.0.1. Lo que llega por Funnel trae su propia cabecera y recibe 403.
- `origin` es una sola dirección, exacta: con `http`, comodines o ruta, el servidor no arranca y dice por qué. Con ese Host solo vale ese Origin. No escribas la de nadie en el repositorio.
- **La lista** (`html.lista`, antes de pintar) no tiene reglas propias: qué se ve sale de `vistas` y `filtros`, el orden de `slots`, las preguntas de `preguntas.js` y el envío de `pregunta.js`. Con ella `wake()` repinta tarjetas en vez de pedir un fotograma, y no se hacen cajas. Con la barra de abajo (`conBarra()`) se ve solo la columna de `pestana`, con sus permanentes delante; en una pantalla ancha, todas. `lista.ve()` cambia de pestaña si la tarea está en otra. Lo que busque una caja (`boxes`) tiene que mirar antes `lista.si`. three.js se carga igual.
- **Deslizar una tarjeta** (`gestos.js`): a la izquierda, `parked`; a la derecha, `mine`; donde ya está así no se mueve, y una hecha no se aparca. Se cumple desde un tercio de su ancho. Gana el desplazamiento vertical, y lo que empieza a menos de `ORILLA` del borde es del «atrás» del teléfono. No va en las cajas 3D, donde un dedo mueve la cámara. Lo guarda `pasaA()`, sin preguntar nada.
- **A pantalla completa** (`html.plena`, `plena.js`): es la misma lista con `lista.pon(true)`, sin guardar `lista`, así que `lista.si` vale y el 3D duerme debajo. Al cerrar vuelve a lo de antes. Añade una entrada al historial para que «atrás» la cierre; con una tarea o el visor encima, «atrás» cierra antes eso.
- **Móvil es el aparato, no el ancho**: lo dice la clase `movil` de `html`, puesta antes de pintar (`MOVIL` en `movil.js`). Una ventana estrecha en el PC sigue abriendo Cursor y Obsidian. Lo de pantalla estrecha va en las medidas de cada archivo; lo de dedos, bajo `.movil`.
- **Instalado** (`APP` en `movil.js`) no hay barra del navegador: ni atrás ni recargar. No abras ahí una página del propio tablero, que no tendría salida (por eso el visor no ofrece «Texto tal cual»), y deja «Recargar el tablero» en «Ajustes». Los enlaces de fuera se abren en el navegador.
- **Copia en el aparato** (`fuera.js`, `sw.js`): con el PC apagado o un 502 del proxy, el teléfono enseña la última copia de las tareas, marcada con su edad. No guarda notas privadas, tokens ni rutas. Los cambios se encolan en orden y se envían al volver; un 409 no pisa la nota. «Ajustes» borra la copia y la cola. Hace falta haber abierto antes la dirección https.
- El color de la barra del sistema es `barra`, en cada skin. `index.html` repite los cinco antes de pintar.
- **Dedos**: un toque abre; uno desliza el tablero, que sigue un poco al soltarlo; dos lo acercan; una caja o un chat se levantan si se mantienen pulsados (`PULSAR`). Lo que se lleva va 44 px por encima del dedo, y el borde de la pantalla mueve el tablero.
- **Un toque abre siempre su tarea** (`crearPunteria`): vale la caja, su avatar, su «?» o hasta `CERCA` píxeles fuera. También si es lento (levantarla y soltarla sin moverla la abre) o si el dedo rueda menos de 20 px. Solo se pica el suelo si no hay ninguna tarea cerca. La columna se abre desde arriba, con la pregunta a la vista. El toque no debe llegar a la columna que abre: por eso `touchend` se cancela en el suelo 3D.
- Al pellizcar, la cámara va pegada a los dedos, sin el retraso del ratón (`pellizca()`), y alejar no devuelve al centro.
- **Ningún botón muerto**: lo que abre una aplicación del PC va dentro de `enPC()` y en el móvil no sale. `go()` es la última red. Si a una IA no se le puede hacer llegar el texto (`llega()`: solo a un chat de Claude), la respuesta espera en la tarea y se dice dónde está (`entregas.js`). Solo una ventana de opciones se apunta en la nota y sigue abierta: se contesta en su chat.
- Si la conexión se corta a mitad de un envío no se sabe si llegó: se dice así, y no se repite solo.
- **En un teléfono el tablero abre en una columna**, la de `pestana`, desde arriba y con las letras del título a 12 px o más (`aColumna()`). No repone `vista`. Cada columna mide lo suyo y no tiene filas al lado de las de otra (`enTiras()`); lo aparcado y lo hecho van bajo la más corta y no cambian de sitio hasta recargar. Hasta cuatro filas va a una caja de ancho; más larga, a las que quepan leyéndose (`anchas()`). Con un dedo, lo que empieza en vertical se queda en vertical. Una pantalla ancha no usa nada de esto.
- **Nada flota sobre las cajas**: `lay.top` y `lay.bot` salen de lo que miden de verdad `#ias` y `#ir`, con la muesca. Un mando nuevo en el teléfono va en la franja de arriba o en «Vista», no encima del suelo. El recuento de arriba se acorta por pasos hasta caber (`ajusta()` en `presencia.js`).
- La barra `#ir` (abajo; tumbado, a la derecha) sale donde diga `conBarra()`: una pestaña por columna, con las que pasan los filtros, y «+», que es el mismo `#new` de la cabecera. Una pestaña lleva a su columna (`vuela()`); si «Aparcado» está oculto, lo enseña. Arriba, `#tocan` no filtra ahí: lleva a la siguiente que espera al dueño, las preguntas primero. Su filtro y «Chats» están en la flecha de al lado. `#cam` alterna «Ver todo» y «Acercar». En una pantalla ancha solo está «Centrar».
- Para escribir, letra de 16 px o más: con menos, Safari acerca la página. Respeta `--st`, `--sr`, `--sb`, `--sl` (muesca y barra) y `--kb` (teclado).

## Seguridad: no quitar
- Escucha solo en 127.0.0.1, comprueba Host y Origin (`acceso.js`), y solo escribe en la carpeta de tareas.
- Cabeceras `X-Frame-Options: DENY` y `X-Content-Type-Options: nosniff`.
- **Guardar fotos** (`adjuntos.js`, `/api/foto`), y nada más que esto:
  - El nombre lo pone el servidor. De la página llegan solo los bytes: ni nombre, ni ruta, ni tarea. Nunca pisa un archivo.
  - Vale lo que dicen los primeros bytes (PNG, JPG, GIF, WebP o AVIF), no el tipo que diga el navegador. Hasta 12 MB. Un SVG, nunca.
  - Misma comprobación de Host y Origin, y 403 en solo lectura. El cuerpo va como `application/octet-stream`, que otra página no puede mandar sin permiso.
- **Guardar notas de voz** (`/api/voz`): las mismas reglas que las fotos. Hasta 5 MB, y solo un MP4 o un WebM con sonido y sin vídeo, por sus bytes (`vozDe()`).
- **Escribir notas aparte** (`adjuntos.js`, `/api/notanueva` y `/api/nota`), y nada más que esto:
  - Solo archivos `.md` que estén de verdad en `adjuntos/`, sin subcarpetas y con los enlaces del disco ya resueltos. Todo lo demás que cita una tarea sigue siendo de solo lectura.
  - Para guardar, la página dice tarea e `id`, nunca una ruta, y la tarea tiene que enlazarla. Para crear, dice un nombre: el servidor le quita barras y signos, rechaza los que parecen de claves y nunca pisa otro archivo.
  - Se manda el texto sobre el que se escribió (`old`): si ya no es ese, 409. Un archivo que no está en UTF-8 no se toca.
- **Leer archivos** (`archivos.js`), y nada más que esto:
  - La página pide un archivo por tarea y elemento (`/api/archivo?file=…&id=…`), nunca por su ruta. El servidor rehace la lista y busca ahí el `id`. No añadas una forma de pedir una ruta.
  - Solo dentro de la carpeta de tareas y de las carpetas de los chats de Claude de esa tarea, comparando la ruta real, con los enlaces ya resueltos. No valen la raíz del disco, la carpeta personal ni una carpeta oculta (salvo `.claude/worktrees/…`).
  - Solo los tipos de `TIPOS`: texto hasta 1 MB e imágenes hasta 12 MB. Una grabación, hasta 5 MB y solo en `adjuntos/`. Nunca ocultos, ni nombres de claves o credenciales (`SECRETO`), ni texto con una clave privada dentro.
  - Solo lectura, y con la misma comprobación de Host que lo demás.
  - El contenido se escapa; el Markdown pasa por `md`; un SVG o un HTML se enseña como código. `/api/archivo/crudo`, el de «Abrir fuera», responde imagen, sonido o `text/plain`, con `sandbox`: nunca `text/html` ni `image/svg+xml`.
  - «Abrir fuera» son enlaces del navegador. No lances programas desde el servidor.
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

## Publicar
El repositorio público lleva una copia de esta carpeta. Lo hace una persona, no una IA, con `tools/publicar-tablero/publicar.js`, que está fuera de aquí y no se copia:
```bash
node tools/publicar-tablero/publicar.js "<tu clon del repositorio público>"
node tools/publicar-tablero/publicar.js "<tu clon del repositorio público>" --copiar
```
- La primera solo dice qué cambiaría. La segunda copia los archivos a ese clon y da los comandos de git, con su versión. No hace commit, ni tag, ni push.
- Antes: sube `VERSION`, cuenta lo nuevo en `CHANGELOG.md` y haz commit. Solo se lleva lo que está en un commit.
- Lo que es del público y no se toca está en `PROPIOS`, en el script: `README.md`, este archivo, `.gitignore`, `config.example.json`, `LICENSE` y `tasks/`. Si aquí han cambiado, lo avisa para llevarlo a mano.
- Se niega si el clon tiene cambios sin guardar, si no es ese repositorio, si la versión ya está publicada o si algo lleva una palabra de `palabras.txt`, una ruta de un PC, un correo o una clave.
- La línea «Origen:» del commit dice de dónde salió. Déjala: la siguiente vez se compara con ella.
