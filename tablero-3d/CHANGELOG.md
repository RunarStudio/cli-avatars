# Cambios

Lo que trae cada versión del tablero, la más nueva primero. La tuya sale en «Ajustes».

## Sin publicar

**Para tus IAs**
- Cada tarea tiene un nombre fijo, el campo `id` de su nota, y las órdenes de `tarea.js` lo aceptan como `id:xxxx` en lugar del título: siguen valiendo aunque le cambies el nombre. Las nuevas nacen con él; las de antes lo reciben cuando se escribe en ellas. Los títulos valen igual que siempre.
- `--json` en cualquier orden de `tarea.js`: la respuesta sale como datos, también los errores, para un bot que no quiera leer frases. Sin él, el texto es el de siempre.
- `node tarea.js ordenes <IA> cambios.json`: hasta 50 cambios, en una o varias tareas, con una sola orden. Se miran todos antes de empezar: si uno no vale, no se escribe nada. Valen las mismas reglas y permisos de siempre, y no envía nada a nadie.
- «Copiar informe de errores», en «Salud del tablero» de «Ajustes»: si algo falla en el servidor, un texto para dárselo a un bot, a la vista antes de copiarlo. Dice qué falló, dónde y cuántas veces, sin mensajes, títulos, rutas de tu PC ni claves. No se envía a ningún sitio. También con `node tarea.js errores`.

**Más ligero**
- Al abrir, solo baja la skin que usas. Las demás, «Ajustes», «Consumo» y los paneles que casi no se abren, llegan al abrirlos. Las miniaturas del selector de skins siguen igual.
- El navegador pide solo las tareas que cambiaron desde la última lectura. Quien no pida el estado ligero sigue recibiendo la lista entera, con el rastro.
- Una hecha de hace más de dos días se marca para pedirla entera al abrirla. El resumen del rastro se queda, así que recuentos, marcas e historial siguen bien. Si ya se pidió, el siguiente refresco no la vuelve a dejar a medias.
- Las fotos adjuntas se ven en pequeño. La miniatura va en la caché del tablero, no junto a la foto. El original no se toca.
- El tablero avisa al navegador cuando algo cambia, en lugar de preguntar cada pocos segundos. Mira las fechas de los archivos y, de vez en cuando, el estado entero. Si el aviso no llega, vuelve a preguntar. También hay una lectura de seguridad cada medio minuto.
- Si el tablero tarda más de un segundo en abrirse, sale antes una lista sencilla con tus tareas: columnas, siguiente paso y qué te espera. Toca una y se abrirá en cuanto esté el tablero. Al llegar el 3D o la «Lista», lo que leías sigue a la vista. Si abre deprisa, no sale. Tu elección entre 3D y «Lista» no cambia.
- Con la pestaña oculta, el tablero deja de dibujar del todo; al volver sale entero, sin saltos. Los avisos, los recordatorios y el número de la pestaña siguen igual. En la «Lista» ya no se dibujaba.
- Si no tocas nada durante unos segundos, el tablero dibuja la mitad de fotogramas. Las luces y los avatares siguen vivos, y al primer toque vuelve a ir como siempre. Si algo se mueve de verdad, no baja.
- Si el tablero va a tirones un buen rato, baja solo la calidad del dibujo, paso a paso: primero las sombras, luego algo de nitidez y, en Pradera, la hierba alta. Los títulos se siguen leyendo. «Rendimiento», en «Ajustes», dice cuál hay puesta y deja tenerla siempre completa. Al recargar o cambiar de skin empieza completa.
- «Ahorro de batería», también en «Rendimiento»: sin animaciones, partículas ni sombras, algo menos nítido y con menos dibujos por segundo. Se sigue viendo quién trabaja, quién pregunta y qué te espera. No toca lo que tengas elegido en «Animaciones», «Modo calma» o la calidad: al apagarlo vuelve. Es de cada navegador.
- «Rendimiento» dice también cuánto tardó en abrirse el tablero esta vez y cuántos dibujos por segundo hace mientras algo se mueve, o que está en reposo.
- `node prueba-500.js` prueba el tablero con 500 tareas inventadas y avisa si algo va más lento o pesa más que antes. Va aparte de `node --test`, que solo cuenta archivos y bytes, sin cronómetro.

**A salvo**
- Si una actualización no arranca, el tablero vuelve solo a la versión anterior. Vale también si lo nuevo ni siquiera llega a abrirse, y si trajiste el cambio a mano con `git merge --ff-only`. No se queda reiniciando en bucle. Una versión que ya había arrancado bien no se mata por tardar. No vuelve atrás si el puerto está ocupado, si lo paras tú o si el PC se cortó a medias.
- En «Ajustes», «Volver a la versión anterior», con confirmación. Solo en este PC: no se envía nada, no se tocan las notas y no lo hace si hay cambios tuyos sin guardar en Git. Los archivos que Git no sigue no lo impiden. No borra commits: la rama se queda donde estaba. Luego se puede volver a la nueva. Si volviste a una versión que no tiene ese botón, la rama sigue en la nueva: `git switch` esa rama, o `node arranca.js --adelante` si ese archivo sigue ahí.
- «Ajustes» vuelve a abrirse. Unas comillas del texto de esa vuelta rompían el módulo.
- Una copia diaria más, a otra carpeta o disco, apagada de entrada. El destino solo se pone en config.json de este PC. Si el disco no está, lo avisa. No borra nada que no haya creado ella, y no acepta una carpeta dentro de las tareas.
- Otra copia, también apagada de entrada, sube esas mismas notas a una rama aparte de un repositorio privado de GitHub. El repositorio y la rama solo se ponen en config.json de este PC. Antes de cada subida comprueba que el repositorio es privado. Trae solo esa rama, no el repositorio entero. No lleva las notas privadas ni las fotos. «Ajustes» dice la última subida y el error, sin claves.
- Una vez por semana se prueba, en una carpeta temporal, que la última copia se abre. El resultado sale en «Ajustes».
- En una nota rota, si el fallo es sencillo, se puede ver el arreglo, confirmarlo y deshacerlo. Antes se guarda la nota. El tablero no la reescribe solo.

**Nuevo**
- Plegar una columna a una franja con su nombre, cuántas tiene y «?» si hay preguntas, en el tablero y en la «Lista» del PC. Se abre tocándola, o al ir a una de sus tareas. Una de las tres de arriba siempre queda abierta.
- En la tarea abierta: «A las IAs», que la pasa a su columna sin enviar nada, y A «Me toca» en las aparcadas; copiar solo el proyecto; cuándo la abriste por última vez; y quién la firmó antes que el bot de ahora.
- «De hoy», en «Vista»: las que pasaron de las IAs a ti, las que tienen un siguiente paso nuevo y las que abriste sin que cambiaran. También se puede ver las creadas esta semana.
- En «Historial», los cambios de columna separados de los de la nota. Y un aviso si dos bots distintos la firmaron el mismo día.
- Al filtrar o buscar, «‹» y «›» pasan de un resultado a otro. Un filtro guardado puede llevar también la cámara.
- Al recargar vuelve la tarea que estaba abierta. En «Ajustes» puedes elegir que empiece con el panel cerrado, y que una tarea firmada por una IA se abra en solo lectura.
- «Me toca» en PDF, desde «Vista» o «Foto», con la ventana de imprimir del navegador.
- «Aparcado» puede ir por fecha, la más antigua arriba, y la caja puede decir cuántas líneas tiene la nota.
- En «Ajustes», los proyectos sin ninguna tarea abierta y la ayuda de `tarea.js`, para copiarla.
- Si una respuesta no se guarda, el tablero lo dice y la deja escrita. Y «Nueva tarea» avisa si falta el título.
- Arriba, junto a «te tocan», cuántas preguntas siguen abiertas. Un toque las abre.
- «Me toca», siempre a mano: en el PC, un botón abajo; en el teléfono, su pestaña o «TÚ». Vale con una tarea abierta, en la «Lista» y con la columna a pantalla completa. Desde la «Lista» no te saca de ella: baja hasta tu columna.
- «Marcar leída» en una pregunta: sigue abierta y se cuenta, pero va al final, sin «?» en la caja y sin aviso. Es de cada navegador.
- La opción recomendada de una pregunta sale al mantener pulsada la caja o al pasar el ratón, sin abrir la tarea.
- Las tareas de un bot, por columnas, al tocar su retrato o su nombre en una tarea. La cámara no se mueve; «Ver en el tablero» lleva a su avatar, que es lo que hacía antes el retrato.
- En la tarea abierta: «Aparcar», con motivo opcional y «Deshacer»; copiar solo el siguiente paso; y «↩», para volver a la tarea que abriste antes.
- En «Historial», los cambios de prioridad desde ahora. Y cuántas veces se ha renovado la firma.
- Si una tarea sale de «Hecho» y vuelve a abrirse, el tablero lo avisa y la deja en «Qué cambió».
- Si una tarea está en «IAs» y ningún bot la ha firmado, lo dicen la caja y la tarea, con «Invocar IA» al lado.
- En la caja, una marca si el siguiente paso dice una fecha y otra si queda una subtarea abierta. En «Hecho», la hora, si fue hoy.
- «Dato de la caja», en «Vista»: la franja puede decir el proyecto, el bot o la prioridad. Es de cada navegador.
- «Resumen del día» vuelve a abrirse. Dice cuántas tareas pasaron a «Hecho» esta semana y separa tus cambios de hoy de los de cada bot.
- En la «Lista» del teléfono, el nombre de la columna se queda fijo arriba mientras bajas.
- Al abrir un resultado de la búsqueda en el PC, puedes seguir escribiendo; Esc cierra la tarea y deja la búsqueda.
- El teléfono puede abrir la última copia de las tareas si el PC no responde. La copia se queda en el aparato, dice su edad y no guarda notas privadas. En «Ajustes» se borra. Los cambios hechos sin conexión se envían al volver, en orden, y si la nota cambió en el PC no se pisa.
- El código de la página sale junto y con una dirección que cambia cuando cambia el código. El HTML y las tareas se piden siempre.
- En Windows, el lanzador no reinicia el servidor por no contestar mientras arranca, ni justo después de que el PC despierte. El lanzador instalado solo cambia al volver a pasar `windows\instalar.cmd`.

- La búsqueda encuentra una tarea por el bot que la firmó y por sus títulos de antes. Esos títulos se ven en «Historial».
- Si dos tareas abiertas tienen exactamente el mismo siguiente paso, la tarea lo avisa. También avisa si el paso es tan largo que la lista o el mensaje a la IA lo cortan.
- En «Vista», «Siguiente pregunta» abre la pregunta abierta más antigua. Al contestar una, el tablero ofrece abrir la siguiente.
- En «Historial», cuántas veces volvió la tarea a «Me toca» esta semana, solo si el rastro lo dice.
- «Para darla por hecha»: un campo opcional. `node tarea.js nueva|empezar|soltar <IA> "Título" --criterio "qué hace falta"`.
- En «Vista», filtro por un bot, orden de la columna IAs por la última firma, permanentes sin tocar en una semana y bots libres con desde cuándo, si hay hora.
- «Copiar nota» copia la nota de la tarea abierta. La nota privada no se copia.
- En la lista, «Me toca» separa «Preguntas» y «Otras acciones» solo cuando hay de las dos. Las etiquetas van encima de las tarjetas, no dentro.
- En «Editar», «Añadir» suma una línea al siguiente paso sin borrar lo que ya había.
- En la tarea abierta, el siguiente paso se lee arriba. La caja de abajo empieza vacía: lo que escribes ahí es el paso nuevo. Si la dejas vacía, el paso de ahora no se borra, tampoco al enviar a un bot o al guardar una nota. Para corregir el texto de ahora, tócalo o entra en «Editar».
- Un clip en la caja, la tarjeta de la «Lista» y el panel de las tareas con una nota de voz u otra nota adjunta. Las imágenes y los archivos que la nota solo cita no cuentan.
- «Mis filtros», en «Vista»: guarda con un nombre lo que tienes filtrado y vuelve a ponerlo con un toque. Hasta 12, los mismos en el PC y en el teléfono.
- En el teléfono, las skins también están en «Vista», en una fila con su muestra: un toque la cambia y «Vista» sigue abierta.
- En «Proyectos», «Copiar» se lleva las tareas de uno como texto, por columnas y sin las archivadas. Si el navegador no deja copiar, baja un .txt.
- «Proyectos» en «Ajustes»: cuántas tareas abiertas y hechas tiene cada uno, con «Sin proyecto» al final. Al tocar uno, el tablero deja solo sus tareas.
- «+ Del mismo proyecto», junto a «+ Subtarea», crea una tarea que solo toma el proyecto de la que tienes abierta. El diálogo dice cuál es y deja quitarlo.
- En la caja y en la «Lista», cuánto lleva abierta una tarea: hoy, la hora en que se creó; después, los días. Es una marca discreta y, si la caja va llena, no sale. La fecha y la hora enteras están en la tarea abierta. Las de antes no tienen hora: solo se ven los días.
- En «Vista», qué columnas salen en la «Lista». Se recuerda en cada navegador y siempre queda una. En el 3D siguen todas. Al final de la lista se dice cuántas tareas hay en las ocultas; si abres una de ellas, su columna vuelve mientras la miras.
- «Poner en espera», arriba en la tarea abierta, la pasa a «Otros / espera» sin arrastrarla. Pregunta de quién depende, como al arrastrarla, y ahora ese aviso trae «Deshacer».
- Mantén pulsada una caja o una tarjeta con el dedo y sale su siguiente paso entero, lejos del dedo. Se queda al soltar, hasta el próximo toque. Si mueves el dedo se va, y la caja se arrastra como siempre. En el PC ya sale al pasar el ratón.
- En la «Lista», el siguiente paso va en una línea justo debajo del título. Antes ocupaba hasta tres, más abajo. Sin siguiente paso no hay línea; ya no sale en su lugar un trozo de la nota.
- En las tareas de «Hecho», qué día se cerraron: «Hecho el martes» si fue esta semana, «mar 23 dic» si fue antes. Si la fecha es aproximada, pone «hacia el…».
- En Windows, `Tablero3D.exe` abre el tablero sin ventana negra. En la bandeja: abrir, reiniciar, iniciar con Windows y salir. `windows\instalar.cmd` lo construye, lo pone en el menú Inicio y lo arranca al iniciar sesión; `windows\desinstalar.cmd` lo quita.
- En la tarea abierta, «Pasar a otra IA» elige quién la lleva. No abre ningún chat.
- Si dos IAs guardan la misma nota con menos de un minuto de diferencia, la tarea lo avisa.
- En «Resumen del día»: cierres de la semana, un número por día; las cerradas de hoy agrupadas por quién las cerró, tú aparte de cada IA; cuántas tareas ha firmado cada bot; y los cambios de columna de hoy.
- En la caja, la IA y el bot que tiene la firma, y cuántas veces se reabrió si las versiones lo dicen.
- En la tarea abierta, qué bots la modificaron hoy. En «Historial», qué cambió el siguiente paso, cuánto cambió la nota desde la última lectura, y «Deshacer solo el siguiente paso».
- En la «Lista», la columna «IAs» se agrupa por quién tiene cada tarea. El tablero 3D no cambia de sitio.
- «PRUEBA ·» en la pestaña solo si la carpeta de tareas se pisa ahora con `--tasks` o `TABLERO_TASKS_DIR`, o si `config.json` lo marca. Una carpeta puesta en `config.json` es un montaje real.
- Con 4 a 8 avatares en una caja, las figuras van algo más grandes y más juntas. El título se sigue leyendo.
- En una caja, un avatar por cada bot que trabaja, no uno por IA. Si hay muchos, se ven hasta ocho y el resto sale como +N. El título sigue leyéndose.
- La fecha límite se ve en la caja: hoy y vencida van marcadas. Se pone en «Editar», como hasta ahora.
- En «Me toca», cuánto lleva esperándote. Si la nota no tiene la hora, se usa una prueba real: una versión, la última suelta o la fecha del archivo. No se inventa.
- Filtro de preguntas sin contestar desde hace más de 24 h, en «Vista».
- «Me toca» se puede ordenar por prioridad; al quitarlo vuelve el orden a mano.
- En la caja, «Espera» es el tiempo en «Me toca» y «Firma» el de la última firma. Si dicen lo mismo, solo sale «Espera».
- «Esperando tu prueba»: la IA lo pide con `tarea.js soltar <IA> "Título" --prueba`. En la caja se lee «Por probar». Tú lo quitas con «Ya la probé». No es una pregunta.
- El borde de la caja toma el color de la prioridad.
- Al pasar a «Hecho», puedes dejar una nota corta. No frena el cierre. `tarea.js soltar <IA> "Título" --status done --nota "…"`. En la «Lista» del móvil, pasar a «Hecho» ya no se corta antes de esa nota.
- Filtros en «Vista»: nunca firmadas, aparcadas más de una semana, sin proyecto. «Sin proyecto» mira el campo `proyecto`, no las etiquetas.
- En «Hecho», solo las de hoy. En «Vista», «Ver en Hecho también las de otros días».
- Si pasas una tarea a las IAs sin siguiente paso, un aviso lo dice.
- Reactivar de golpe las aparcadas de un proyecto, con confirmación y «Deshacer». El proyecto es el campo `proyecto` de la tarea.
- **En el móvil, todo abajo**: una pestaña por columna, con su cuenta, y «+» para crear una tarea. Arriba queda una fila menos: «TÚ» lleva a la siguiente que te espera, y «Chats» está en la flecha de al lado.
- **Una columna cada vez**: en la «Lista» del móvil, la pestaña elegida es la que se ve, y la última se recuerda.
- **Desliza una tarjeta** en la «Lista» del móvil: a la izquierda la aparca y a la derecha la devuelve a «Me toca». «Deshacer» sale al momento, y el motivo sigue siendo opcional.
- **Crear una tarea con el pulgar**: en el móvil, «+» pide solo el título y el siguiente paso, y «Crear» se queda encima del teclado. Lo demás está en «Más opciones».
- **Una columna a pantalla completa** en el móvil: toca otra vez su pestaña. Se cierra tirando hacia abajo, con ✕ o con «atrás», y al cerrar una tarea abierta desde ahí vuelves a ella.
- **Notas de voz desde el móvil**: «Voz», junto a «Foto», graba hasta 2 minutos. La oyes antes de guardarla, queda en la nota de la tarea y también suena en el PC. Una IA no puede oírla.
- **Muchas tareas en el teléfono**: el tablero abre en una columna, la última que elegiste, con los títulos a tamaño de leer y dos cajas de ancho si es larga. Cada columna mide lo suyo: una casi vacía ya no se estira como la de al lado. «Ver todo» enseña el tablero entero.
- **Favoritas**: una estrella en la tarea, que se ve en su caja y en su tarjeta. «Favoritas», en los recuentos, deja solo esas; el enlace del filtro también vale. No cambia el orden: para eso está «Fijar».
- **Subtareas**: «+ Subtarea», en la tarea abierta, crea una ligada a ella. La madre enseña las suyas con cómo van y «2/3»; cada una, un enlace de vuelta. Solo hay un nivel. Cerrar la madre con alguna abierta avisa, pero deja. En «Editar» se cuelga o se suelta una que ya existía.
- **Proyectos**: en «Editar», escribe a qué proyecto va una tarea o elige uno que ya uses. Su caja y su tarjeta llevan una franja a la izquierda, siempre del mismo color, y el nombre se lee en la tarjeta y en la tarea. También se busca por él. Ninguno se oculta.
- **Trabajo o personal**: un maletín o una casa en la caja y en la tarjeta. Se pone en «Editar», y en los recuentos hay un filtro para cada uno.
- **Tamaño S, M o L**: tu estimación, con su letra en la caja y en la tarjeta. Se pone en «Editar» y se filtra en «Vista».
- **Silenciar una tarea**: en «Editar», «Silenciar avisos». Ni sonido, ni aviso del sistema, ni marca en la pestaña; sus preguntas siguen en «por responder» y en la cuenta. Su caja lleva una campana tachada.
- **Recordar**: en «Editar», que una tarea vuelva a una hora. Al llegar lleva un reloj en su caja, cuenta como «te toca» y avisa, aunque esté silenciada, hasta que pulses «Visto». Aparcada o en espera, vuelve a «Me toca»; si la tiene firmada una IA, se queda con ella. Con el tablero cerrado no hay aviso: te lo dice al abrirlo.
- **Nota privada**: un apartado plegado en cada tarea, solo para ti. No va en la nota, en la búsqueda, en «Copiar índice», en «Comparar», en el ZIP ni en las copias, y `tarea.js` no la enseña. Sigue a la tarea si cambia de nombre o pasa por la papelera; una copia nace sin ella. No es una caja fuerte: una IA con acceso a todo el disco podría abrir ese archivo, así que no pongas contraseñas.
- **Los PR y commits de la nota, como botones**: pega su dirección en la nota y sale en «Enlaces», arriba en la tarea («PR 12 · repositorio»). No hace falta configurar nada.
- **Tocadas hoy, ayer o esta semana**: en «Vista», para dejar solo lo que se movió. La semana empieza en lunes, cuenta también lo que escriben tus IAs y vale en el enlace del filtro.
- **Copiar una ficha corta**: junto a «Copiar índice», tres líneas de texto para mandar a alguien: título, siguiente paso y quién la tiene. En el móvil, los dos botones dicen «Índice» y «Ficha».
- **Modo presentación**: «Presentar», en «Vista», o la tecla F. Se queda solo el tablero, sin barras, avisos ni sonido, y las cajas no se pueden abrir ni mover. Sales con Esc o con la ✕ que asoma, y todo sigue como estaba.
- **Acércate a una columna**: doble toque, o doble clic, en su nombre sobre el tablero. Otro doble toque te devuelve a donde estabas.
- Respuestas frecuentes: guarda hasta 20 y escríbelas en una pregunta con un toque. Se ven igual en el PC y en el móvil, y enviarla sigue siendo cosa tuya.
- «Foto» pregunta qué: todo el tablero como lo ves, o solo «Me toca», la columna entera aunque no quepa en pantalla.
- Al buscar, la palabra que coincide se marca en el título: en la caja, en la lista y en «Por responder».
- Al contestar una pregunta con una de sus opciones puedes añadirle un comentario: sale detrás de la opción y la nota guarda los dos. Sin él, un toque la envía como siempre.
- La última captura adjunta de una tarea se ve en pequeño en su caja, si cabe sin tapar nada, y en su tarjeta de la lista.
- En el PC puedes ver el tablero 3D y la lista a la vez, desde «Vista»: mismos filtros y la misma tarea abierta en los dos.
- Cuánto Claude consume cada tarjeta: la cifra en su columna y, en «Consumo», la lista de mayor a menor. En tokens, sin porcentajes de cuota. Se apuntan las sesiones con `node consumo.js asociar`.

**Arreglado**
- Al abrir con Mazmorra, Cyberpunk o Playa ya no sale «Cannot access 'lista' before initialization» en la consola: la skin se espera antes de montar la página, no a medias.
- Las cinco skins vuelven a cambiar el 3D, al elegirlas en «Ajustes» y al recargar. Mazmorra, Cyberpunk y Playa se quedaban con el prado de Pradera, y las otras dos no cambiaban hasta recargar. «Ajustes» marca también la que está puesta. Hay que reiniciar el tablero.
- Copiar texto con una ventana abierta decía «Copiado» y no copiaba nada.
- En el teléfono, el aviso de lo filtrado usa dos líneas: antes cortaba el nombre del filtro.
- En el teléfono: «Ver todo» ya no tapa el aviso de lo que hay en pausa (ahora es ⏸ y el número), la ✕ de «Vista» no tapa los botones al bajar, y «Hoy la modificaron» se lee entero. En «Hecho», el sello y las hojas se apartan de las letras del título. «En pausa» ya no cuenta las hechas de otros días.
- En la caja, la fecha, «Por probar», «Espera», «Parada», «Reabierta» y «Firma» tienen su propia fila: ya no pisan los pasos, los distintivos, las etiquetas ni el título, ni se salen por el borde. Si no caben todas, quedan las más urgentes y «+N»; el resto se ve en la «Lista». En el teléfono son algo más grandes si hay sitio.
- En el teléfono, ningún botón tapa ya las cajas: «Ver todo» y «Volver» están arriba, las pestañas van en su propia barra y Shuffle se ha mudado a «Vista».
- En el teléfono, «Por IA» y la cuenta de bots de arriba se ven enteras o más cortas, nunca a medias, y el altavoz no pisa ningún número.
- En el teléfono, la última caja de cada columna queda sobre la barra, sin pasar de largo al vacío, y una pestaña responde aunque el tablero siga deslizándose.
- En el móvil, el «×3» de una caja ya no asoma por encima de «Vista».
- Una caja con dos bots de la misma IA, o un Grok con `--puente Claude` y otro bot, ya no enseña un solo avatar con el ×2. El taller de cuerpos vuelve a cargar, así que las figuras se ven.
- En el móvil, al pasar a «Lista» ya no queda flotando el «×3» del tablero.
- En la «Lista» del móvil, los botones de abajo ya no asoman entre las tarjetas: van delante, y se pueden pulsar.
- «Desde tu última visita» dice el nombre de las columnas («Me toca → IAs»). Si una tarea cambia de estado sin cambiar de columna, no sale como movida.
- Al responder con un clic, la pregunta se pliega en vez de desaparecer de golpe: en la columna, en la lista y al guardarla para una IA desde el móvil. Con animaciones suaves o quietas, o en modo calma, sigue sin moverse.
- En «Por responder», al contestar se queda a la vista «✓ Contestada» con tu respuesta.

## 0.7.0
2026-12-29

**Fácil de leer y de manejar**
- **Copia el título de una tarea en un toque**: el botón junto a él lo deja exacto, sin comillas ni «.md», listo para `tarea.js`.
- **Guarda o comparte un filtro**: con filtros o una búsqueda puestos, «Copiar enlace» da una dirección que abre el tablero igual. Si alguno ya no existe, lo dice y pone los demás.
- **Las cajas, con el teclado**: Intro o Tab elige una, las flechas pasan a la de al lado, Intro la abre y Esc vuelve a ella y luego la suelta. Con Mayús, las flechas mueven el tablero. Un lector de pantalla dice el título y la zona.
- **La letra de la columna, en tres tamaños**: normal, grande y muy grande, en «Ajustes». En un móvil agranda la hoja de la tarea. El tablero no cambia.
- **Alto contraste**, en «Ajustes»: textos, bordes y cajas más marcados sobre cualquier skin. Si tu sistema ya lo pide, sale encendido hasta que elijas.
- **Marca un paso sin abrir la tarea**: un toque en el «3/5» de la caja saca su lista ahí mismo. También en la lista del móvil. Se guarda en la nota y «Deshacer» lo quita.
- **Aviso de versión nueva**: si el tablero se actualiza con la pestaña abierta, una franja lo dice y «Recargar» la pone al día. No recarga sola, avisa si dejas algo a medias y, si lo que cambió es el servidor, lleva a reiniciarlo.
- **Salud del tablero**, en «Ajustes»: la versión, el último reinicio y un botón que prueba si `tarea.js` responde. Si no, dice por qué. Solo lee, y solo al pulsarlo.

**Más sitio donde hace falta**
- En el móvil, «Qué cambió», «Bloqueos» y los demás botones van en una sola fila que se desliza, igual que los bots que trabajan: el tablero gana ese alto.
- En el móvil, «Editar» e «Historial» usan toda la hoja de la tarea.
- «Foto», «Nota nueva» y «Escribir» ya no quedan encima de «Siguiente paso»: si la pantalla es baja, la columna se desliza, con la pregunta abierta delante.

**Preguntas, aparcar y fotos**
- En una pregunta abierta, «Posponer» la aparta hasta +1 h, +3 h, mañana a las 9:00 o la hora que elijas. Sale «Pospuesta hasta HH:MM» y vuelve sola. No cuenta mientras espera.
- Al contestar, la nota guarda la pregunta, tu respuesta, la IA y la hora. En «Resumen» e «Historial», «Preguntas respondidas» las enseña plegadas.
- Debajo de las respuestas sugeridas hay un campo corto para contestar con tus palabras, también en la lista del móvil.
- Al aparcar, puedes decir si es «Luego», «Bloqueada» o «Descartada por ahora». «Saltar» cierra sin pedir nada. El motivo queda en una pastilla.
- En «Nueva tarea», si el título se parece a otra abierta, un aviso la nombra y deja abrirla. Crear sigue permitido.
- «Foto» abre la cámara o la fototeca del móvil, con un botón de 44 px, miniatura y aviso al terminar.
- Junto a «Por IA», cuántas preguntas abiertas tiene cada una. Un clic lleva a esa IA.

**Seguimiento y cola**
- Al volver, «Qué cambió» abre una ventana pequeña con lo que se movió, preguntó o cerró desde tu última visita, sin empujar el tablero. Un clic abre la tarea; «Cerrar» la deja para luego y «Aceptar» lo da por visto.
- «>48h sin cambios» deja a la vista las tareas activas cuya nota no se ha tocado en más de dos días.
- «Cola sugerida» lista lo que te toca, la más antigua primero, y un clic la abre.
- «Bloqueos» junta lo que está en «Otros / espera» según de quién depende, o «Sin responsable».
- En «Historial», la línea de tiempo de la tarea: cuándo se creó, las firmas, las preguntas, las respuestas y el cierre. Lo que la nota no dice, no sale.
- «Solo lo mío de hoy» deja tu turno, lo tocado o previsto para hoy y las permanentes de hoy. La pastilla de arriba lo quita.
- Si una tarea lleva más de un día en «IAs» sin cambiar el siguiente paso, un aviso discreto lo dice en la caja, en la lista y en la tarea.
- «Exportar lo que me toca» copia un texto con título, prioridad, siguiente paso y pregunta abierta. En Safari del iPhone también copia. «.txt» lo descarga.

**A tu manera**
- En «Vista», «Ocultar los libres» deja solo a los bots que trabajan o te preguntan. Los que están en la lava siguen a la vista, y las cuentas no cambian. Se guarda en cada aparato.
- Las tareas permanentes llevan en su placa una moneda con ↻, para distinguirlas de un vistazo.
- El tablero se abre como lo dejaste: recuerda el zoom, el ángulo y el sitio en cada aparato. Guarda donde lo pones tú, no los saltos. Si el tablero ha cambiado, va a la zona con cajas más cercana. «Centrar» lo olvida.
- Después de saltar a un bot, a una zona o a una tarea sale «Volver a mi vista», que te devuelve a donde estabas antes del primer salto. Se va al usarlo o en cuanto mueves tú el tablero.
- Puedes seguir a un bot: si va de camino, pulsa su retrato o a él y la cámara lo acompaña hasta su caja. En cuanto mueves el tablero, o con Esc, lo suelta. Con movimientos «Suaves» o «Quietas» nadie anda, y la cámara va a su caja.
- Puedes mover varias cajas juntas: elígelas con Ctrl o Cmd + clic, o con «Seleccionar» en «Vista», y arrastra una. Conservan su orden y un solo «Deshacer» las devuelve todas. Si alguna no se puede guardar, el aviso dice cuál. Antes de pasarlas a «Hecho» se pregunta una sola vez. Al aparcar varias no se pide el motivo.
- Puedes ordenar a mano cada columna: suelta una caja entre otras dos, se abre hueco y las demás se corren. «Subir» y «Bajar», en «Editar» de la tarea, hacen lo mismo sin arrastrar. «Deshacer» lo devuelve. El orden se guarda en cada aparato: no viaja a los demás. Las fijadas siguen delante y «Hecho» va por fecha.

**Al tocar una tarea**
- Al pulsar una caja, se hunde un poco y vuelve: se nota que el toque ha llegado. En «Quietas» o con calma no se mueve; el panel se abre igual.
- Al pasar el ratón, además de alzarse, la caja lleva un contorno fino para saber cuál vas a abrir o a coger.
- Al arrastrar, una sombra suave sigue a la caja en el suelo y el hueco de destino queda marcado. Al lado, un rótulo dice la zona: «Me toca», «IAs», «Otros / espera», «Aparcado» o «Hecho».
- Al soltarla en un hueco, se asienta con un rebote corto. En «Quietas» o «Suaves» queda en su sitio sin salto.
- Al guardar una nota, el siguiente paso o el nombre, el botón enseña un ✓ un momento y la caja destella una vez.
- Al cambiar la prioridad, la caja se desliza a su fila y las de al lado se corren para dejarle sitio.
- Al pulsar una respuesta sugerida, el botón se queda con ✓ mientras se envía y la pregunta se pliega al confirmarse.
- Al enviar o invocar a una IA, su avatar se gira hacia la caja y da un paso corto, y el botón dice «Invocado».
- «Deshacer» o Ctrl+Z enciende la caja afectada y, si había cambiado de zona, la desliza de vuelta a su hueco.

**Quién trabaja ahora**
- Arriba, cuántos bots trabajan ahora, no cuántas tareas. El número da un salto si sube o baja.
- Al lado, Claude, Cursor y Grok con su cuenta. Un clic filtra por esa IA.
- Los retratos de quien trabaja: un clic lleva la cámara a su avatar. Si uno está en varias tareas, el retrato lleva ese número.
- Si hay quien trabaja sin tarea, el recuento lo dice: «2 en tareas · 1 sin tarea». Un clic en esa línea lleva al que espera en el borde.
- Encima del avatar, su nombre, al acercarte o al señalarlo. En una caja con dos o más, ×2 o ×3 junto a ellos.
- «Siguiente» y la tecla B pasan de un bot activo al siguiente. El recuento, al pulsarlo, deja en claro solo las cajas donde alguien trabaja.

**Arreglado**
- Abrir una tarea ya no cuenta como tener un texto a medias, que no dejaba «Actualizar» ni «Solo lectura».
- El tablero ya no da un salto con cada cambio por el recuento de preguntas de cada IA, que además tapaba medio tablero en un móvil.
- El borde para cambiar el ancho de la columna vuelve a estar en su sitio, a los dos lados: tapaba «Solo lo mío de hoy». Al abrir «Por responder» o al cambiar de avatar, el tablero ya no se queda sin alto.
- En una tarea abierta, «↗» (abrir su chat) y «Chat nuevo con relevo» o «Pasar encargo» vuelven a funcionar. No hacían nada desde la 0.5.0.
- En el ordenador, «Shuffle» ya no queda tapado por «3D / Lista»: está justo debajo.
- Con el móvil en horizontal, «Te toca» cabe entero en su botón.

**Quién trabaja, dónde, y qué acabas de hacer**
- En el minimapa, cada bot que trabaja es un punto del color de su IA sobre su caja, y cada zona dice cuántos tiene.
- Al abrir una tarea, arriba sale quién la está trabajando ahora, separado de quien solo la tiene asignada. Si no trabaja nadie, no sale nada.
- En «Lista», cada tarjeta dice cuántos bots trabajan en ella y de qué IA. En el móvil, el botón «IAs» lleva el total.
- La última caja que tocas, mueves o guardas lleva un aro fino unos segundos.
- Abajo sale lo último que has hecho, con «Deshacer». Púlsalo y ves las cinco últimas. Al recargar se vacía.
- «Modo calma», en «Ajustes», debajo de «Animaciones»: los bots libres se quedan quietos y saltan menos partículas. Quien trabaja se mueve igual.
- La leyenda enseña los tres estados de un avatar: trabaja, te pregunta y libre.
- Al soltar una caja con el dedo en otro sitio, el móvil vibra un instante. En iPhone no: Safari no lo permite. Tampoco con las animaciones en «Quietas» ni si tu sistema pide menos movimiento.

**Sonidos muy cortos para lo que haces**
- En «Ajustes», «Sonido» tiene tres perfiles: silencioso, suave (el de siempre si no eliges) y arcade. Al elegir uno se oye una muestra. Si tenías el sonido quitado, sigue quitado.
- El altavoz que lo quita y lo pone está ahora en la cabecera, siempre a mano: también en la lista, que antes no lo tenía. Vuelve al último perfil con sonido, igual que la tecla M.
- Abrir una tarea da un toque muy corto. Solo cuando la abres tú: con un enlace, en el recorrido o al leer la carpeta no suena.
- Soltar una caja en otro sitio suena a golpe bajo y suave. Si la dejas donde estaba, no suena; y en «Hecho» sigue sonando solo su celebración.
- Guardar una nota, el siguiente paso o el nombre son dos notas bajas que suben, cuando ya está guardado.
- Si llega una pregunta mientras miras el tablero, suena una nota suave, una sola vez aunque lleguen varias. Con el tablero detrás no suena nada: de eso avisa el sistema, sin sonido.
- Lo que no se pudo hacer suena corto, seco y bajo: no se guardó, la nota había cambiado fuera, o soltaste con Esc o cancelaste un cambio de sitio.
- Deshacer son las dos notas de guardar, al revés.
- Invocar a una IA o mandarle algo es un tono corto que se va hacia arriba. Suena cuando el mensaje sale de verdad, no al abrir el menú; si no se entrega, suena el de «no se pudo».

**Enviar a una IA y copiar el índice**
- Abajo, con un bot elegido, «Enviar a Claude» (o Cursor, Grok o el bot) guarda el siguiente paso y abre o continúa con esa IA. «Solo guardar» deja el paso en la nota sin abrir nada. Sin bot, «Guardar paso» solo guarda.
- «Claude (chat nuevo)» abre un chat nuevo. Ya no intenta escribir en un chat que no está abierto.
- Contestar o mandar un paso a una IA vuelve a enviarlo de verdad. Las tres respuestas sugeridas siguen saliendo con un clic.
- «Copiar índice», arriba en la tarea, copia un bloque listo para pegar en cualquier chat. En el móvil el botón mide 44 px y copia también en Safari.
- En el móvil, el compositor y las tres respuestas sugeridas caben enteros. Si la IA no se puede abrir desde el teléfono, se guarda el paso y se dice que hay que seguir en el PC.
- En el tablero 3D ya no flota «TÚ» sobre las cajas. Sigue el «?» cuando una IA pregunta, y arriba sigue el recuento de lo que te toca.

**La tarea abierta y el compositor**
- Las respuestas sugeridas se leen enteras. La recomendada lleva su insignia; las otras dos quedan como alternativas. Un clic la envía y lo dice.
- La caja abierta brilla con un haz de color que sube desde el suelo, también si es una losa permanente.
- El haz de la tarea abierta sigue de color alrededor de la caja, y el título de arriba se lee entero.

**Tareas permanentes**
- En la lista hay una sección «Permanentes», con el horario, cuándo toca, la racha y cuántas veces se ha hecho.
- «Hecha esta vez» apunta la iteración y deja la tarea para la siguiente fecha. Nunca pasa a «Hecho».
- El historial guarda cada vez: cuándo, quién y la nota. La programación se cambia en «Editar».
- En el tablero 3D, una permanente es una placa baja de esquinas cortadas, del color del suelo de cada skin, con el título grabado y el horario. Sigue en su zona, se arrastra y se aparca como las demás.
- Arriba solo se ve «Te tocan» y «Resumen del día». El resto de recuentos sale al pasar o pulsar el chevron.

**La columna, más clara**
- En la lista, cada tarjeta dice el título, de qué va, qué archivos tiene y cuándo trabajó cada IA.
- Al abrir una tarea, «Resumen» se lee sin formularios. «Editar» abre zona, prioridad, fecha, etiquetas, archivos y la nota. El historial va en su pestaña. Abajo, un compositor para notas, fotos y las respuestas de una pregunta.
- En la lista, el botón que pliega la columna ya no tapa la primera letra de las tarjetas.

## 0.6.0
2026-12-28

**Se ve qué acaba de cambiar y quién lo ha hecho**
- Quien va andando a una tarea deja un rastro de luz del color de su IA, y al llegar se abre un aro alrededor de la caja.
- Si una IA releva a otra, la que se va saluda y la nueva ocupa su sitio.
- Cuando una firma caduca, se suelta o se para, su luz se apaga poco a poco y su avatar se va con ella.
- Una caja que cambia de zona se desliza hasta su sitio, con sus avatares encima.
- El «?» de una pregunta nueva sube y baja una vez.
- Si un chat gana contexto, su piso nuevo crece desde abajo.

**Con calma**
- «Animaciones», en «Ajustes», tiene tres niveles: completas, suaves y quietas. En «suaves» nada se desplaza ni salta: lo que cambia de sitio se funde. Lo que tenías elegido sigue valiendo.
- El brillo de quien trabaja late más despacio.
- La cámara arranca y frena con suavidad, y se para en cuanto tocas el tablero.
- Al abrir el tablero, o al volver a él, todo está ya en su sitio.

Si lo tienes abierto, hay que parar el servidor y volver a arrancarlo.

## 0.5.0
2026-12-26

**Fotos en una tarea**
- Pega una foto, suéltala en la columna o elígela con «Foto», también desde el móvil. Se ve en la nota y se abre en grande.
- «Descargar todas las notas» se lleva las fotos. Las copias de cada hora, no: llenarían el disco.

**Escribir sin buscar**
- «Escribir», «Nota nueva» y «Foto», arriba en cada tarea. Una nota nueva empieza en blanco y se vuelve a editar cuando quieras.
- «Guardar» junto a «Añadir una línea» y «Añadir» en «Archivos y datos relacionados»: en el móvil ya no hace falta Intro.

**Te toca a ti**
- Una etiqueta clara sobre cada caja que te espera: «TÚ» si es tu turno, «?» si una IA te pregunta. Se ve con el tablero entero y desde el móvil.
- Al abrir la tarea, la primera línea lo dice, y un clic te lleva a contestar.
- En el móvil, «Te toca» va de una a la siguiente, las preguntas primero.
- «Te tocan» cuenta ahora también las preguntas de las tareas que lleva una IA.

## 0.4.0
2026-12-25

- Una skin nueva, Playa: toallas a rayas, una tarima, el mar con sus olas, una poza y un castillo de arena que la marea se está comiendo. Se elige en «Ajustes».
- Amanece, atardece y anochece con el reloj de tu aparato, como en Pradera.
- Al picar vuela arena que luego resbala al hoyo, la tarima suelta astillas y el agua salpica. Si picas el castillo, cae un hilo de arena; nunca se rompe. Tiene sus propios sonidos.

## 0.3.0
2026-12-25

- Una skin nueva, Cyberpunk: una azotea mojada de noche, neones, cajas como servidores y un koi holográfico. Se elige en «Ajustes».
- Al picar saltan chispas, asfalto o chapa, los charcos salpican y el koi colea. Tiene sus propios sonidos.

## 0.2.0
2026-12-25

**Desde el móvil**
- Contesta a Cursor y a Grok: la respuesta espera en la tarea hasta que la IA la recoge o tú la abres en tu PC con un clic. Ves cuál de las dos pasó y cuándo.
- Las tareas en una lista, además del 3D. Un toque abre siempre su tarea, y hay atajos a cada columna y a la siguiente pregunta.
- El tablero se instala en la pantalla de inicio, con su icono y a pantalla completa.

**Preguntas**
- «Por responder»: todas las preguntas abiertas juntas, la que más espera primero. Su número sale también en el título de la pestaña.
- Un aviso, si lo enciendes, cuando llega una pregunta y no estás mirando.

**Tareas**
- Renombrar, duplicar, fijar, archivar y reabrir. Etiquetas, plantillas y «Copiar enlace».
- Papelera: lo eliminado vuelve tal como era.
- Una tarea puede esperar a otra, y el tablero te dice cuándo queda libre.
- Comparar dos tareas, y un resumen de cada día para leer o copiar.
- Las casillas hechas se ven en su caja. Pasar a «Hecho» pregunta si queda algo a medias.
- Ocultar lo que está en pausa.

**Tus IAs**
- Quién ha tenido cada tarea, desde cuándo, y qué firmas van a caducar.
- Llamar a varias a la vez, y elegir cuáles pueden crear tareas.
- Cada una lleva el avatar que elijas. Hay nueve más, los «Clásicos», y un Grok que dirige a Claude arde en naranja y morado.
- `claudeFolder`, en `config.json`: la carpeta en la que se abre un chat nuevo de Claude.
- `goblinBots`, en `config.json`: los bots de Grok que llevan el duende verde. Antes iba en el código.

**El tablero**
- Una skin nueva, la Mazmorra: piedra, antorchas, cajas de pergamino con pisos de gemas y un Mimic que vigila su oro. Se elige en «Ajustes».
- Pradera amanece y anochece con tu reloj, o se queda como prefieras.
- Picar el suelo suena, y terminar una tarea también. Un altavoz lo calla.
- Minimapa, foto del tablero en PNG, y la columna se ensancha o se pliega.
- Los filtros se suman, y la búsqueda mira también el texto de las notas.
- Atajos de teclado: N, P y M.

**Tus notas, a salvo**
- Copias automáticas, versiones anteriores de cada nota y todas las notas en un ZIP.
- Nada se pisa si otro cambia una nota mientras la editas, y se avisa de una nota con la cabecera rota.
- «Solo lectura», para enseñar el tablero sin miedo.

## 0.1.0
2026-12-24

La primera versión pública: el tablero en 3D con tus tareas y las IAs que las trabajan, dos skins (Pradera y Synthwave), la columna con cada tarea y sus archivos, contestar preguntas, invocar IAs, elegir avatares y abrirlo desde el móvil por tu red privada de Tailscale.
