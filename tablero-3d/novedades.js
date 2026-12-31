// Recorrido por lo nuevo. Cada cambio visible añade aquí su entrada; sale una vez y se puede repetir desde ajustes.
// en: un selector de la página o un sitio de SITIOS (index.html). t: una frase, 180 caracteres como mucho.
import {MOVIL,telefono} from './movil.js';
const NOVEDADES=[
  {id:'lote-q',fecha:'2026-12-31',titulo:'Volver a donde estabas',pasos:[
    ...(telefono()?[]:[{en:'pliega',t:'«><» pliega la columna a una franja con su nombre, cuántas tiene y «?» si hay preguntas. Tócala para abrirla. En la «Lista», con el nombre de la columna.'}]),
    {en:'#mi-filtros',t:'Un filtro guardado puede llevar también la cámara. Mientras filtras o buscas, «‹» y «›» pasan de un resultado a otro.'},
    {en:'#al-abrir',t:'Al recargar vuelve la tarea que tenías abierta. Aquí puedes elegir que el tablero empiece siempre con el panel cerrado.'}]},
  {id:'lote-q-tarea',fecha:'2026-12-31',titulo:'Mover y leer la tarea abierta',pasos:[
    {en:'#pa-ias',t:'«A las IAs» la pasa a su columna con un toque y no envía nada. En una aparcada, el botón A «Me toca» te la devuelve.'},
    {en:'#ptab-historial',t:'En «Historial», los cambios de columna aparte de los de la nota. Arriba se lee cuándo la abriste por última vez y quién la firmó antes que el bot de ahora.'},
    {en:'#si-firmada',t:'Si lo enciendes, una tarea que tiene firmada una IA se abre en solo lectura. Puedes contestarle igual, y «Editar igualmente» la abre del todo.'}]},
  {id:'lote-q-ias',fecha:'2026-12-31',titulo:'Qué cambiaron las IAs hoy',pasos:[
    {en:'#mi-hoy',t:'Las que hoy pasaron de las IAs a ti, las que tienen un siguiente paso nuevo y las que abriste sin que nada cambiara. Las dos últimas se marcan también en la caja.'},
    {en:'#mi-pdf',t:'«Me toca» en PDF, con sus pasos y preguntas, para leerlo o llevártelo.'},
    {en:'#ayuda-tarea',t:'La ayuda de tarea.js, para copiarla y dársela a una IA.'}]},
  {id:'lote-p',fecha:'2026-12-31',titulo:'De un vistazo, lo que te espera',pasos:[
    {en:'#tocan-grupo',t:'Cuántas tareas te tocan y cuántas preguntas siguen abiertas. Al contestar, «Marcar leída» deja una para luego: sigue abierta, pero ya no destaca ni avisa.'},
    MOVIL?{en:'#ir',t:'«Me toca» te lleva a tu columna desde cualquier vista. En la «Lista», el nombre de la columna se queda fijo arriba mientras bajas.'}
      :{en:'#ir-mias',t:'«Me toca» te lleva a tu columna desde cualquier vista. En la «Lista», baja hasta ella sin salir.'},
    {en:MOVIL?'#mi-dia':'#abre-dia',t:'Cuántas pasaron a «Hecho» esta semana y los cambios de hoy, por quién: los tuyos aparte de los de cada bot. Si una sale de «Hecho», el tablero te avisa.'}]},
  {id:'lote-p-tarea',fecha:'2026-12-31',titulo:'En la tarea abierta',pasos:[
    {en:'#pa-aparcar',t:'«Aparcar» la pasa a «Aparcado» con un toque. Puedes decir por qué, y ahí mismo tienes «Deshacer».'},
    {en:'#pcopia-paso',t:'Copia solo el siguiente paso.'},
    {en:'#ptab-historial',t:'En «Historial», cada cambio de prioridad y cuántas veces se renovó la firma. Al lado, «↩» vuelve a la tarea que abriste antes.'}]},
  {id:'lote-p-caja',fecha:'2026-12-31',titulo:'Lo que dicen la caja y sus bots',pasos:[
    {en:'caja',t:'Marcas nuevas: el siguiente paso dice una fecha, queda una subtarea abierta o está en «IAs» sin que ningún bot la firmara. En «Hecho», también la hora.'},
    {en:MOVIL?'dedos':'turno',t:(MOVIL?'Mantén pulsada':'Pasa el ratón por')+' una caja con una pregunta: bajo el siguiente paso sale la opción recomendada, sin abrirla.'},
    {en:'#mi-dato',t:'Elige qué dato va en la franja de la caja: el de siempre, el proyecto, el bot o la prioridad. Solo en este navegador.'},
    {en:'#presencia-ias',t:'Toca el retrato de un bot, o su nombre en una tarea: sus tareas salen al lado, por columnas, y la cámara no se mueve. «Ver en el tablero» sí te lleva.'}]},
  {id:'copia-git',fecha:'2026-12-30',titulo:'Copia en un repositorio privado',pasos:[
    {en:'#abrir-ajustes',t:'En «Ajustes» ves si la copia a un repositorio privado está apagada, la última subida o el error. Se enciende solo en config.json de este PC. No lleva notas privadas ni fotos.'}]},
  {id:'lote-l',fecha:'2026-12-30',titulo:'Abre más ligero',pasos:[
    {en:'#abrir-ajustes',t:'«Ajustes», «Consumo» y las skins que no usas se cargan al abrirlos. Las miniaturas de las skins siguen a la vista.'}]},
  {id:'lote-k',fecha:'2026-12-30',titulo:'Si el PC no responde',pasos:[
    {en:'#abrir-ajustes',t:'Si el PC no responde, ves la última copia de las tareas y desde cuándo es. Los cambios quedan pendientes y salen solos al volver. Si la nota cambió allí, no se pisa.'},
    {en:'#abrir-ajustes',t:'En «Ajustes» puedes borrar la copia y la cola de este aparato. Las notas privadas no se guardan aquí.'}]},
  {id:'informe-errores',fecha:'2026-12-30',titulo:'Si algo falla, un informe',pasos:[
    {en:'#salud [data-informe]',t:'Copia los errores del tablero para dárselos a un bot. Debajo ves lo que se copia: dónde y cuándo falló, sin títulos, rutas de tu PC ni claves. No se envía nada.'}]},
  {id:'rendimiento',fecha:'2026-12-30',titulo:'Un tablero más ligero',pasos:[
    {en:'#rendimiento dl',t:'Cuánto tardó en abrirse, los dibujos por segundo y la calidad. Si tarda más de un segundo, sale antes una lista sencilla: toca una tarea y se abrirá en cuanto pueda.'},
    {en:'#rendimiento [data-ahorro]',t:'«Ahorro de batería»: sin animaciones ni sombras. Se sigue viendo quién trabaja, quién pregunta y qué te espera. Al apagarlo vuelve lo que tenías elegido.'},
    {en:'#rendimiento [data-calidad]',t:'Si el tablero va a tirones, baja solo la calidad, paso a paso. Enciende esto si la prefieres siempre completa.'}]},
  {id:'lote-h',fecha:'2026-12-30',titulo:'Preguntas, bots y el siguiente paso',pasos:[
    {en:'#abre-vista',t:'En «Vista»: «Siguiente pregunta» abre la más antigua, filtras por un bot, ordenas las IAs por la última firma y ves permanentes quietas y bots libres.'},
    {en:'#ptab-historial',t:'En «Historial» están los títulos de antes y cuántas veces volvió a «Me toca» esta semana, si el rastro lo dice.'},
    {en:'#pcopia-nota',t:'«Copiar nota» copia la nota de la tarea. La nota privada no va.'},
    {en:'#ppaso-txt',t:'El siguiente paso se lee arriba. Abajo la caja empieza vacía: escribe el paso nuevo. Vacía, no borra el de ahora. Para corregirlo, toca el de arriba o entra en «Editar».'}]},
  {id:'con-adjunto',fecha:'2026-12-30',titulo:'Lo que lleva algo adjunto',pasos:[
    {en:'#presumen .con-adjunto',t:'Un clip marca las tareas con una nota de voz u otra nota adjunta. Sale en la caja si le queda sitio, y siempre en su tarjeta de la «Lista» y aquí. Las imágenes no cuentan.'}]},
  {id:'mis-filtros',fecha:'2026-12-30',titulo:'Tus filtros, con nombre',pasos:[
    {en:'#mi-filtros',t:'Filtra o busca algo y guárdalo aquí con un nombre: hasta 12, los mismos en el PC y en el teléfono. Tocar uno lo pone en lugar de lo que haya.'}]},
  ...(MOVIL?[{id:'skins-vista',fecha:'2026-12-30',titulo:'Otra skin, en un toque',pasos:[
    {en:'#mi-skins',t:'En el teléfono, «Vista» tiene ahora las skins en una fila. Toca una y cambia al momento, sin cerrar «Vista». Es la misma elección que en «Ajustes».'}]}]:[]),
  {id:'por-proyecto',fecha:'2026-12-30',titulo:'Trabajar por proyecto',pasos:[
    {en:'#psubt [data-mismo]',t:'«+ Del mismo proyecto» crea una tarea que solo toma el proyecto de la abierta. Lo demás empieza vacío, y el proyecto se puede quitar ahí mismo.'},
    {en:'#proyectos',t:'En «Ajustes», cuántas tareas abiertas y hechas tiene cada proyecto. Toca uno y el tablero deja solo las suyas; «Quitar todo» vuelve a enseñarlas todas.'},
    {en:'#proyectos [data-protexto]',t:'«Copiar» se lleva las tareas de ese proyecto como texto, por columnas, para pegarlas donde quieras. Las archivadas no van. Si el navegador no deja copiar, baja un .txt.'}]},
  {id:'columnas-lista',fecha:'2026-12-30',titulo:'Tu «Lista», con tus columnas',pasos:[
    {en:'#mi-columnas',t:'En «Vista» eliges qué columnas salen en la «Lista» de este navegador. Los recuentos siguen contando todas, y en el 3D no cambia nada.'}]},
  {id:'poner-espera',fecha:'2026-12-30',titulo:'A «En espera», con un botón',pasos:[
    {en:'#pa-espera',t:'«En espera» mueve la tarea abierta sin arrastrarla. Te pregunta de quién depende, y ahí mismo tienes «Deshacer».'}]},
  ...(MOVIL?[{id:'paso-entero',fecha:'2026-12-30',titulo:'El siguiente paso, sin abrir',pasos:[
    {en:'dedos',t:'Mantén pulsada una caja y sale su siguiente paso entero. Se queda hasta que toques. Si mueves el dedo, la arrastras como siempre.'},
    {en:'#modo[role]',t:'En «Lista», el siguiente paso va en una línea bajo el título. Ahí también puedes mantener pulsada la tarjeta para leerlo entero.'}]}]:[]),
  {id:'edad-caja',fecha:'2026-12-30',titulo:'Cuándo se abrió y cuándo se cerró',pasos:[
    {en:'abierta',t:'En la caja, con un calendario pequeño, cuánto lleva abierta: hoy, la hora; después, los días. Es lo primero que se va si la caja está llena.'},
    {en:'hecho',t:'En «Hecho», el día en que la cerraste: «Hecho el martes» si fue esta semana, y la fecha si fue antes.'}]},
  ...(telefono()?[{id:'sesenta',fecha:'2026-12-30',titulo:'Con sesenta tareas, se lee',pasos:[
    {en:'#ir',t:'El tablero abre en una columna, con los títulos a tamaño de leer: la última que elegiste. Baja con el dedo; para ir a otra, su pestaña.'},
    {en:'#cam',t:'«Ver todo» enseña el tablero entero, y otro toque vuelve a tu columna. Ahora está aquí arriba, donde no tapa ninguna caja.'},
    {en:'#ias',t:'Cada IA, con sus tareas, hace cuánto escribió y hace cuánto leyó, sin palabras cortadas. Un toque deja solo las suyas.'},
    {en:'#mi-baraja',t:'Shuffle se ha mudado a «Vista»: sobre el tablero tapaba el nombre de una columna.'}]}]:[]),
  {id:'exe-windows',fecha:'2026-12-30',titulo:'El tablero, con su icono en Windows',pasos:[
    {en:'#abrir-ajustes',t:'En Windows, «Tablero3D.exe» abre el tablero sin ventana negra. En la bandeja puedes abrirlo, reiniciarlo, iniciar con Windows o salir.'}]},
  {id:'ias-historial',fecha:'2026-12-30',titulo:'Quién la tiene y qué cambió',pasos:[
    {en:'#ppasa',t:'En la tarea abierta, «Pasar a otra IA» elige quién la lleva. No abre ningún chat.'},
    {en:MOVIL?'#mi-dia':'#abre-dia',t:'En «Resumen del día»: cierres de la semana, quién cerró hoy, firmas por bot y cambios de columna.'},
    {en:'#ptab-historial',t:'En «Historial» ves el siguiente paso anterior y puedes deshacer solo ese cambio.'}]},
  {id:'avatares-caja',fecha:'2026-12-30',titulo:'Todos los bots de una tarea',pasos:[
    {en:'trabaja',t:'Si en una caja trabajan varios bots, cada uno tiene su avatar alrededor, y el título se lee. El ×2 o ×3 cuenta lo mismo. El nombre sale al señalar uno.'}]},
  {id:'caja-marcas',fecha:'2026-12-30',titulo:'Qué te toca y desde cuándo',pasos:[
    {en:'suelo',t:'En la caja ves la fecha, «Espera» en «Me toca», «Firma» de la última firma y «Por probar». El borde dice la prioridad.'},
    {en:'#abre-vista',t:'En «Vista» filtras preguntas de más de 24 h, ordenas «Me toca» por prioridad y ves lo que espera tu prueba.'}]},
  {id:'limpieza',fecha:'2026-12-30',titulo:'Limpieza del tablero',pasos:[
    {en:'#abre-vista',t:'En «Vista»: nunca firmadas, aparcadas más de una semana, sin proyecto, y «Hecho» de otros días. También reactivas las aparcadas de un proyecto.'}]},
  ...(MOVIL?[{id:'pestanas',fecha:'2026-12-30',titulo:'Todo al alcance del pulgar',pasos:[
    {en:'#ir',t:'Abajo, una pestaña por columna, con cuántas tareas tiene: te lleva a ella. El «?» avisa de una pregunta, la luz en «IAs», de que alguien trabaja. «+» crea una tarea.'},
    {en:'#ir',t:'En «Lista» se ve una columna cada vez: la de la pestaña que elijas. Este aparato recuerda la última.'},
    {en:'#ir',t:'Toca otra vez la pestaña en la que ya estás y su columna se abre a pantalla completa. Se cierra tirando hacia abajo, con ✕ o con el «atrás» del teléfono.'},
    {en:'#modo[role]',t:'En «Lista», desliza una tarjeta a la izquierda para aparcarla y a la derecha para devolverla a «Me toca». «Deshacer» sale al momento, y el motivo es opcional.'},
    {en:'#new',t:'«+» pide solo el título y el siguiente paso, con «Crear» siempre a la vista. La IA, las plantillas y las permanentes están en «Más opciones».'},
    {en:'#tocan',t:'«TÚ» con un número: las que te esperan. Cada toque te lleva a la siguiente, las preguntas primero.'},
    {en:'#cuentas-pop #verchats',t:'En la flecha de al lado están los demás recuentos, y ahora también «Chats».'}]}]:[]),
  {id:'enlaces-nota',fecha:'2026-12-30',titulo:'El PR, a un toque',pasos:[
    {en:'#penlaces',t:'Si la nota lleva la dirección de un PR o de un commit, aquí tienes su botón. Se abre en otra pestaña; el tablero no la visita por su cuenta.'}]},
  {id:'tocadas',fecha:'2026-12-30',titulo:'Lo que se movió hoy',pasos:[
    {en:'#mi-tocadas',t:'En «Vista», deja solo las tareas tocadas hoy, ayer o esta semana, por ti o por una IA. Se suma a los demás filtros.'}]},
  {id:'ficha-corta',fecha:'2026-12-30',titulo:'Tres líneas para mandar',pasos:[
    {en:'#pcopia-ficha',t:'Copia el título, el siguiente paso y quién la tiene, en texto normal. «Copiar índice» sigue al lado, para dárselo a una IA.'}]},
  {id:'presenta',fecha:'2026-12-30',titulo:'Solo el tablero',pasos:[
    {en:'#mi-presenta',t:'«Presentar» quita barras, avisos y sonido, y deja el tablero. Se sale con Esc o con la ✕ que asoma al tocar. En el PC, también con la tecla F.'}]},
  {id:'cartel',fecha:'2026-12-30',titulo:'Doble toque en una columna',pasos:[
    {en:'nombre',t:'Toca dos veces el nombre de una columna y la cámara se acerca a ella. Otras dos, y vuelves a donde estabas.'}]},
  {id:'frecuentes',fecha:'2026-12-30',titulo:'Tus respuestas frecuentes',pasos:[
    {en:'#ppreg .frec',t:'Guarda lo que contestas a menudo y escríbelo aquí con un toque. No se envía hasta que tú pulses «Enviar».'}]},
  {id:'foto-columna',fecha:'2026-12-30',titulo:'Foto de lo que te toca',pasos:[
    {en:telefono()?'#mi-foto':'#foto',t:'«Foto» ahora puede ser de todo el tablero o solo de «Me toca»: sale la columna entera, aunque no quepa en pantalla, y ninguna tarea de las demás.'}]},
  {id:'resalta',fecha:'2026-12-30',titulo:'Lo que buscas, marcado',pasos:[
    {en:'#q',t:'Escribe algo y verás la palabra marcada en los títulos que la llevan. Si una tarea sale sin marca, es que la lleva en su nota.'}]},
  {id:'comentario',fecha:'2026-12-30',titulo:'La opción, con un comentario',pasos:[
    {en:'#ppreg .coment',t:'Escribe aquí lo que quieras matizar y pulsa una opción: salen juntas. Si no escribes nada, la opción se envía sola, como siempre.'}]},
  {id:'capturas',fecha:'2026-12-30',titulo:'La última captura, a la vista',pasos:[
    {en:'caja',t:'Si una tarea lleva fotos adjuntas, la última sale en pequeño en su caja y en su tarjeta de la lista. Si taparía el título o un aviso, en la caja no sale.'}]},
  ...(MOVIL?[]:[{id:'junta',fecha:'2026-12-30',titulo:'El tablero y la lista, a la vez',pasos:[
    {en:'#mi-junta',t:'Enciéndelo y la lista se queda al lado del 3D, con los mismos filtros. La tarea que abras en uno se marca en el otro. Hace falta una ventana ancha.'}]}]),
  {id:'privada',fecha:'2026-12-30',titulo:'Una nota solo para ti',pasos:[
    {en:'#ppriv',t:'«Nota privada»: ábrela y escribe. No va en la nota de la tarea, en la búsqueda, en el ZIP ni en lo que reciben las IAs.'},
    {en:'#ppriv',t:'No es una caja fuerte: una IA con acceso a todo el disco podría abrir ese archivo. No pongas contraseñas.'}]},
  {id:'recordar',fecha:'2026-12-30',titulo:'Que una tarea vuelva a su hora',pasos:[
    {en:'#precordar',t:'«Recordar»: elige una hora. Al llegar, la tarea lleva un reloj, cuenta como «te toca» y te avisa. Si estaba aparcada o en espera, vuelve a «Me toca».'},
    {en:'#precordar',t:'Se queda ahí hasta que pulses «Visto». Con el tablero cerrado no hay aviso: te lo dice al abrirlo.'}]},
  {id:'silenciar',fecha:'2026-12-30',titulo:'Silencia solo una tarea',pasos:[
    {en:'#porg',t:'«Silenciar avisos»: esta tarea no suena, no saca avisos ni marca la pestaña. Sus preguntas siguen en «por responder» y en la cuenta.'}]},
  {id:'tallas',fecha:'2026-12-30',titulo:'S, M o L',pasos:[
    {en:'#porg',t:'Di cuánto crees que lleva: S, M o L. La letra sale en la caja y en la tarjeta. Es solo una marca: no cambia el orden ni la fecha.'},
    {en:'#mi-tallas',t:'En «Vista», deja solo las S para un rato corto, o solo las L.'}]},
  {id:'ambito',fecha:'2026-12-30',titulo:'Trabajo o personal',pasos:[
    {en:'#porg',t:'Marca la tarea como «Trabajo» o «Personal»: un maletín o una casa en su caja y en su tarjeta. Pulsa otra vez para quitarlo.'},
    {en:'#tocan',t:'En los recuentos, «de trabajo» y «personales» dejan solo las unas o las otras.'}]},
  {id:'proyectos',fecha:'2026-12-30',titulo:'Un color para cada proyecto',pasos:[
    {en:'#pproy',t:'Escribe el proyecto de la tarea o elige uno que ya uses. Su caja lleva una franja a la izquierda, siempre del mismo color, y su nombre se lee en la tarjeta.'},
    {en:'#q',t:'Busca el nombre de un proyecto y se quedan solo sus tareas. Nada se oculta por su cuenta.'}]},
  {id:'subtareas',fecha:'2026-12-30',titulo:'Parte una tarea en subtareas',pasos:[
    {en:'#psubt',t:'«+ Subtarea» crea una tarea ligada a esta. Aquí ves todas, con cómo van y cuántas están hechas, y desde cada una vuelves con un toque.'}]},
  {id:'favoritas',fecha:'2026-12-30',titulo:'Tus favoritas, con estrella',pasos:[
    {en:'#porg',t:'«☆ Favorita» le pone una estrella a la tarea, en su caja y en su tarjeta. También está en el resumen. No la mueve de sitio: para eso está «Fijar».'},
    {en:'#tocan',t:'En los recuentos sale «favoritas»: púlsalo y el tablero enseña solo esas.'}]},
  {id:'voz',fecha:'2026-12-30',titulo:'Apunta con la voz',pasos:[
    {en:'#pvoz',t:'Graba hasta 2 minutos, óyela y guárdala: queda en la nota de la tarea y se oye desde ahí, también en el PC. Una IA no puede oírla.'}]},
  {id:'consumo',fecha:'2026-12-29',titulo:'Cuánto Claude gasta cada tarjeta',pasos:[
    {en:'#abre-consumo',t:'«Consumo» ordena las tarjetas por tokens de Claude, de más a menos. Las sesiones se apuntan con «node consumo.js asociar».'}]},
  {id:'salud',fecha:'2026-12-29',titulo:'¿Está todo en marcha?',pasos:[
    {en:'#salud',t:'Aquí ves la versión y desde cuándo está encendido el tablero. «Comprobar» prueba si «tarea.js», con lo que firman tus IAs, responde. Solo lee.'}]},
  {id:'version-nueva',fecha:'2026-12-29',titulo:'Te avisa si se queda antiguo',pasos:[
    {en:'#nueva',t:'Esto es una muestra. Si el tablero se actualiza con esta pestaña abierta, sale esta franja. Nunca recarga sola, y si tienes algo a medias te lo dice.'}]},
  {id:'pasos-caja',fecha:'2026-12-29',titulo:'Marca pasos sin abrir la tarea',pasos:[
    {en:'pasos',t:'Toca el «3/5» de una caja y salen sus pasos ahí mismo. Marca uno y se guarda en la nota, con Deshacer. En la lista del móvil, igual.'}]},
  {id:'alto-contraste',fecha:'2026-12-29',titulo:'Todo más marcado',pasos:[
    {en:'#contraste',t:'Texto blanco, fondo negro y bordes claros, con la skin que tengas. Los colores de cada IA y de cada estado siguen diciendo lo mismo. Vale para este navegador.'}]},
  {id:'letra-columna',fecha:'2026-12-29',titulo:'La columna, con la letra a tu medida',pasos:[
    {en:'#letra',t:'Tres tamaños para la columna y, en un móvil, para la tarea abierta. Se agranda todo a la vez: la letra, los botones y los campos.'}]},
  {id:'teclas-cajas',fecha:'2026-12-29',titulo:'Las cajas, con el teclado',pasos:[
    {en:'#teclas',t:'Pulsa Intro en el tablero y muévete con las flechas de una caja a la de al lado. Intro la abre y Esc vuelve. Con Mayús, las flechas mueven el tablero.'}]},
  {id:'enlace-filtro',fecha:'2026-12-29',titulo:'Guarda o comparte un filtro',pasos:[
    {en:'#q',t:'Con algo filtrado o buscado, «Copiar enlace» da una dirección que abre el tablero así. Guárdala en tus marcadores o ábrela en otro de tus aparatos.'}]},
  {id:'copiar-titulo',fecha:'2026-12-29',titulo:'El título, en un toque',pasos:[
    {en:'#ptitulo',t:'Copia el título exacto de la tarea, sin comillas ni «.md», para pegarlo en «tarea.js» o en un mensaje.'}]},
  {id:'preguntas-extra',fecha:'2026-12-28',titulo:'Preguntas, aparcar y fotos',pasos:[
    {en:'#preg-por-ia',t:'Junto a las IAs ves cuántas preguntas abiertas tiene cada una. Un clic te lleva a esa IA. Las pospuestas no cuentan.'},
    {en:'#ppreg',t:'En una pregunta, «Posponer» la aparta un rato y debajo puedes contestar con tus palabras. Lo contestado queda en «Preguntas respondidas».'},
    {en:'#pfoto',t:'«Foto» abre la cámara o las fotos del móvil. El botón mide 44 px y, al subirla, ves la miniatura.'}]},
  {id:'ocultar-libres',fecha:'2026-12-28',titulo:'Deja solo a los que trabajan',pasos:[
    {en:'#mi-libres',t:'«Ocultar los libres» vacía el estanque: quedan los que trabajan, los que te preguntan y los que están en la lava. Se guarda en este aparato, y las cuentas no cambian.'}]},
  {id:'seguimiento',fecha:'2026-12-28',titulo:'Qué cambió, qué te toca y qué está parado',pasos:[
    {en:'#seg-visita',t:'Al volver, «Qué cambió» abre una ventana pequeña: qué se movió, qué preguntaron y qué se cerró. «Cerrar» la deja; «Aceptar» lo da por visto.'},
    {en:'#seg-cola',t:'«Cola sugerida» pone lo que te toca, la más antigua primero. «Bloqueos» junta lo que espera, según de quién depende.'},
    {en:'#seg-hoy',t:'«Solo lo mío de hoy» deja tu turno y lo de hoy. «Exportar lo que me toca» copia la lista; «.txt» la descarga.'},
    {en:'#plinea-tiempo',t:'En «Historial», la línea de tiempo de la tarea: creación, firmas, preguntas y cierre, con lo que la nota ya tiene.'}]},
  {id:'icono-permanente',fecha:'2026-12-28',titulo:'Las que vuelven llevan su moneda',pasos:[
    {en:'permanente',t:'Una tarea permanente lleva una moneda con ↻ en el borde de atrás: se distingue de las demás sin leerla.'}]},
  ...(telefono()?[]:[{id:'recuerda-vista',fecha:'2026-12-28',titulo:'El tablero se abre como lo dejaste',pasos:[
    {en:'suelo',t:'El zoom, el ángulo y el sitio en que dejas el tablero se guardan en este aparato, y al volver a abrirlo está igual.'},
    {en:'#cam',t:`«${MOVIL?'Ver todo':'Centrar'}» lo pone como al principio, y así se queda guardado.`}]}]),
  {id:'volver-vista',fecha:'2026-12-28',titulo:'Salta sin perder el sitio',pasos:[
    {en:MOVIL?'#ir':'#presencia-ias',t:(telefono()?'Al saltar a un bot o a una tarea sale arriba «Volver»':'Al saltar a un bot, a una zona o a una tarea sale abajo «Volver a mi vista»')+': te deja donde estabas antes del primer salto. Si mueves tú el tablero, se va.'}]},
  {id:'seguir-bot',fecha:'2026-12-28',titulo:'Acompaña a un bot hasta su caja',pasos:[
    {en:'#presencia-ias',t:`Cuando un bot vaya de camino, tócalo, o su retrato y «Ver en el tablero»: la cámara va con él hasta que llega. Se suelta en cuanto mueves el tablero${MOVIL?'':' o con Esc'}.`}]},
  {id:'mover-varias',fecha:'2026-12-28',titulo:'Mueve varias tareas de una vez',pasos:[
    {en:'#mi-seleccion',t:`Pulsa «Seleccionar» y toca las cajas que quieras.${MOVIL?'':' O elígelas con Ctrl o Cmd + clic.'} Abajo ves cuántas llevas. «Quitar selección»${MOVIL?'':' o Esc'} las suelta.`},
    {en:'suelo',t:`${MOVIL?'Mantén pulsada una y arrástrala':'Arrastra una'}: van todas, en su orden. Un solo «Deshacer» las devuelve. Antes de «Hecho» se pregunta una vez por todas.`}]},
  {id:'orden-a-mano',fecha:'2026-12-28',titulo:'Ordena cada columna a tu manera',pasos:[
    {en:'suelo',t:'Suelta una caja entre otras dos: se abre hueco y las demás se corren. El orden se guarda en este aparato. Las fijadas siguen delante y «Hecho» va por fecha.'},
    {en:'#psube',t:'También sin arrastrar: en «Editar», «Subir» y «Bajar» la cambian con la de al lado, también en la lista del móvil. «Deshacer» la devuelve a su sitio.'}]},
  {id:'tactil',fecha:'2026-12-28',titulo:'El tablero responde al tocarlo',pasos:[
    {en:'suelo',t:'Al pasar el ratón, la caja se alza y lleva un contorno. Al pulsarla se hunde un poco. Al arrastrarla ves la sombra, el hueco y el nombre de la zona donde va a caer.'},
    {en:'#paddg',t:'Al guardar, el botón enseña un ✓ y la caja destella. La respuesta elegida se marca mientras se envía. «Deshacer» enciende la caja y la devuelve si cambió de zona.'}]},
  {id:'presencia',fecha:'2026-12-28',titulo:'Quién trabaja ahora',pasos:[
    {en:'#presencia-n',t:'Arriba ves cuántos bots trabajan ahora. Púlsalo para dejar claras solo las cajas donde hay alguien. Otro clic lo quita.'},
    {en:'#presencia-ias',t:'Cada IA lleva su cuenta. Un clic filtra el tablero por ella. Los retratos son de quien trabaja: un clic enseña sus tareas.'},
    {en:'#presencia-sigue',t:'«Siguiente», o la tecla B, pasa de un bot activo al siguiente y centra la cámara en él.'}]},
  {id:'quien-trabaja',fecha:'2026-12-28',titulo:'Quién trabaja y qué acabas de hacer',pasos:[
    ...(MOVIL?[{en:telefono()?'#ir':'#modo',t:`${telefono()?'La luz en «IAs» dice que hay bots trabajando ahora mismo. ':''}En «Lista», cada tarjeta dice cuántos bots trabajan en ella y de qué IA. Al abrirla, arriba ves quiénes son.`}]
      :[{en:'#con-mapa',t:'En el minimapa, cada punto es un bot trabajando, del color de su IA, y cada zona dice cuántos tiene. Al abrir una tarea, arriba ves quiénes son.'},
        {en:'#legend',t:'Los tres estados de un avatar: trabaja, te pregunta o está libre. Encima saldrá lo último que hagas, con «Deshacer». Un aro fino marca la caja que acabas de tocar.'}]),
    {en:'#calma',t:'«Modo calma»: los bots libres se quedan quietos y saltan menos partículas. Quien trabaja se sigue moviendo.'}]},
  {id:'sonidos',fecha:'2026-12-28',titulo:'El tablero te contesta al oído',pasos:[
    {en:'#sonido',t:'Lo que haces suena muy bajito: abrir, soltar, guardar, deshacer, invocar. También una pregunta nueva y lo que no se pudo. Elige «Suave», «Arcade» o «Silencioso» y lo oyes.'},
    {en:'#silencio',t:`El altavoz está siempre arriba, también en la lista${MOVIL?'':', y la tecla M hace lo mismo'}. Al volver a ponerlo sigues con tu último perfil.`}]},
  {id:'enviar-indice',fecha:'2026-12-28',titulo:'Enviar el paso y copiar el índice',pasos:[
    {en:'#ppaso-guarda',t:'Escribe el siguiente paso, elige Claude, Cursor, Grok o un bot y pulsa «Enviar a …». Se guarda y se abre o continúa con esa IA. «Solo guardar» no abre nada.'},
    {en:'#pcopia-indice',t:'«Copiar índice» deja en el portapapeles el título, el turno, el paso y la ruta de la nota, listo para pegar en un chat.'},
    {en:'turno',t:'Sobre las cajas del tablero solo queda el «?» cuando una IA te pregunta. Lo que te toca sigue en el recuento de arriba.'}]},
  {id:'permanentes',fecha:'2026-12-28',titulo:'Tareas que vuelven',pasos:[
    {en:'#counts [data-f=perm]',t:'«Permanentes» junta las tareas que se repiten: el horario, cuándo toca y la racha. «Hecha esta vez» la deja lista para la siguiente, sin pasar a «Hecho».'},
    {en:'#phecha',t:'En «Resumen» ves el horario y marcas «Hecha esta vez». El registro completo está en «Historial». La programación se cambia en «Editar».'}]},
  {id:'ficha-limpia',fecha:'2026-12-28',titulo:'La tarea, más clara',pasos:[
    {en:'#ptab-resumen',t:'«Resumen» se lee sin formularios: de qué va, quién la ha trabajado, qué archivos tiene y la nota. «Historial» guarda los avances y las firmas.'},
    {en:'#peditar-tarea',t:'«Editar» abre zona, prioridad, fecha, etiquetas, archivos y la nota. Abajo, el compositor sirve para una nota, una foto o contestar a una IA.'}]},
  {id:'movimiento',fecha:'2026-12-28',titulo:'Se ve quién hace qué',pasos:[
    {en:'trabaja',t:'Quien va a una tarea deja un rastro de luz de su color. Si releva a otra IA, esa saluda y se va. Y cuando alguien para, su luz se apaga poco a poco.'},
    {en:'#animaciones',t:'Elige cuánto se mueve el tablero. En «Suaves» nada se desplaza ni salta: lo que cambia de sitio se funde. En «Quietas», todo cambia de golpe.'}]},
  {id:'te-toca',fecha:'2026-12-26',titulo:'Te toca a ti, de un vistazo',pasos:[
    MOVIL?{en:'#tocan',t:'«TÚ», arriba, te lleva a la siguiente tarea que te espera, las preguntas primero. En el tablero, el «?» marca la caja cuando una IA te pregunta.'}
      :{en:'turno',t:'El «?» marca la caja cuando una IA te pregunta. Lo que te toca sigue en el recuento de arriba. Abre la tarea y la primera línea te lleva a contestar.'}]},
  {id:'fotos-notas',fecha:'2026-12-26',titulo:'Fotos y notas en cada tarea',pasos:[
    {en:'#pmano',t:MOVIL?'Escribe en la tarea, empieza una nota en blanco o añade una foto del móvil. La foto se ve en la nota y se abre en grande.':'Escribe en la tarea, empieza una nota en blanco o añade una foto. También puedes pegarla o soltarla aquí. Se ve en la nota y se abre en grande.'},
    {en:'#paddg',t:'Escribe una línea y pulsa «Guardar». Ya no hace falta Intro. Los archivos se añaden en «Editar».'}]},
  {id:'playa',fecha:'2026-12-25',titulo:'Baja a la Playa',pasos:[
    {en:'#skins',t:'Una skin nueva: toallas a rayas, olas, una poza y un castillo de arena. Elige «Playa» y el tablero cambia al momento. Anochece con tu reloj. Pica la arena, el mar y el castillo.'}]},
  {id:'cyberpunk',fecha:'2026-12-25',titulo:'Sube a la azotea Cyberpunk',pasos:[
    {en:'#skins',t:'Una skin nueva: una azotea mojada de noche, neones, cajas como servidores y un koi de luz. Elige «Cyberpunk» y el tablero cambia al momento. Pica el suelo y el koi, y verás.'}]},
  {id:'mazmorra',fecha:'2026-12-25',titulo:'Baja a la Mazmorra',pasos:[
    {en:'#skins',t:'Una skin nueva: piedra, antorchas, pergaminos y pisos de gemas. Elige «Mazmorra» y el tablero cambia al momento. Hay un cofre que te mira: pícalo y verás.'}]},
  {id:'version',fecha:'2026-12-25',titulo:'El tablero dice qué versión es',pasos:[
    {en:'#version',t:'Esta es la que tienes. Lo que trae cada una está en CHANGELOG.md, con palabras sencillas.'}]},
  {id:'por-entregar',fecha:'2026-12-25',titulo:'Contesta a Cursor y a Grok desde el móvil',pasos:[
    MOVIL?{en:'#ppreg',t:'Lo que les contestes aquí se guarda y la pregunta se cierra. Lo recogen al volver a la tarea, o lo abres tú en tu PC. En la tarea ves si espera, quién lo recogió y cuándo.'}
      :{en:'#abre-bandeja',t:'Lo que contestes desde el móvil a una IA que solo se abre aquí espera en «Respuestas desde el móvil». Un clic lo abre en su chat; si la IA lo recoge antes, lo dice.'}]},
  {id:'hora',fecha:'2026-12-25',titulo:'En el tablero se hace de noche',pasos:[
    {en:'#hora',t:'Pradera amanece, atardece y anochece con el reloj de tu aparato. Si prefieres, déjala siempre de día o siempre de noche. En Synthwave solo cambian un poco el cielo y la luz.'}]},
  {id:'hecho-suena',fecha:'2026-12-25',titulo:'Terminar una tarea se celebra',pasos:[
    {en:'hecho',t:'Cuando pasas una tarea a «Hecho» suenan unas notas, distintas en cada skin. Solo si la cierras tú: si la cierra una IA, el tablero sigue callado.'}]},
  {id:'sonido',fecha:'2026-12-25',titulo:'El suelo suena',pasos:[
    {en:'#silencio',t:`Picar suena a lo que golpeas: hierba, tierra, piedra o agua, y a neón en Synthwave. Va bajito. Este altavoz lo quita y lo pone${MOVIL?'':', y la tecla M también'}.`}]},
  {id:'comparar',fecha:'2026-12-25',titulo:'Compara dos tareas',pasos:[
    {en:'#pcompara',t:'Elige otra tarea y las ves en paralelo: zona, fecha, quién la trabaja, progreso y el texto con lo distinto marcado. Solo se mira: no cambia nada en ninguna.'}]},
  {id:'dia',fecha:'2026-12-25',titulo:'El resumen del día',pasos:[
    {en:MOVIL?'#mi-dia':'#abre-dia',t:'Qué se cerró y se creó, quién trabajó en qué, qué se respondió y qué queda. Puedes ir a otros días, abrir cada tarea y copiarlo. Sale de tus notas, sin gastar IA.'}]},
  {id:'crean',fecha:'2026-12-25',titulo:'Tú decides qué IA crea tareas',pasos:[
    {en:'#crean',t:'Un interruptor por IA. La que apagues no puede crear tareas con «tarea.js»: tiene que pedírtelas. En las que ya hay sigue trabajando igual.'}]},
  ...(MOVIL?[]:[{id:'varias',fecha:'2026-12-25',titulo:'Llama a varias IAs a la vez',pasos:[
    {en:'#pinvoca',t:'«Varias…» te deja marcar a quién llamar. A los Claude con chat les llega ya; las demás salen con un clic cada una, y ves cómo ha quedado cada cual.'}]}]),
  {id:'espera',fecha:'2026-12-25',titulo:'Una tarea puede esperar a otra',pasos:[
    {en:'#pespera',t:'Escribe parte del nombre y elige a cuál espera. En la otra sale en «La esperan». Con la tarea abierta, unos hilos en el tablero van hasta las que espera.'},
    {en:'espera',t:'Esta cinta dice que espera a algo sin terminar. Cuando se hace lo último que faltaba, el tablero te avisa de que ya se puede empezar. No llama a ninguna IA.'}]},
  {id:'solo',fecha:'2026-12-25',titulo:'Enseñar el tablero sin miedo',pasos:[
    {en:'#solo-lectura',t:'«Solo lectura» quita todo lo que cambia algo: editar, mover, eliminar y escribir a una IA. Vale para este navegador, se recuerda y arriba tienes «Salir».'}]},
  {id:'papelera',fecha:'2026-12-25',titulo:'Eliminar una tarea, con papelera',pasos:[
    {en:'#pelimina',t:'Al final de cada tarea. Sale del tablero y va a la papelera con sus versiones. Ninguna IA se entera, y puedes deshacerlo.'},
    {en:'#eliminadas',t:'Aquí están las eliminadas: vuelven tal como eran. No se borra ninguna sola; para siempre solo si lo pides tú, y te pregunta antes.'}]},
  {id:'versiones',fecha:'2026-12-25',titulo:'Las versiones anteriores de una nota',pasos:[
    {en:'#pnotas',t:'Abre «Nota» y pulsa «Versiones»: cómo estaba antes de cada cambio, quién la dejó así y qué cambiaría si vuelves. Volver se puede deshacer. Se guardan desde hoy.'}]},
  {id:'copias',fecha:'2026-12-25',titulo:'El tablero guarda copias solo',pasos:[
    {en:'#copias',t:'Una copia de todas tus notas al abrirlo y, si algo cambia, otra cada hora. Quedan las 24 últimas y una por día de dos semanas. Aquí ves la última y en qué carpeta están.'}]},
  {id:'zip',fecha:'2026-12-25',titulo:'Todas tus notas, en un ZIP',pasos:[
    {en:'#respaldo',t:'Un clic y te bajas la carpeta de tareas entera, con las archivadas. Cada nota sale tal cual y el ZIP se abre con doble clic en Windows. También desde el móvil.'}]},
  {id:'app',fecha:'2026-12-25',titulo:'El tablero, con su propio icono',pasos:[
    {en:'#app',t:'Ponlo en la pantalla de inicio y se abre a pantalla completa, como una aplicación. Aquí tienes los pasos. Una vez instalado, aquí está el botón para recargarlo.'}]},
  {id:'lista',fecha:'2026-12-25',titulo:'Las tareas, en una lista',pasos:[
    {en:'#modo',t:'«Lista» enseña las mismas tareas en tarjetas, primero las que te preguntan, y contestas de un toque. Gasta menos batería. «3D» vuelve al tablero, y se recuerda.'}]},
  {id:'mapa',fecha:'2026-12-25',titulo:'Un mapa del tablero',pasos:[
    {en:'#mapa',t:'Las zonas y las cajas desde arriba, con lo que ves ahora en claro. Un clic te lleva a esa zona y arrastrar mueve la vista. En rojo, las que te preguntan. «Mapa» lo oculta.'}]},
  {id:'foto',fecha:'2026-12-25',titulo:'Foto del tablero',pasos:[
    {en:telefono()?'#mi-foto':'#foto',t:'Guarda el tablero como lo ves ahora, sin botones ni textos encima, en una imagen PNG. '+(MOVIL?'La puedes guardar o compartir desde aquí.':'Se queda en tu carpeta de descargas.')}]},
  {id:'plegar',fecha:'2026-12-25',titulo:'Todo el ancho para el tablero',pasos:[
    {en:'#pliega',t:'Este botón pliega la columna entera, y en el mismo sitio la devuelve. Plegada, vuelve sola mientras tengas una tarea abierta. Se recuerda.'}]},
  {id:'actividad',fecha:'2026-12-25',titulo:'Lo último de cada IA',pasos:[
    {en:'#ias [data-f=Claude]',t:'Debajo de cada IA: cuándo hizo algo por última vez y cuándo leyó la lista de tareas. La lectura sale cuando la IA pide la lista con su nombre: «lista Claude».'}]},
  {id:'creada',fecha:'2026-12-25',titulo:'Quién creó cada tarea',pasos:[
    {en:'#pcreada',t:'Aquí pone qué día se creó y quién: tú o una IA. Quién se apunta desde hoy; en las de antes sale solo el día.'}]},
  {id:'caduca',fecha:'2026-12-25',titulo:'Una firma a punto de caducar se ve',pasos:[
    {en:'caduca',t:'Una firma dura 4 h. En la última media hora sale en la caja un reloj amarillo junto al nombre de esa IA; si ya ha caducado, rojo.'},
    {en:'#pquien .pfirma:not([data-e=""])',t:'«Renovar» le da otras 4 h. «Liberar» deja que otra IA coja la tarea, que no se mueve de sitio. La IA no se entera de ninguna de las dos.'}]},
  {id:'cogida',fecha:'2026-12-25',titulo:'Cuánto lleva cada IA con la tarea',pasos:[
    {en:'#pquien .pfirma:not(:empty)',t:'Debajo de cada IA que ha firmado pone hace cuánto la cogió. Sigue contando con la columna abierta, y renovar la firma no lo pone a cero.'}]},
  {id:'historial',fecha:'2026-12-25',titulo:'Quién ha tenido cada tarea',pasos:[
    {en:'#pfirmas',t:'Ábrelo y verás qué IA la cogió, cuándo, y cómo acabó: la soltó, caducó o la liberaste tú. Empieza a apuntarse ahora; de antes solo sale lo que consta en la nota.'}]},
  {id:'enlace',fecha:'2026-12-25',titulo:'Un enlace directo a cada tarea',pasos:[
    {en:'#penlace',t:'Cópialo y pégalo donde quieras. Al abrirlo sale el tablero con esta tarea abierta y su caja en el centro. Vale en los aparatos que ya entran en este tablero.'}]},
  {id:'cerrar',fecha:'2026-12-25',titulo:'«Hecho» te pregunta si queda algo',pasos:[
    {en:'#pzone',t:'Si pasas a «Hecho» una tarea con casillas sin marcar, o con una IA trabajando en ella, te lo dice y te deja cancelar. También al arrastrar su caja. Si no queda nada, no pregunta.'}]},
  {id:'fuera',fecha:'2026-12-25',titulo:'Nada de otro se pisa sin que lo veas',pasos:[
    {en:'#pnext',t:'Si otro programa cambia la nota mientras escribes aquí, en «Editar» o en el nombre, sale una línea con lo nuevo. Tú eliges: quedarte con ello o «Guardar igual».'}]},
  {id:'rotas',fecha:'2026-12-25',titulo:'Te digo qué nota no se lee bien',pasos:[
    {en:'#norotas',t:'Esto es una muestra. Si una nota tiene la cabecera mal escrita sale aquí. Púlsalo y verás cuál es, en qué línea y qué le pasa. Las demás tareas siguen igual.'}]},
  {id:'conexion',fecha:'2026-12-25',titulo:'Sabrás si el servidor se cae',pasos:[
    {en:'#caida',t:'Esto es una muestra. Si el tablero deja de hablar con el servidor sale esta franja, con qué hacer, y se va sola al volver. Lo que estés escribiendo se queda.'}]},
  {id:'pasos',fecha:'2026-12-25',titulo:'Cuánto queda, en la caja',pasos:[
    {en:'pasos',t:'Si la nota tiene casillas, su caja dice cuántas van: 3/5, con una barra. Al marcar una en la nota cambia al momento, y con todas hechas sale ✓.'}]},
  {id:'sin-paso',fecha:'2026-12-25',titulo:'Encuentra las que no tienen siguiente paso',pasos:[
    {en:'#counts [data-f=vacia]',t:'Púlsalo y quedan solo las tareas en marcha sin nada apuntado en «Siguiente paso». Se suma a los demás filtros, como todos.'}]},
  {id:'avisos',fecha:'2026-12-25',titulo:'Te aviso si no estás mirando',pasos:[
    {en:'#avisos',t:MOVIL?'Con el tablero detrás, este navegador no puede avisarte. Cuando vuelves, una línea te dice qué preguntas han llegado.':'Enciéndelo y una pregunta nueva te llega como aviso del sistema, sin sonido y solo si no miras el tablero. Al pulsarlo se abre esa pregunta. El tablero tiene que seguir abierto.'}]},
  {id:'titulo',fecha:'2026-12-25',titulo:'El número, también en la pestaña',pasos:[
    {en:'#abre-bandeja',t:'Este mismo número sale en el título de la pestaña del navegador: «(4) Tablero 3D». Así lo ves con el tablero detrás. Sin preguntas, no hay número.'}]},
  {id:'bandeja',fecha:'2026-12-25',titulo:'Contesta a todas de una vez',pasos:[
    {en:'#abre-bandeja',t:'Aquí ves cuántas preguntas te esperan, también las de tareas ocultas y las de chats sin tarea. Púlsalo.'},
    {en:'#bandeja',t:'Salen todas juntas, primero la que más espera, con sus respuestas y su caja. Al contestar una, la siguiente queda a mano. El título abre su tarea.'}]},
  {id:'fijar',fecha:'2026-12-25',titulo:'Fija las importantes',pasos:[
    {en:'#pfija',t:'Una tarea fijada va la primera de su zona, sin cambiar de prioridad, y lleva una chincheta en su caja. También en «Hecho», y no se archiva con las viejas.'}]},
  {id:'pausa',fecha:'2026-12-25',titulo:'Oculta lo que está en pausa',pasos:[
    {en:'#mi-pausa',t:'Un interruptor quita «Aparcado» de la vista. Pon también en pausa una etiqueta, por ejemplo la de un proyecto, y sus tareas se ocultan con él.'},
    {en:'#abre-vista',t:'Mientras haya algo oculto, aquí al lado pone cuántas son. Un clic las devuelve. Si una te pregunta algo, se ve siempre.'}]},
  {id:'etiquetas',fecha:'2026-12-25',titulo:'Etiquetas',pasos:[
    {en:'#petis',t:'Ponle a una tarea las etiquetas que quieras: escribe y pulsa Intro, o elige una que ya uses. Salen en su caja y la búsqueda las lee.'},
    {en:'#mi-etiquetas',t:'Aquí filtras por ellas. Se suman entre sí y con los demás filtros: con dos puestas ves las tareas que llevan las dos.'}]},
  {id:'archivar',fecha:'2026-12-25',titulo:'Archiva lo que ya está hecho',pasos:[
    {en:'#parchiva',t:'Archivar saca del tablero una tarea hecha sin borrar nada. Si una IA vuelve a trabajar en ella, regresa sola.'},
    {en:'#mi-archivo',t:'En «Vista» archivas de una vez las cerradas hace más de 14 días, o los que pongas. Debajo está el archivo: abre, desarchiva o reabre. La búsqueda también mira ahí.'}]},
  {id:'por-cierre',fecha:'2026-12-25',titulo:'Lo último que cerraste, primero',pasos:[
    {en:'hecho',t:'«Hecho» va ahora por fecha de cierre, con la más reciente arriba. Al abrir una tarea hecha ves cuándo se cerró; en las de antes, la fecha es aproximada.'}]},
  {id:'duplicar',fecha:'2026-12-25',titulo:'Duplica una tarea',pasos:[
    {en:'#pduplica',t:'Duplicar copia el título, la nota, el siguiente paso y la prioridad, con los pasos sin marcar. La copia te toca a ti: ninguna IA la lleva ni la conoce hasta que tú quieras.'}]},
  {id:'renombrar',fecha:'2026-12-25',titulo:'Cambia el nombre de una tarea',pasos:[
    {en:'#prenombra',t:'Renombrar cambia el título sin crear otra tarea. Conserva su caja, su nota y sus chats, y una IA que la llame por el nombre de antes también la encuentra.'}]},
  {id:'reabrir',fecha:'2026-12-25',titulo:'Reabre lo que ya estaba hecho',pasos:[
    {en:'#preabre',t:'Una tarea hecha vuelve a estar activa con un clic, con quien la tenía y con todo lo suyo. No avisa a ninguna IA. «Deshacer» la devuelve a «Hecho».'}]},
  {id:'plantillas',fecha:'2026-12-25',titulo:'Empieza con la tarea ya escrita',pasos:[
    {en:'#new',t:`Al crear una tarea, ${MOVIL?'abre «Más opciones» y ':''}pulsa «Revisar PR» o «Arreglar bug»: rellenan el título y un siguiente paso listo para una IA. Lo que ya hayas escrito no se toca.`}]},
  {id:'teclas',fecha:'2026-12-25',titulo:'Dos teclas para ir más rápido',pasos:[
    {en:'#teclas',t:'En el tablero, N abre una tarea nueva y P te lleva a la siguiente que te pregunta, una tras otra. No saltan mientras escribes.'}]},
  {id:'te-tocan',fecha:'2026-12-25',titulo:'Lo que te toca, siempre a la vista',pasos:[
    {en:'#tocan',t:`Cuántas tareas esperan algo de ti. El número no se mueve aunque filtres o deslices los demás. Púlsalo para ${MOVIL?'ir a la siguiente':'verlas'}.`}]},
  {id:'copiar',fecha:'2026-12-25',titulo:'Copia el siguiente paso',pasos:[
    {en:'#pcopia',t:'Un toque copia el siguiente paso entero, tal como está escrito debajo, para pegarlo donde quieras.'}]},
  {id:'buscar',fecha:'2026-12-25',titulo:'Busca también dentro de las notas',pasos:[
    {en:'#q',t:'La búsqueda mira ahora todo el texto de la nota, además del título, el siguiente paso, a quién le toca y los chats. Da igual si escribes las tildes o no.'}]},
  {id:'filtros',fecha:'2026-12-25',titulo:'Junta filtros',pasos:[
    {en:'#ias',t:'Pulsa varios filtros y se suman: «te tocan» más Claude enseña solo las tuyas con Claude. Cada IA cuenta ahora todas sus tareas y en cuántas trabaja. «Quitar todo» los apaga.'}]},
  {id:'ancho',fecha:'2026-12-25',titulo:'La columna, tan ancha como quieras',pasos:[
    {en:'#borde',t:'Arrastra este borde y la columna crece hasta media pantalla, para leer con sitio. Este navegador lo recuerda. Con doble clic vuelve a su ancho de siempre.'}]},
  {id:'puente',fecha:'2026-12-24',titulo:'Un Grok al mando de Claude',pasos:[
    {en:'puente',t:'Un Grok que dirige a Claude arde en dos colores: naranja por Claude, morado por Grok. Si trabaja solo, sigue como siempre. Se apaga cuando suelta la tarea.'}]},
  {id:'shuffle',fecha:'2026-12-24',titulo:'Cada IA, con el avatar que quieras',pasos:[
    {en:telefono()?'#mi-baraja':'#shuffle',t:'Shuffle cambia de golpe el avatar de todas las IAs, al azar y casi sin repetir. ¿Te gustaba más lo de antes? «Deshacer» lo devuelve.'},
    {en:'#pquien .cara',t:'Pulsa su retrato para elegir el avatar de una sola IA. A las que están en «Libres», púlsalas en el tablero y elige «Cambiar avatar».'}]},
  {id:'cerca',fecha:'2026-12-24',titulo:'En el móvil, a un toque',pasos:[
    {en:'#ir',t:'Un toque te acerca a esa columna, con las tareas grandes. «TÚ», arriba, salta a la siguiente que te espera. «Ver todo» vuelve al tablero entero.'},
    {en:'dedos',t:'Toca la tarea, su avatar o justo al lado, rápido o despacio, y se abre. Para moverla, mantenla pulsada. Un dedo mueve el tablero y dos lo acercan.'},
    {en:'#ppreg',t:'Su pregunta sale arriba. A un chat de Claude le llega tu respuesta en segundos; lo que solo se puede hacer en tu PC, te lo dice.'}]},
  {id:'picar',fecha:'2026-12-24',titulo:'Pica el suelo',pasos:[
    {en:'suelo',t:'Haz clic, o toca, en cualquier hueco: saltan tierra y hierba, o píxeles en Synthwave. Otro golpe en el mismo sitio cava más hondo. El suelo se cierra solo.'}]},
  {id:'clasicos',fecha:'2026-12-24',titulo:'Vuelven los nueve clásicos',pasos:[
    {en:'#clasicos',t:'Kosmo, Glup, Rombo y los otros seis dibujos de antes, ahora en 3D y con su propio gesto. Tus chats conservan su avatar; para verlos ya, desmarca los que quieras cambiar.'}]},
  {id:'movil',fecha:'2026-12-24',titulo:'Tu tablero, también en el móvil',pasos:[
    {en:'#movil',t:'Puedes abrir el tablero en tu iPhone por tu red privada de Tailscale, sin pasar por internet. Aquí ves si está encendido; el README explica cómo encenderlo.'}]},
  {id:'neon',fecha:'2026-12-24',titulo:'Diez avatares de neón',pasos:[
    {en:'#neon',t:'Diez cuerpos nuevos con luces del color de su IA. Los chats que ya tienen avatar lo conservan; para verlos ya, desmarca los que quieras cambiar.'}]},
  {id:'un-clic',fecha:'2026-12-24',titulo:'Contesta con un solo clic',pasos:[
    {en:'#ppreg',t:'Si una IA te pregunta algo, sale aquí. Pulsa una respuesta y se envía al momento, sin Intro. En verde, la que recomienda la IA. Si prefieres otra, escríbela debajo.'}]},
  {id:'visor',fecha:'2026-12-24',titulo:'Lee sin salir del tablero',pasos:[
    {en:'#pfranja+#prefs',t:'Aquí están los archivos, PRs y tickets que cita la nota. Pulsa uno para leerlo aquí mismo, o añade otro escribiendo su ruta debajo.'},
    {en:'#visor',t:'Cada cosa se abre en su pestaña, y con «+» sumas otra. La columna sigue a la vista: contesta mientras lees.'},
    {en:'#vmin',t:'Minimizar guarda las pestañas y te devuelve al tablero; Escape hace lo mismo. «Cerrar» las olvida.'}]},
  {id:'pregunta',fecha:'2026-12-24',titulo:'Elige con quién hablas',pasos:[
    {en:'#ppreg .para',t:'Aquí eliges a quién escribes. El botón de enviar cambia según lo que pasará: enviar el mensaje, abrir Grok con el texto escrito o abrir un chat nuevo.'},
    {en:'#pquien',t:'Cada IA ocupa una fila: pulsa en ella para ver lo demás, o en ↗ para abrir su chat. Asignar una IA ya no abre ni envía nada.'},
    {en:'#pinvoca',t:'Esto sí despierta a una IA: le pasa la tarea en su chat o en uno nuevo. «Grok (Coordinador)» la recibe y elige qué bot la lleva.'}]},
  {id:'lado',fecha:'2026-12-23',titulo:'La columna, al lado que quieras',pasos:[
    {en:'#lado',t:'Elige si la columna de tareas y chats va a la izquierda o a la derecha. Cambia al momento y este navegador lo recuerda.'}]},
  {id:'columna',fecha:'2026-12-23',titulo:'La tarea, ordenada',pasos:[
    {en:'#psitio',t:'Al abrir una tarea, arriba está dónde va: zona, prioridad y fecha. La zona ya dice a quién le toca; si es otra persona, escribes su nombre justo debajo.'},
    {en:'#pquien',t:'Todos los que la trabajan, en una sola lista y con el principal primero. Al final, «Añadir o cambiar» suma otra IA o pone una en lugar de la principal.'},
    {en:'#pnotas',t:'La nota está plegada: ábrela aquí o pulsa «Ampliar». Sus líneas con fecha salen solo en «Avances».'}]},
  {id:'ias',fecha:'2026-12-23',titulo:'La columna de las IAs',pasos:[
    {en:'ias',t:'La columna del centro es ahora de todas tus IAs: aquí está lo que le toca a Claude, a Cursor o a Grok. Si arrastras aquí una tarea, sigue con la IA que ya tenía.'}]},
  {id:'skins',fecha:'2026-12-23',titulo:'Elige el mundo de tu tablero',pasos:[
    {en:'#skins',t:'Tu tablero estrena Pradera: césped, tierra y bloques de piedra. Si prefieres neón y atardecer, pulsa Synthwave. Cambia al momento y se queda así.'}]},
  {id:'elenco',fecha:'2026-12-23',titulo:'Diez avatares nuevos',pasos:[
    {en:'trabaja',t:'Cada chat sale ahora con un cuerpo propio y lo conserva: caballero, samurái, polilla… El color sigue diciendo qué IA es.'},
    {en:'#avatares',t:'Aquí eliges cuáles pueden salir. Si quitas uno, quien lo llevaba cambia a otro. Siempre queda al menos uno.'}]},
  {id:'lava',fecha:'2026-12-23',titulo:'La fosa de mantenimiento',pasos:[
    {en:'lava',t:'Si el tablero no puede leer una IA, sus avatares caen en esta lava y arriba sale su nombre. Un clic te dice qué falla y te lleva a Ajustes. Con todo conectado, está fría.'}]},
  {id:'a-pie',fecha:'2026-12-23',titulo:'Los avatares van a su tarea',pasos:[
    {en:'libres',t:'Cuando una IA empieza una tarea, su avatar sale de aquí y va a pie hasta la caja. Al terminar, vuelve.'},
    {en:'libres',t:'Si uno trabaja y ninguna tarea lo nombra, está de pie en el borde, con su luz. Señálalo y te dice cómo sumarlo a su tarea.'},
    {en:'#animaciones',t:'Aquí eliges cuánto se mueve el tablero. Si no lo tocas, sigue lo que diga tu sistema.'}]},
  {id:'ayudantes',fecha:'2026-12-23',titulo:'Cada IA, con su avatar',pasos:[
    {en:'trabaja',t:'Si una IA trabaja en una tarea, la caja brilla de su color y allí está su avatar: naranja Claude, azul Cursor, morado Grok. Si te pregunta, levanta el brazo.'},
    {en:'libres',t:'Cuando para, espera aquí mientras su tarea siga abierta. Si pasa una semana sin moverse, se va.'}]},
  {id:'ajustes',fecha:'2026-12-23',titulo:'Ajustes',pasos:[
    {en:'#abrir-ajustes',t:'Aquí están ahora las actualizaciones y la conexión con cada IA.'},
    {en:'#actualizaciones',t:'«Buscar» solo mira si hay algo nuevo. «Actualizar» sigue gris hasta que lo encuentra; entonces lo trae y recarga el tablero.'},
    {en:'#conexiones',t:'Cada IA dice si está conectada. Si falla, te explica por qué y, si sirve, te da un texto para que firme aquí su trabajo.'}]},
  {id:'libres',fecha:'2026-12-23',titulo:'El estanque de los libres',pasos:[
    {en:'libres',t:'Aquí esperan los bots sin trabajo. Un clic en uno dice su nombre; cuando empieza una tarea, va a su caja.'}]},
  {id:'duende',fecha:'2026-12-23',titulo:'Un bot con su propia figura',pasos:[
    {en:'duende',t:'El duende verde es de un bot concreto. Si trabaja, lleva las gafas puestas y su matraz burbujea.'}]},
];
const $=s=>document.querySelector(s),lim=(x,a,b)=>Math.max(a,Math.min(b,x));
document.head.insertAdjacentHTML('beforeend',`<style>
#tour{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border-radius:0;background:none;overflow:hidden}#tour::backdrop{background:none}
#tour .foco{position:absolute;border-radius:12px;box-shadow:0 0 0 2px var(--rose),0 0 0 200vmax var(--velo);pointer-events:none}
#tour .carta{position:absolute;width:min(340px,calc(100% - 24px));background:var(--slab);border-radius:12px;padding:15px 17px;box-shadow:0 12px 32px #0009}
#tour h2{font-size:19px;margin:0 0 6px}#tour p{margin:0 0 13px}#tour .row{align-items:center}#tour small{flex:1;color:var(--mute);font-size:13px}
</style>`);

// hay(en) dice si ese sitio existe ahora; prepara(en) lo deja a la vista; sitio(en) da su rectángulo en pantalla; recuerda() devuelve cómo volver a como estaba
export function crearNovedades({store,aMedias,ajustes,hay,prepara,sitio,recuerda}){
  const d=$('#tour'),boton=$('#nov'),suma=(k,l)=>store.set(k,[...new Set([...store.get(k,[]),...l])]);
  // Una entrada sale entera o espera: sin una tarea, por ejemplo, no hay dónde enseñar su columna
  const entera=n=>n.pasos.every(p=>hay(p.en)),nuevas=()=>{const v=store.get('novedades',[]);return NOVEDADES.filter(n=>!v.includes(n.id)&&entera(n))};
  // La primera vez en un móvil sale solo lo suyo, no todo lo que el tablero ha estrenado antes
  if(MOVIL&&!store.get('novedades',null))store.set('novedades',NOVEDADES.filter(n=>n.id!=='cerca').map(n=>n.id));
  let pasos=[],vistas=[],i=0,reloj=0,volver;
  const cuenta=()=>{const n=nuevas().length;boton.hidden=!n;boton.textContent=`Novedades · ${n}`};
  function coloca(){
    const en=pasos[i].en;if(en[0]==='#')$(en)?.scrollIntoView({block:'nearest'}); // la ventana puede crecer después de abrirse
    const r=sitio(en),f=d.querySelector('.foco'),c=d.querySelector('.carta'),W=innerWidth,H=innerHeight,w=c.offsetWidth,h=c.offsetHeight,m=7;let x=(W-w)/2,y=(H-h)/2;
    if(r?.width>0){const a=lim(r.left-m,3,W-3),b=lim(r.top-m,3,H-3),z=lim(r.right+m,3,W-3),q=lim(r.bottom+m,3,H-3);Object.assign(f.style,{left:a+'px',top:b+'px',width:z-a+'px',height:q-b+'px'});
      x=(a+z-w)/2;if(q+14+h<H)y=q+14;else if(b-14-h>0)y=b-14-h;else{y=(b+q-h)/2;x=z+14+w<W?z+14:a-14-w>0?a-14-w:x;if(x===(a+z-w)/2)y=H-h-12}
    }else Object.assign(f.style,{left:W/2+'px',top:'-99px',width:0,height:0});
    c.style.left=lim(x,12,W-w-12)+'px';c.style.top=lim(y,12,H-h-12)+'px';
  }
  async function ir(n){
    i=n;const p=pasos[i],fin=i===pasos.length-1,dentro=ajustes.tiene(p.en);d.close();
    if(dentro)await ajustes.abrir();else ajustes.cerrar();prepara(p.en);
    d.innerHTML=`<div class="foco"></div><div class="carta" role="status"><h2></h2><p></p><div class="row"><small>${i+1} de ${pasos.length}</small>${fin?'':'<button data-a="fin">Saltar</button>'}${i?'<button data-a="-1" aria-label="Anterior">←</button>':''}<button class="main" data-a="1">${fin?'Listo':'Siguiente →'}</button></div></div>`;
    d.querySelector('h2').textContent=p.titulo;d.querySelector('p').textContent=p.t;d.showModal();d.querySelector('.main').focus();coloca();
  }
  const mueve=n=>{const a=i+n;if(a>=pasos.length)fin();else if(a>=0)ir(a)};
  function fin(){clearInterval(reloj);d.close();ajustes.cerrar();suma('novedades',vistas);cuenta();volver()}
  function ver(todas){const l=todas?NOVEDADES:nuevas();if(!l.length)return;vistas=l.filter(entera).map(n=>n.id);pasos=l.flatMap(n=>n.pasos.filter(p=>hay(p.en)).map(p=>({...p,titulo:n.titulo})));volver=recuerda();ir(0);clearInterval(reloj);reloj=setInterval(coloca,120)} // la cámara y las cajas se mueven
  d.onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(a)a==='fin'?fin():mueve(+a)};
  d.oncancel=e=>{e.preventDefault();fin()};
  d.onkeydown=e=>{const n={ArrowRight:1,ArrowLeft:-1}[e.key];if(n){e.preventDefault();if(n<0||i<pasos.length-1)mueve(n)}};
  boton.onclick=()=>ver();
  // Sale solo una vez por novedad, y nunca encima de otra ventana, un arrastre o un texto a medias
  function alAbrir(){cuenta();const l=nuevas().map(n=>n.id),ya=store.get('novedades-ofrecidas',[]);if(l.every(x=>ya.includes(x)))return;
    setTimeout(()=>{if(aMedias()||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;suma('novedades-ofrecidas',nuevas().map(n=>n.id));ver()},1200)}
  // Se quita de en medio sin darlo por visto
  function para(){if(!d.open)return;clearInterval(reloj);d.close();volver();cuenta()}
  return{ver,alAbrir,cuenta,para};
}
