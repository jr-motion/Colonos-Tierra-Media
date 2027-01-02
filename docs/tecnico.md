# Técnico

## La Guerra del Anillo · Fase 3 · 02-01-2027

Los campos opcionales wall y metro de st.b[v] viajan en la instantánea JSON. Su ausencia en partidas anteriores equivale a ciudad normal. No se duplica el propietario ni se acumulan PV en el guardado. cityOptions decide coste, titular, rango, destinos y permiso tanto para el panel como para la IA y apply. wallSites limita la compra y handLimit se consulta después de march. Al cambiar una insignia, sync reemplaza solo el grupo añadido. Se comparte geometría por radio, facción y complemento, con un material de colores por vértice, una llamada adicional por muralla y otra por título, sin luces ni bucles nuevos en el tablero.

La prueba node tests/murallas.cjs verifica las cinco siluetas y la reutilización de geometrías con las tres ramas. Cada muralla añade de 3096 a 4720 triángulos. La metrópolis añade de 2336 a 3748. El atributo surface codifica dos coordenadas locales y el acabado por triángulo. MeshStandardMaterial comparte una textura RGBA procedural de 256 × 256 con mipmaps, creada al compilar la primera pieza. Los cuatro canales contienen juntas de piedra, veta, tejas y pátina. El shader de Three r147 modula la rugosidad, el metal, los esmaltes y la luz de las aspilleras sin añadir focos. Verificadas las 15 combinaciones y los controles de galería en Chromium a 400 × 820, además de una partida de prueba con cuatro ciudades.

Ejecutar node tests/fortalezas.cjs y node tests/guerra.cjs 900 --paired. Para la referencia, copiar este último test a 06fd247 y ejecutarlo allí. Para la tercera columna cambiar solo 14 y 10 por 15 y 11 en target en una copia de la fase 3. Semillas 7101 + 7919 × índice, mismas configuraciones iniciales y secuencias divergentes tras las decisiones. Tres y cuatro jugadores, tablero base, Lindon y Umbar con combinaciones de Aliados y Presagios. Comprobación de 19 cartas por tipo tras cada acción y serialización cada 53. Ningún bloqueo. También 300 de control sin Guerra.

| Medida en 900 partidas por columna | #30 | III 10/14 | III 11/15 |
|---|---:|---:|---:|
| Turnos totales | 83373 | 81177 | 85659 |
| Media en turnos | 92,64 | 90,20 | 95,18 |
| Asaltos | 5579 | 5437 | 5742 |
| Ciudades perdidas | 3300 | 3259 | 3382 |
| Murallas construidas | 0 | 4137 | 4620 |
| Partidas con metrópolis | 0 | 616 | 687 |
| Partidas con nivel V | 0 | 116 | 179 |
| Traspasos | 0 | 43 | 67 |
| Ganador con algún título al final | 0 | 510 | 580 |

En #30 hubo 637 compras de III. Con los costes elegidos hubo 1916 de III, 974 de IV y 123 de V. De las de IV, 458 fueron de Comercio, 302 de Consejo y 214 de Saber. Victorias por participación en fase 3 con 10/14 PV, Gondor 176/629, Rohan 156/634, Elfos 197/630, Erebor 191/625 e Isengard 180/632. Ningún asiento para Mordor.

Se mantienen 10/14. Con 11/15 hay más disputas pero también más cierres definitivos y victorias de titulares. En la variante elegida el ganador tiene un título en 510 de las 616 partidas donde aparece alguno. Puede conquistarlo en su acción ganadora. Esta asociación no mide causalidad. Vigilar el peso de Comercio y el menor rendimiento de Rohan. Son turnos de IA, no minutos ni mediciones de Safari.

## Mercancías · 02-01-2027

En 300 partidas con el reparto actual, Mordor ocupó cero asientos y hubo 1.878 asaltos. Las 300 terminaron, con 93,36 turnos de media.

El motor distingue RES (materias) y handTypes(st) (mano negociable). restoreCities inicializa las partidas de guerra de la fase 1 al continuar. Cada reino guarda levels y el turno studied. Las transacciones pasan por apply. La IA reserva la victoria inmediata, atiende la guarnición y después invierte según su plan y facción. El botón bCities abre el panel sin exigir ciudad. La compra se valida con cityOptions. La guía guarda tm-war-guide-3 al pulsar Entendido y se puede consultar desde configuración, pausa, Guardianes y Mejoras.

Ejecutar node tests/mercancias.cjs y node tests/asalto.cjs. La tabla corresponde al reparto histórico con seis reinos. Para reproducirla, ejecutar node tests/guerra.cjs 1500 --paired --historical aquí y copiar ese mismo test a una copia de 6ae7420 para ejecutarlo allí con ambos parámetros. El reparto actual se prueba con node tests/guerra.cjs 300 --paired. Misma semilla inicial por índice, asientos y mapas, tiradas posteriores divergentes. Tres y cuatro jugadores, base, Lindon y Umbar con combinaciones de Aliados y Presagios. Control de 19 cartas por tipo, recarga cada 53 acciones y límite de 6.000 acciones.

| Métrica | #29 | Fase 2 |
|---|---:|---:|
| Turnos totales | 131288 | 141391 |
| Asaltos | 8751 | 9500 |
| Ciudades perdidas | 5369 | 5542 |
| PV de Defensor | 3312 | 3724 |
| Victorias de Gondor / 873 | 242 | 262 |
| Rohan / 866 | 243 | 229 |
| Mordor / 872 | 289 | 285 |
| Elfos / 875 | 236 | 245 |
| Enanos / 886 | 258 | 243 |
| Isengard / 878 | 232 | 236 |

Sin bloqueos. Comercio, Consejo y Saber alcanzaron nivel I en 3972, 3754 y 4026 ocasiones y III en 282, 478 y 348. Hubo 4503 activaciones con moneda y 8900 estudios. Los usos tienen costes y frecuencias distintas. La muestra mide turnos de IA, no minutos reales ni la ventaja causal de elegir una rama.

## Guerra del Anillo · 01-01-2027

Activar en Jugar contra la máquina. El escudo bajo el menú muestra el dado y la marcha. Abre Guardianes, permite dar órdenes tras la tirada y ofrece Ver marcha. La vista vuelve al tablero con el botón homónimo. El dado se presenta en el escudo al aterrizar los dos dados físicos. El motor conserva en st.war la etapa, el último dado, las batallas, el resultado y las unidades, puntos y ciudad elegida de cada reino. Los guardados sin ese campo siguen en la variante anterior.

Pruebas con Node desde la raíz. Ejecutar node tests/asalto.cjs, node tests/guerra.cjs 1200 y node tests/guerra.cjs 600 control. Semilla 7101, tres y cuatro jugadores, mapas equilibrados alternando Clásico, Lindon y Umbar, con y sin Aliados y Presagios. Se serializa cada 53 acciones y se comprueba la conservación de 19 materias por tipo y los saldos no negativos tras cada jugada.

Con guerra, 1.200 finales, 105.348 turnos, 7.074 asaltos, 2.572 premios y 4.468 ciudades degradadas. Victorias sobre participaciones de Gondor 194/700, Rohan 195/667, Mordor 214/705, Elfos 188/709, Enanos 201/714 e Isengard 208/705. El control terminó 600 partidas en 42.302 turnos. La duración media sube de 70,5 a 87,8 turnos. Son muestras descriptivas con sorteos de tablero y asientos, no parejas idénticas.

El navegador sin WebGL permitió verificar a 400 × 820 el panel, reclutar y activar con renderizador simulado. Se comprobó por separado la construcción de geometrías, etapas y liberación en los tres mapas. Falta prueba de GPU y tacto en iPhone.

## Presagios en partida · 30-12-2026

En `index.html`, abrir Jugar contra la máquina, activar Mazo de Presagios y elegir el mapa. La colocación inicial queda fuera del calendario. La carta se descubre antes de tirar en las rondas 4, 7, 10 y sucesivas. El reverso bajo el menú abre la información antes del primer robo. El libro y los ensayos de las fases anteriores siguen disponibles por separado.

- `js/presagios-partida.js` traduce las consultas de `Rules.buildQuote`, `Rules.afford` y `Augurios.available` a elecciones. `Rules.apply` valida y resuelve cada acción. Los intercambios muestran `Rules.rate` por materia.
- `js/app.js` consume el evento presagio que entrega `Scene3D.playEvents`. La secuencia compartida de `js/mazo.js` cambia clima y audio al mostrar el anverso a los 1.200 ms, o inmediatamente al saltar. La presentación nunca extrae cartas ni liquida recompensas. Se precarga una cara en la ronda anterior cuando queda orden conocido.
- La partida sin mazo omite la descarga dinámica del visor, su CSS y el motor de clima. Con mazo se instala el clima antes del precalentado, incluidos los dados. La tormenta comparte el emisor de rayos costero. Se mantiene la cámara del tablero, el enfoque y la adaptación de la resolución. `releaseClimate` retira partículas y haces, libera materiales de temporada y recupera sombreadores, uniformes, luz, niebla y oleaje antes de reutilizar la escena.
- `js/sfx.js` usa dos bandas de ruido filtrado con modulaciones independientes y transiciones progresivas. Pausa, pestaña oculta, fin de partida y silencio detienen los canales. No se crean pistas por carta.
- El campo `st` del guardado conserva mazo, orden, ronda, ambiente, carta, vencimiento, usos, bonificaciones pendientes, negociación y fases obligatorias. El campo opcional `session` guarda la memoria de turno de la IA, nieve y humedad, selección de construcción y navegación, pago, Fiesta y descarte parcial. Los registros antiguos sin sesión o sin mazo siguen siendo válidos. Al continuar, la escena toma el contador de eventos guardado. Una revelación interrumpida vuelve al tablero con el resultado ya aplicado.

### Verificación de fase 5

`node tests/partida-presagios.cjs 100` ejecuta 100 partidas por cada combinación de tres mapas, Aliados y Presagios, mitad a tres y mitad a cuatro. Las 1.200 partidas llegaron a victoria. Hubo 392.318 acciones y 70.305 restauraciones JSON, incluidas ofertas, descartes, robo y mithril. Se verificaron 19 unidades por materia, manos y banco no negativos tras cada acción, las 14 cartas y los siete climas. Hubo 221 Fiestas y 33 traslados de barcos. El simulador falla si el motor rechaza una acción de la IA. La prueba incluye el formato de guardado del controlador.

`node tests/presagios.cjs` prueba Three y los modelos reales con salida gráfica simulada. Incluye la entrada, los siete ambientes, los catorce giros, salto, movimiento reducido, pausa, restauración de la cubierta, liberación y vuelta sin clima en cuatro escenarios. `node tests/sonido.cjs` verifica canales, silencio y pausa con un contexto simulado. Se repitieron también `augurios.cjs`, `ia-presagios.cjs`, `aliados.cjs`, `umbar.cjs`, `lindon.cjs`, `mithril.cjs`, `dados.cjs`, `bruma.cjs`, `velo.cjs`, `despertar.cjs`, `mar.cjs`, `victoria.cjs`, `precarga.cjs`, `caminos.cjs vendor/three.min.js` y `horizonte.cjs vendor/three.min.js` en la carpeta de pruebas desde la raíz.

En Chromium y Playwright se comprobó la configuración y, con la escena sustituida en una prueba temporal, el HUD a 400 × 820 y 768 × 1024, la elección de Erebor, el intercambio de la Fiesta, los costes, la consulta, la revelación y el guardado local. El navegador remoto no pudo crear el contexto WebGL. Quedan por validar la composición completa, la tasa de fotogramas, la memoria y la escucha en dispositivos Apple. La prueba temporal no forma parte del sitio ni de la partida.

## Presagios · Decisión y pruebas (30-12-2026)

La partida normal sigue sin activar el mazo. Para probarlo por separado, abrir `estrategia.html?carta=umbar` con los mismos identificadores del libro. El selector crea una posición aislada y pide la decisión a `AI.act`. Aplica una acción por ejemplo, sin bucle de partida, reloj, red ni guardados. Para cosechas, Valinor y minas se puede comparar la puntuación de una ubicación mediante `AI.vertexScore`. Es una preferencia interna, no puntos de victoria. La vista carga una ilustración cada vez y no necesita WebGL.

En `js/ai.js`, `effect` consulta el presagio vigente de ese reino y `remaining` descuenta un turno ya pasado si se está valorando una oferta ajena. `payment` obtiene los costes opcionales de `Rules.buildQuote`. Los tramos gratuitos se resuelven en su fase. Las decisiones no simulan rondas futuras en el móvil. Los perfiles y la relación diplomática siguen en el cálculo de las ofertas. La prueba de una intersección ganadora no copia los mazos futuros.

- `node tests/augurios.cjs` prueba las reglas originales.
- `node tests/ia-presagios.cjs` recorre 36 situaciones por reino y cuatro partidas en las que consultar las próximas cartas lanza una excepción.
- `node tests/incidencia.cjs 3 301226` vuelve a probar 360 partidas por mapa. Ejecutar sin variables, con `ALIADOS=1`, añadiendo `LINDON=1` y después `UMBAR=1`. Repetidas las cuatro variantes de la fase 3. Cualquier rechazo del motor interrumpe la prueba.
- `node tests/equilibrio.cjs 24 301226 > resultados.json` ejecuta la [comparativa](equilibrio-presagios.md). El proceso principal suma contadores enteros de hasta ocho trabajadores de Node. Los trabajadores y las repeticiones de control solo existen en pruebas. La semilla y las combinaciones no dependen de la planificación del sistema. Los nombres de los escenarios incluyen el tamaño de mesa. `off` es el control y `on` incluye Presagios.
- Vista de ensayo comprobada en Chromium a 400 × 820. La sesión remota no pudo crear el contexto WebGL de la entrada normal. Pendiente de rendimiento real en Safari.

La entrada normal y el ensayo usan `ai.js?v=presagios4b`. En `vertexScore` se reduce a la mitad la prima de puerto de los Elfos cuando `st.lindon` está activo, incluida la variante de Umbar. Se prueba el incremento de puntuación de un puerto genérico en los seis reinos, los cuatro escenarios y ambas modalidades, tanto al colocar como al expandirse. En fase 5 cargar `augurios.js` al integrar el selector de Presagios.

## Presagios · Motor y libro (30-12-2026)

`augurios.html?carta=mordor` permite revisar ejemplos de los 14 títulos. Probar rondas avanza un calendario independiente sin dados ni decisiones. El enlace 3D abre la maqueta de la fase 2. Ninguna de las dos vistas toca guardados. Se mantiene la entrada normal del juego.

Cargar `js/rules.js` y `js/augurios.js` antes de llamar a `Rules.newGame(seats,{presagios:true})`. El estado plano conserva orden, ronda, clima, última carta, efecto, caducidad, usos y extras pendientes de mithril. El fin de turno al volver al asiento cero genera el evento presagio cuando corresponde. Consultar `Rules.buildQuote(st,p,kind,option)` y pasar la opción en `a.presagio` (rohan, erebor, ents o la clave del recurso de escolta). Fiesta usa `{t:'fiesta',get:['brick','wood']}`. Para Rohan, omitir la opción paga el coste habitual y preserva el uso. La opción `rohan` cuesta madera, arcilla y dos lanas. Valle se aplica por `Rules.rate` solo al mejorar un cambio 4:1 a 3:1. Las demás reglas son automáticas. En la fase 3 la aplicación y la IA no activaban esta opción.

Pruebas con Node

- `node tests/augurios.cjs` comprueba caducidad, dos tamaños de mesa, catorce reglas, banco, costes, mithril, Aliados y barcos.
- `node tests/presagios.cjs` comprueba la maqueta en cuatro escenarios con salida simulada.
- `node tests/reinos.js 3 301226` y `node tests/incidencia.cjs 3 301226` ejecutan 360 partidas por configuración. Repetir con entorno vacío, ALIADOS=1, añadiendo LINDON=1 y finalmente también UMBAR=1. Se comprueban bloqueos y 19 cartas por materia.
- De 1.440 partidas por versión, la fracción de apariciones con algún reino afectado pasó de 185/666 a 270/664 en Mordor y de 133/657 a 331/658 en Orcos. Valinor movió al Nazgûl en 584/600 apariciones finales. La semilla fija no garantiza trayectorias idénticas tras decisiones diferentes.
- En fase 3 el ensayo de incidencia cerraba el turno cuando la IA antigua solicita una construcción sin indicar escolta (240 veces en la primera tanda y 227 en la segunda). No usa las opciones manuales de Fiesta, Forjas ni Ents. Es una medición de activaciones, no de equilibrio competitivo. El adaptador solo se carga desde el ensayo.
- Tras ajustar Rohan y Valle se verificaron los siete ejemplos en navegador, se repitieron 360 partidas clásicas de control con resultados idénticos y otras 1.440 con el mazo activo. El adaptador cerró 233 turnos por falta de escolta (81 en clásico, 91 con Aliados, 31 en Lindon y 30 en Umbar). La fase 4 retira este adaptador y comprueba el pago alternativo de Rohan.

## Presagios · Visor de cartas (30-12-2026)

Abrir `presagios.html`, elegir por título o flechas y pulsar Revelar. La selección inicial es Caradhras sobre primavera. Se pueden combinar parámetros como `?mapa=umbar&clima=otono&carta=belegaer`. Los controles inferiores siguen cambiando el ambiente directamente. Si falla el arranque 3D, se indica la limitación y se puede revisar el mazo sin clima.

`js/mazo.js` y `mazo.css` se cargan solo en la maqueta. Se decodifican el anverso seleccionado, el reverso y el marco antes de abrir el diálogo. La animación usa Web Animations, perspectiva CSS y el tiempo del fundido como reloj. A los 1200 ms del giro se llama al mismo selector de clima que usan los controles. El diálogo se cierra a los 4100 ms y la transición ambiental continúa en escena. Con movimiento reducido, el clima empieza de inmediato y el fundido dura 2500 ms. Al ocultar la página se pausan las animaciones. Tocar o pulsar Escape cierra la vista y elimina las partículas.

`node tests/presagios.cjs` prueba las catorce selecciones en cuatro escenarios con reloj y salida gráfica simulados. Comprueba el clima antes y después del giro, los saltos, la limpieza, el movimiento reducido y el estado de la partida. Los catorce encuadres se han revisado en navegador a 400 × 820 y 768 × 1024 sin WebGL. Juanlu validó en iPhone el funcionamiento, el diseño y la animación el 30-12-2026. Queda la prueba en iPad.

## Presagios · Ensayo visual (29-12-2026)

El uniforme `overview` combina distancia (3,8 a 11 unidades) y elevación de la cámara con interpolación suave. Modula la máscara del terreno por tipo de loseta y conserva más nieve en superficies elevadas. La opacidad de los copos baja de 0,98 a 0,50. El depósito, el deshielo y la lluvia son independientes de la cámara. `tests/presagios.cjs` comprueba encuadres cercano, general, cenital e intermedio sin perder acumulación.

Para probar los depósitos desde cero, abrir `presagios.html?plano=comarca&clima=invierno` o sustituir `invierno` por `tormenta`. El plano Comarca acerca la cámara al prado central del ensayo. La pinza permite acercarse hasta 1,12 unidades.

El vector `surface` conserva la nieve y el agua durante las transiciones. A pleno invierno el depósito crece 0,105 por segundo de simulación. A plena tormenta la humedad crece 0,25 por segundo. El deshielo aporta agua y el calor acelera el secado. La máscara combina inclinación, altura y dos escalas de ruido del velo. El sombreado desplaza suavemente los vértices sin editar los búferes de terreno. El acabado mojado modifica rugosidad, albedo, reflejos rasantes y ondas. El relieve procedural recibe estos cambios, con las fichas y los GLB fuera de la máscara.

Se calculan alturas en una cuadrícula local de 32 × 32 por geometría y nivel de detalle al montar la escena. Parte del lote de lluvia lleva dos alturas de contacto. La misma instancia pasa de gota a salpicadura en el punto de impacto. Las ondulaciones pequeñas del material son procedurales. Las gotas lejanas son atmosféricas. No hay colisión individual con las miniaturas. La prueba de Presagios comprueba la cubierta, la continuidad del depósito, el secado y el plano cercano en los cuatro escenarios.

Abrir `presagios.html` en la vista privada. Acepta `?mapa=umbar&clima=tormenta`. Los escenarios son `clasico`, `aliados`, `lindon` y `umbar`. Los dos marítimos incluyen Aliados y muestran islas ya descubiertas. Cambiar de escenario recarga la página conservando el ambiente. Cambiar de ambiente mantiene la escena y la cámara.

`js/presagios.js` construye una muestra con `Rules.newGame` y `Scene3D.build`. El gancho opcional `climate` instala `js/clima.js` antes del precalentado. La prueba monta una sola escena por página y omite el contexto adicional de los dados. El juego normal no carga estos dos scripts. Antes de integrar el motor en partidas sucesivas habrá que restaurar materiales, luces y oleaje y liberar las geometrías del clima al salir.

La transición dura 3,6 s de simulación. Usa siete pesos con interpolación suave desde la mezcla actual. No recompila al seleccionar. Las superficies conservan el shader del Ojo y ambos niveles de detalle. Las olas y los cascos comparten reloj y amplitud. Cielo y agua reutilizan el ruido periódico de la bruma. Las partículas usan un lote de hasta 2.688 instancias en móvil, reducido a 1.680 a escala 1×. Los cuatro haces comparten una malla. Con movimiento reducido el fundido dura 0,55 s y se desactivan partículas, descargas y truenos.

`node tests/presagios.cjs` monta los cuatro escenarios a 400 × 820 con Three, GLB y controles reales, texturas y salida simuladas. Verifica los siete ambientes, interrupción del fundido, cámara, trueno, movimiento reducido y estado inalterado. También se probaron los cinco programas gráficos en Mesa GLES con renders parciales a 400 × 820 y los controles por separado a 400 × 820 y 768 × 1024. Chrome remoto no pudo crear el contexto WebGL. Queda validar la composición completa y el rendimiento en Safari.

Regresión de reglas con `node tests/reinos.js 3 291226` en clásico, con `ALIADOS=1`, con `ALIADOS=1 LINDON=1` y con `ALIADOS=1 LINDON=1 UMBAR=1`. Las 1.440 partidas terminaron con 19 unidades por materia entre manos y banco. No hay reglas de clima en estas simulaciones.

## Maniobras de flota (28-12-2026)

fleetTargets obtiene los orígenes y destinos de Rules.moves y Rules.legalShips. El toque elige el marcador más cercano en pantalla dentro de 26 px. Los aros reutilizan geometrías y materiales. tests/umbar.cjs comprueba los cinco fondeaderos contra todas las ubicaciones de barcos comerciales, etiquetas y tramos marítimos de ambos mapas, así como las fases de selección y el ensayo.

## Arranque con mithril (28-12-2026)

La precarga de boot excluye mithril, cuya geometría se carga con GLTFLoader al crear el tablero. El generador de terrenos solo tiene centros para las seis regiones base. Ejecutar node tests/precarga.cjs antes de publicar para preparar los nueve trabajos reales, incluidos los niveles de detalle.

## El paso de Umbar (28-12-2026)

Rules.graph selecciona la geometría según navigation y channel. Las partidas anteriores conservan sus identificadores. En Umbar se guardan la carta de exploración (charted), el bloqueo (pirate), los barcos nuevos y el turno del último traslado. La niebla usa seis grupos y dos vectores de tres valores compartidos por agua y fondo. Se prueba el escenario con UMBAR=1 LINDON=1 VOCES=1 node tests/reinos.js 3 281226. Repetir con ALIADOS=1. En conjunto, 720 partidas terminadas. node tests/umbar.cjs evalúa maniobras, descubrimiento, robo, carga del GLB y ensayo sin guardado.

## Aliados sobre el tablero (28-12-2026)

La confirmación anticipa la descarga del modelo. presentAlly deja activo el bucle del tablero y captura el toque en una capa transparente. El visor avisa tras el primer dibujo. Solo se aceptan mensajes de su ventana y origen. El cierre es único incluso con error o salto. Ensayo con ?aliados=1 sin guardado, con fondo alternativo cuando falta WebGL. Ejecutar node tests/aliados.cjs.

## Mithril en Lindon (28-12-2026)

Rules.target(st) diferencia los guardados antiguos de los nuevos mediante st.mithril. La fase mithril guarda en st.claims los asientos que deben elegir. Rules.waiting devuelve el primero, aunque no sea su turno. Se resuelve tras la producción normal y termina si se agota el banco. La escena carga assets/models/mithril.glb solo bajo demanda, comparte geometría y usa montañas con halo si falla la descarga.

Ejecutar node tests/mithril.cjs y las demás pruebas .cjs. Con node tests/reinos.js 3 281226, VOCES=1 y las cuatro combinaciones de LINDON y ALIADOS se completaron 1.440 partidas. De 720 en Lindon, 157 ganadores acabaron sin colonia, 527 con una y 36 con dos. Esta distribución describe a la IA y no mide una ventaja causal.

## Color y tormenta de Lindon (28-12-2026)

El mar y el lecho usan la misma función de color `silverMist`. El lecho mezcla el velo tras el ajuste ACES y la niebla de escena, convertido al espacio de salida, para evitar el matiz verdoso. Se mantiene la máscara de descubrimiento.

`stormStep` recibe el tiempo de simulación. La descarga reutiliza una textura de 192 × 192 detrás de la corona. Se inhibe durante la entrada, la victoria, el movimiento reducido y cuando la torre se oculta. El primer destello difuso llega a los 1,4 segundos y el primer rayo a los 5. Dos planos aditivos reutilizan una textura de 128 × 128 derivada de la bruma y se iluminan con 210 ms de desfase. El reloj reserva espacio para que cada pareja se apague antes de cambiar de posición. Las descargas alternan intensidad cada 6 a 10 segundos. En las fuertes, a los 720 ms se solicita `thunder` a los efectos Web Audio, con tres capas de ruido filtrado. `node tests/velo.cjs` prueba el retardo, la reutilización, el modo clásico y el movimiento reducido.

## Bruma ambiental de Lindon (28-12-2026)

En `js/scene.js`, `setSeaMist` sigue a la selección de tablero. El mar y el cielo comparten una textura periódica de 128 × 128 creada al entrar en Lindon. El agua interpola hacia el mismo cielo en coordenadas de pantalla antes de desvanecerse. La profundidad limita el velo cerca de las playas. El reloj se detiene en pausa y el movimiento reducido fija el viento. Se reutilizan los planos de humo de la torre. El descubrimiento de las islas sigue en `js/bruma.js`.

`node tests/velo.cjs vendor/three.min.js` comprueba la reutilización de textura y planos, el contraluz, el movimiento reducido y el regreso al clásico. Pasaron las siete pruebas de escena y las 360 simulaciones con Lindon y Aliados. Se verificó la compilación y el enlace del cielo y del agua en Mesa GLES, incluida la introducción. Queda la revisión visual en Safari.

## Exploración de Lindon (28-12-2026)

Las partidas nuevas del escenario incluyen `st.exploration`. `Rules.exploration(st,id)` devuelve 0, 1 o 2 a partir de los tramos guardados en `st.r`. El estado 2 es también el valor para mapas antiguos. `Rules.hidden(st,hi)` protege la selección del Nazgûl, la evaluación de la IA y los efectos de producción. El evento `discover` solo se emite la primera vez por isla.

El lecho de Lindon incluye un relieve neutro fijo bajo las tapas de las losetas, calculado a partir del contorno sin leer los recursos. Ambos lados de la costa comparten `shoreMask`, el viento y el reloj. El valor de `cover` por isla pasa de 1 (silueta) a 0,5 (orilla visible) y a 0 (terreno descubierto). La textura RG en WebGL 2 o luminancia y alfa en WebGL 1 aporta dos distancias para atenuar la espuma y los bajos. El clásico conserva su textura de un canal.

`js/bruma.js` controla la apertura en 0,88 y 1,8 segundos. Los objetos con información de juego permanecen ocultos hasta la segunda etapa. En la llegada se funden por filas con copias temporales de sus materiales, sin desplazar el grupo. Al terminar o salir se restauran los originales y se liberan las copias. `js/rebano.js` acompasa el rebaño al fundido. La pausa detiene la transición y el movimiento reducido salta al estado final.

`node tests/mar.cjs` comprueba ambas siluetas y la profundidad. Se revisó el render parcial de agua y relieve con Mesa GLES a 400 × 820. Queda la escena completa en Safari.

`?lindon=1` permite completar dos travesías y fundar dos colonias con recursos de ensayo. No accede al guardado. `?lindon=jugar` abre la configuración local con el escenario seleccionado. `node tests/bruma.cjs` prueba ambas órdenes de llegada, las ocho rutas, la compatibilidad con partidas anteriores, la IA, el bloqueo y la apertura de la costa. Las pruebas de escena usan Three sin salida WebGL.

## Dados en pantalla (28-12-2026)

`js/scene.js` prepara una cámara ortográfica y una capa transparente reutilizable. Se dibuja solo con dados visibles desde el bucle de la escena. El lienzo ignora los toques y respeta las áreas seguras. Se solicita suavizado nativo al crear el contexto. La escala máxima es 2× en calidad normal y 1× en reducida, con un presupuesto de 1,6 millones de píxeles. La malla compartida usa 20 segmentos por eje. Si falla el segundo contexto se usa el principal tras limpiar la profundidad, en ese caso el HUD queda por encima. La pausa local detiene el reloj compartido. Al salir se limpia la capa.

`physicsWorld` mantiene la gravedad −30, 14 iteraciones y el paso de 1/120 s. El suelo conserva fricción 0,32 y restitución 0,34. Los contactos entre dados y con las paredes usan 0,15 y 0,5. `containDie` limita la proyección según la rotación y el radio de las esquinas para compensar penetraciones de un paso sin alterar el cálculo físico.

`node tests/dados.cjs` usa las copias del juego de Three y Cannon con salida gráfica simulada. Comprueba los 36 pares en seis tamaños, los vértices proyectados, los cambios de orientación y la entrega única del resultado. Para repetir tiradas sin guardar, abrir `?dados=1` y pulsar «Tirar dados». Validar también en Safari con una partida real.

## Lindon (27-12-2026)

`Rules.graph(st)` selecciona la geometría por estado. Sin `st.lindon` se usa el tablero anterior. Los índices 0–18 son comunes, 19–21 y 22–24 forman las dos islas. Cada travesía aporta un vértice marítimo y dos aristas consecutivas. Las aristas de mar usan `st.r` y la marca `sea` distingue tipos. La bonificación se deriva de las construcciones al cargar. La IA elige cruces abiertos hacia islas nuevas, da prioridad a completar los empezados y separa el cálculo de caminos de tierra.

La escena recalcula el fondo y la textura de profundidad al cambiar de modalidad, libera los anteriores y conserva el material del océano. Se usan puntos instanciados, previsualización dorada y el modelo compartido del barco. Los dados siguen confinados a la isla central.

Pruebas con `node tests/lindon.cjs` y `LINDON=1 VOCES=1 node tests/reinos.js 3 271226`. Repetir con `ALIADOS=1` y sin Lindon. Las cuatro combinaciones cubren 1.440 partidas. Se comprueban acciones, fin de partida y 19 unidades por recurso entre banco y manos. El ensayo a 400 × 820 con renderizador simulado verificó el menú, dos confirmaciones, fundación, recuperación de barcos y puntos y vuelta al tablero clásico. Tras ajustar las distancias se comprobaron por proyección las dos orientaciones y cuatro tamaños. Queda validar WebGL y rendimiento reales en Safari.

## Maqueta de victoria (26-12-2026)

`frameFinale` sitúa la corona en coordenadas de cámara a 31 unidades durante la segunda mitad de la transición. `EYE_O` sigue fijo. Al salir, `endFinale` recupera la transformación de la torre y retira la clase `maqueta`. La máscara CSS toma como referencia la proyección del centro del tablero. El filtro llega a 5 px en calidad normal y 2 px en ligero. No interviene en la vista 2D ni con movimiento reducido.

## Plano cercano y haz del Ojo (23-12-2026)

- El vértice del mar baja hasta un 0,4 % de la altura de pantalla en los extremos. La corrección crece entre los radios 9 y 16. El centro del horizonte, la costa y la proyección de las piezas se mantienen.
- `focusBackground` ajusta la máscara de `#stage.enfoque::after` en función del horizonte calculado y de la distancia de cámara. Usa `backdrop-filter` con un máximo de 2,4 px o 1,1 px en ligero. Es una aproximación por altura de pantalla. Se desactiva en la entrada, al apuntar, en la vista general y en la victoria.
- `receiveGaze` extiende el material de Three r147 en `project_vertex` y `encodings_fragment`. El uniforme compartido `uGaze` contiene el centro XZ, el radio inverso y la intensidad. `uShade` corresponde a cada loseta. Al mover al Nazgûl se borra la sombra anterior. El mar comparte el perfil ámbar. El cono usa la longitud de la cuerda en la sección oblicua para suavizar los dos bordes.
- `tests/horizonte.cjs` comprueba activación, calidad ligera, modo de apuntar, luz compartida y sombra única. Se probaron la entrada completa y el salto en Three con renderizador de prueba, los materiales y el cono en GLES, y el filtro en Playwright a 400 × 820 sobre un fotograma de prueba. Falta validar en Safari con WebGL.

## Contraluz y celebración (23-12-2026)

Los materiales transparentes se ordenan explícitamente con `renderOrder`. El mar (1) es opaco en aguas profundas y se funde con el cielo entre los radios 23 y 46. Se dibujan después los tres velos rojos (2), la corona (3), la niebla frontal (4) y el haz (5). El cielo usa un plano de pantalla al fondo, sin escribir profundidad. La superficie del agua es un disco de anillos con caída parabólica a partir de 6,4 unidades. Su eje de altura local es Z. `approach` guarda la inclinación añadida entre 9,5 y 4,5 unidades de distancia para deshacerla al alejar. La selección permanece en las coordenadas del tablero.

`startFinale` conserva la cámara, el objetivo y el estado de los controles. `seaView` ejecuta la transición de 1,42 segundos con el reloj de la escena y calcula el horizonte por tangencia. El cielo y el agua leen las mismas dos luces que anima `Victoria`. Esta aproximación combina la posición proyectada de los cohetes y las dos corrientes del agua en el shader existente. Los cuatro cohetes comparten un solo objeto `THREE.Points`. Al acabar la última salva o cerrar la ventana se retiran sus buffers y luces. `endFinale` restaura los controles y la cámara.

El ensayo silencioso `?final=isengard` simula una partida de tres máquinas en memoria y asigna el emblema solicitado al vencedor. Admite los seis identificadores de facción. Se puede volver al tablero y repetir. Si falla el arranque 3D, abre el selector 2D. Con movimiento reducido se omiten la inclinación automática, el viaje de cámara y los fuegos.

`showOver` monta el resultado y llama a `Victoria.celebrate` una vez por apertura. `js/victoria.js` lee el medallón de 128 × 128 en Canvas 2D y separa el motivo del fondo según su color. Si cambia un escudo, comprobar los umbrales de `silhouette` con `?victoria=rohan`. El ensayo es silencioso y no inicia una partida. Cada estallido usa hasta 880 puntos del símbolo (440 en ligero), más las chispas exteriores. El lienzo se libera al terminar y el bucle se detiene si se cierra la ventana. Si falla la lectura, se usa la imagen fija.

Pruebas con `node tests/victoria.cjs`, `node tests/reinos.js 3 231226` (360 partidas) y `tests/caminos.cjs` con Three r147. En Chrome a 400 × 820 se revisaron las seis siluetas, la configuración, Ajustes, Reglas, el aviso de turno y un resultado simulado. WebGL estaba desactivado. Para el HUD se sustituyó el renderizador en pruebas y se verificó el orden de los objetos de la escena. En el ensayo de la vista final se probaron «Ver tablero» y «Repetir victoria» con el renderizador de prueba. `node tests/horizonte.cjs /ruta/a/three.min.js` verifica la superficie plana, el zoom, las dos luces, los límites de partículas y la restauración de cámara. Se comprobaron los shaders del cielo, el agua y las partículas en GLES fuera del navegador con una representación simplificada del terreno. Queda validar la escena completa y la fluidez en Safari de iPhone.

## Selector, corona y audio (22-12-2026)

- `prepareKingdoms` decodifica las doce caras y el marco durante la carga. Si al abrir faltan imágenes, espera como máximo 800 ms. Inserta ambas caras juntas o mantiene el texto. `partida.css` oculta la portada y anula el fundido solo para la configuración local.
- `crownMesh` genera una malla de 1664 triángulos. La altura local controla el fundido hacia el horizonte. Doce velos rodean la cima. `Despertar.irisFrame` comparte una textura para la entrada y la partida, también al continuar. `receiveGaze` dibuja el aro de luz en la superficie. La intensidad responde al estado del arrastre y a la distancia a la región válida más próxima.
- `Sfx.session` gestiona el ambiente al entrar en partida, pausar, volver a la portada y ocultar la página. Web Audio programa un compás de seis pulsos por vez.
- `node tests/sonido.cjs` comprueba la lógica con dobles de audio. La mezcla de los tres impactos simultáneos, el vuelo y la música también se renderizó con OfflineAudioContext. El selector a 400 × 820 se midió al abrir y en los dos fotogramas siguientes. La corona se renderizó por separado en GLES. Queda la revisión del conjunto en iPhone.

## Entrada en partida (21-12-2026)

`js/despertar.js` contiene la secuencia de seis segundos y su música. `Scene3D.build` recibe el estado de la partida. `Despertar.create` anima sus hexágonos, barcos, números y destino del Nazgûl. Solo `js/ensayo.js`, cargado desde `despertar.html`, define un reparto fijo y controles de reproducción.

Tras preparar los materiales se dibuja dos veces el primer plano con el tiempo detenido. La música se sintetiza una vez y usa el volumen de `Sfx`. Al terminar o tocar la pantalla, `finishIntro` dibuja el estado final, libera las copias temporales del relieve y del molino y devuelve el control a la partida. Continuar y «Reducir movimiento» omiten la secuencia. Durante la entrada online se conserva el último estado recibido para aplicarlo al abrir la interfaz.

La entrada reutiliza `dibujarOjoAtlas` de `js/mirada.js` en una textura de 192 × 128. Actualiza el iris cuando cambia la mirada o transcurren 1/24 s con la cima en plano. La secuencia dirige el cono desde la pupila y fija su destino en Minas Morgul a los 4,52 s. Al terminar, el control habitual del haz permite volver a apuntar. En el material del agua, `surge` atenúa tanto la espuma como la alteración de la profundidad entre 2,24 y 3,24 s. Al saltar al final vale cero. Al repetir se calcula de nuevo a partir del tiempo de la secuencia.

La cámara automática usa el nivel de detalle del encuadre final. Se prepara una muestra por geometría de juego junto con las mallas animadas. Durante la toma se evitan cambios de resolución interna y de detalle. Al recuperar el control vuelven la adaptación y el zoom. Las tres poses de cada relieve y la geometría final forman una Bézier cúbica con aceleración y frenada solo en los extremos. Entre 3,84 y 5,72 s, el Nazgûl describe un arco que enlaza con el balanceo del reloj de escena.

`showSpots` reutiliza un `InstancedMesh` por tipo. El contador empieza a cero incluso si el HUD entra entre la actualización y el dibujo. Las zonas táctiles se mantienen separadas y solo se consultan cuando su indicador empieza a aparecer. Las matrices quedan fijas una vez finalizada la entrada. Con movimiento reducido se muestran de inmediato.

Prueba desde la raíz con `node tests/despertar.cjs /ruta/three.min.js` y Three r147. Cubre 361 instantes para cada posición de Minas Morgul, cambios de detalle, continuidad del crecimiento, desplazamiento y sombra del Nazgûl, salto y restauración. También se comprueban los 54 puntos, el toque y el movimiento reducido. El fragmento del agua compiló en GLES. En proyección Canvas a 400 × 820 se comprobaron la entrada completa, el salto y la carga directa. Queda validar WebGL y audio en Safari de iPhone.

## Comparar caminos y poblados (21-12-2026)

Abrir `caminos.html`. La prueba carga Three r147 y reutiliza `Scene3D.init` y `build` con un estado fijo, sin arrancar la IA ni cargar o escribir partidas. La opción `study` espera los modelos y permite montar las variantes tras sincronizar la escena. El botón «Tablero» aleja la cámara y «Detalle» vuelve al cruce entre las casillas 8, 9 y 13. «Actual» muestra el diseño de la fase 2 anterior a la prueba.

Las dos variantes de relieve se guardan por tipo y nivel. En la partida y en «Propuesta», el ancho estimado de la loseta activa los detalles al superar tanto 112 px como el 28 % del lado corto de la pantalla. Se ocultan al bajar a 98 px o al 24,5 %. El margen evita parpadeos durante el zoom. Solo se dibuja un nivel a la vez. La partida carga dos niveles para La Comarca, Lothlórien y Erebor. Solo el comparador prepara también la referencia anterior. El atlas sigue independiente.

El juego y el comparador cargan `js/rebano.js`. Las ocho ovejas comparten un `InstancedMesh` con 96 instancias en detalle y 24 en plano general. Durante la entrada las ovejas siguen la matriz de cada prado visible. Después, el reloj de la escena actualiza sus poses como máximo 30 y 14 veces por segundo, respectivamente. Con `prefers-reduced-motion` se mantienen quietas. Al elegir «Actual» se oculta el grupo y se omiten los cálculos de pose.

Ejecutar `node tests/caminos.cjs /ruta/a/three.min.js` con la versión UMD r147. Se comprueban las alturas en números y vértices y se lanzan 369 rayos por arista en cada nivel. Las seis combinaciones pasan. Además, se muestrean 16 segundos de movimiento en cada nivel y se verifica la separación de las ocho ovejas respecto a fichas y caminos. El muestreo vertical no mide la oclusión desde ángulos rasantes. Se han contrastado los botones y la composición a 400 × 820 mediante una proyección local en Canvas, sin reproducir los materiales, las sombras ni el mar de WebGL. Falta validar en iPhone.

## Losetas de partida (21-12-2026)

`js/terrenos.js` se carga antes de `scene.js` y de `paisajes.js`. El atlas mantiene su detalle y la partida prepara un terreno por fotograma tras activar sRGB. Se agrupan las piezas estáticas en geometrías indexadas con color de vértice. Las 19 losetas comparten nueve plantillas. `Terrenos.playTile` cambia la geometría y la visibilidad de las capas sin reconstruir objetos al hacer zoom. Los materiales son independientes por casilla para el destello de producción. La sombra del Nazgûl reutiliza la malla opaca. Los dados usan volúmenes aproximados para la casa, el mallorn, la montaña y la torre. `makePiece` añade el soporte antes de medir cada pieza para los dados.

Pruebas con Three r147, sintaxis de los scripts y 360 partidas con `node tests/reinos.js 3 90000`. Se probó una partida de cuatro reinos del turno 45 con una proyección Canvas a 400 × 820. Se completó la entrada, se cambió de plano y se construyó un camino tras tirar los dados. `tests/caminos.cjs` comprueba también el cambio de geometría, los umbrales de zoom y la posición del rebaño durante el volteo y al saltar la entrada. El navegador de prueba no creó un contexto WebGL. Quedan por validar la iluminación final, el movimiento y el rendimiento en iPhone.

## Océano y sombras de la partida (20-12-2026)

En `js/scene.js`, `bedSize` deja al menos 4,15 unidades de margen desde los vértices. Arena y profundidad comparten extensión y resolución (20 × 20 y 768 × 768 en clásico, 20 × 26 y 768 × 998 en Lindon). Al cambiar de tablero se actualiza el uniforme `bedSize`. La distancia a costa se satura a 4 unidades. Con `node tests/mar.cjs` se comprueban los bordes, la continuidad entre muestras y la cota del oleaje. En Lindon el salto máximo entre muestras adyacentes pasó de 208 a 4 sobre 255.

La malla tiene 128 sectores y 60 anillos, más densos junto al tablero. El shader de vértices y `boatHeight` comparten las fases de `seaWaves` y el reloj de simulación. El desplazamiento máximo es 0,059, por debajo de los puntos de travesía a 0,075. En calidad reducida se omite la tercera muestra de normales. La espuma, los reflejos y la bruma se calculan sobre la misma superficie.

Con puntero grueso o lado corto inferior a 700 px, la resolución adaptativa parte de un máximo de 1,5. El mapa solar de 1024² se reutiliza durante 1/15 s de simulación, o 1/30 s en la entrada, vuelos y otras animaciones. El modo ligero mantiene las sombras desactivadas. En escritorio el mapa es de 2048².

Verificado con Chromium y WebGL por software a 400 × 820 en partida local con cuatro jugadores, cámara inclinada y modo ligero a 820 × 400. Pasan `node --check js/scene.js` y `node tests/reinos.js 3 90000` (360 partidas). Falta medir en Safari de iPhone.

## Diálogos en pantalla (23-12-2026)

`Voces.create` decide las frases por contexto. La interfaz las muestra en el aviso de partida o en el comercio. Se ignoran las claves antiguas `voices` y `cast` de `tm-settings`. El juego no consulta el sintetizador ni atenúa la música al mostrar texto.

## Validación de voces (19-12-2026)

`js/voces.js` observa secuencias nuevas, eventos y puntos visibles. No escribe en el estado ni consume azar. La placa dura cuatro segundos, usa el reloj de interfaz y no intercepta pulsaciones. Las respuestas rechazadas llegan desde la acción validada en local y en el anfitrión. El invitado recibe instantáneas sin la acción de rechazo.

- Con Node 24 pasan `node tests/voces.js`, `node tests/decisiones-ia.js` y `node tests/diplomacia.js`.
- Comparar `node tests/reinos.js 3 90000` con `VOCES=1 node tests/reinos.js 3 90000`. Mismas tablas completas en 360 partidas por ejecución (180 a tres y 180 a cuatro), 19 unidades por recurso y sin bloqueos. El reloj simulado avanza un segundo por acción.
- Interfaz aislada a 400 × 820 con un intercambio simulado y cuatro marcadores. WebGL no arrancó en el navegador de pruebas. Queda validar la superposición en partida real.

## Validación de diplomacia (19-12-2026)

Con Node 24 ejecutar `node tests/decisiones-ia.js`, `node tests/diplomacia.js` y `node tests/reinos.js 100 90000`. Comparar con el último comando en 4c758b4. Mismos asientos, semillas y tamaños de la fase 1. Los cambios de decisiones pueden alterar la secuencia de tiradas. En cada versión terminaron las 6.000 partidas a tres y las 6.000 a cuatro sin bloqueos ni acciones ilegales, con 19 unidades por recurso. La fase 2 comprueba también que ninguna mano quede en negativo.

| Reino | Fase 1 a 3 | Fase 2 a 3 | Fase 1 a 4 | Fase 2 a 4 | Acuerdos iniciados a 3 / a 4 por partida |
|---|---:|---:|---:|---:|---:|
| Mordor | 34,9 % | 34,1 % | 25,3 % | 23,4 % | 0,88 / 1,09 |
| Rohan | 33,3 % | 32,9 % | 25,5 % | 26,2 % | 0,98 / 1,25 |
| Gondor | 34,6 % | 34,2 % | 23,9 % | 25,4 % | 1,14 / 1,45 |
| Elfos | 31,5 % | 31,4 % | 24,5 % | 23,8 % | 2,02 / 2,45 |
| Enanos | 32,8 % | 34,1 % | 24,6 % | 25,4 % | 1,07 / 1,42 |
| Isengard | 33,0 % | 33,4 % | 26,2 % | 25,9 % | 0,83 / 1,05 |

El simulador cuenta en ofertas todos los intentos, incluidos los que nadie puede pagar. Acuerdos cuenta los cerrados por el proponente y recibidas los aceptados por el destinatario. Los elfos inician más acuerdos y quedan por debajo de la media. A cuatro, Mordor baja 1,9 puntos porcentuales y la distancia entre extremos pasa de 2,3 a 2,8. Las semillas de referencia también se usaron durante el ajuste. Los resultados son descriptivos.

### Comprobación con otras semillas

Con `node tests/reinos.js 100 180000` se completaron otras 12.000 partidas por versión, con los mismos controles. En esta tanda independiente de los ajustes se obtuvieron estos porcentajes de victoria.

| Reino | Fase 1 a 3 | Fase 2 a 3 | Fase 1 a 4 | Fase 2 a 4 |
|---|---:|---:|---:|---:|
| Mordor | 34,8 % | 33,8 % | 25,2 % | 23,9 % |
| Rohan | 34,0 % | 33,9 % | 25,4 % | 25,3 % |
| Gondor | 33,2 % | 33,3 % | 23,8 % | 25,0 % |
| Elfos | 31,0 % | 31,1 % | 24,3 % | 23,9 % |
| Enanos | 33,1 % | 34,7 % | 25,3 % | 26,5 % |
| Isengard | 34,0 % | 33,2 % | 26,0 % | 25,5 % |

La caída de Mordor a cuatro se repite, esta vez de 1,3 puntos. El primer puesto a cuatro cambia de Rohan a los enanos. Los elfos ya partían por debajo de la media a tres. Conviene seguir observando estos dos últimos puestos en partidas humanas antes de retocar estrategias.

El motor guarda las relaciones en `relations`, los plazos en `offers` e `invited` y los destinatarios pendientes en `trade.queue`. Consultar `Rules.waiting` para saber quién responde. Prueba de interfaz en Chromium a 400×820 con escena simulada e IA rápida. Galadriel ofreció lana por mineral. Tras aceptar y tras rechazar, el turno regresó al humano con la mano esperada. Falta validar en Safari con WebGL.

## Validar las estrategias de IA
Ejecutar `node tests/decisiones-ia.js` y `node tests/reinos.js 100 90000` con Node 24. Para comparar, repetir el segundo comando en fff6ba0. Se ajustó con 50 repeticiones y desplazamiento 50000 y se validó con 100 y desplazamiento 90000.

Cada versión simula 6.000 partidas por tamaño en tablero normal, solo IA. Se alterna el sentido y se rotan los asientos en cada combinación. Cada reino participa en 3.000 partidas a tres y 4.000 a cuatro. Se comprueba el total de 19 por recurso después de cada acción. Las dos versiones completaron las pruebas sin bloqueos ni acciones ilegales.

| Reino | Antes a 3 | Ahora a 3 | Antes a 4 | Ahora a 4 |
|---|---:|---:|---:|---:|
| Mordor | 34,8 % | 34,9 % | 25,5 % | 25,3 % |
| Rohan | 35,5 % | 33,3 % | 27,1 % | 25,5 % |
| Gondor | 34,6 % | 34,6 % | 24,8 % | 23,9 % |
| Elfos | 31,4 % | 31,5 % | 24,4 % | 24,5 % |
| Enanos | 33,5 % | 32,8 % | 24,2 % | 24,6 % |
| Isengard | 30,3 % | 33,0 % | 24,0 % | 26,2 % |

Los porcentajes se redondean a una décima. Los premios cuentan si se obtuvieron en cualquier momento. Puertos cuenta tipos distintos y conPuerto cuenta cambios a tarifa reducida. Disputas incluye cruces con un solo camino rival y cortes exige dos del mismo rival. Los cortes efectivos fueron infrecuentes. Las tasas son orientativas y no miden negociación humana.

## Dónde está el código
Todo vive en este repo (rama `main`), servido tal cual por GitHub Pages: no hay paso de compilación. `.nojekyll` en la raíz.
Hasta el 18-12-2026 el original estaba en un artifact de claude.ai; las menciones a `/_blob/<id>`, `upload_asset`, `publish_files` y `window.claude` son de entonces (ver `pendientes.md` para quitarlas del código).

## Archivos
| Archivo | Contenido |
|---|---|
| `index.html` | Estructura y CSS de todas las pantallas (carga, título, HUD, modales, capas de efectos `#fx`, `#eye`, `#banner`). Botones con `border-image` (9-slice) sobre el arte de `assets/ui/`. Carga Three.js 0.147 (UMD + OrbitControls + GLTFLoader) y cannon.js 0.6.2 desde jsdelivr (pendiente: pasarlos a `vendor/` para la PWA). Fuentes: Cinzel, Alegreya, Alegreya Sans. |
| `js/sfx.js` | `Sfx.play(nombre, volumen)`: sonidos sintetizados con WebAudio (press, tok, clack, thud, coin, card, build, whoosh, shriek, rumble, boom, launch, horn, flip). Se desbloquea en el primer toque. |
| `js/rules.js` | Motor de reglas puro (también corre en Node). `Rules.newGame`, `Rules.apply(st, jugador, acción)`, legalidad, Gran Ruta, Gran Ejército. |
| `js/ai.js` | IA heurística: `AI.act(st, jugador, memoria)`. |
| `js/scene.js` | Escena 3D: tablero, losetas, figuras por reino (FACTIONS), agua y espuma, dados, animaciones, selección por toque. Isla: `islandOutline()` (zigzag de costa) + `makeSdf()` (distancia con signo); de ella salen el lecho (malla 240², arena/fondo), el color y la transparencia del agua (RGBA por vértice) y la espuma. Ondas = normal map generado (periodo 5 u) que se desplaza en `loop`; no hay deformación por CPU. |
| `js/cards.js` | Arte de cartas de respaldo dibujado con canvas y `CARD_DEFS` (nombres). |
| `js/app.js` | Menús, HUD, flujo de turnos, IA programada, comercio, ajustes, personalización (IndexedDB; hoy oculta fuera de claude.ai), online (`Net`, dependía de claude.ai), efectos de interfaz (`fxEvents`: cartas que vuelan, Ojo de Sauron, carteles). `window.__tm` = gancho de depuración para las pruebas (`A`, `dispatch`, `render`, `begin`, `toTitle`). |
| `assets/` | Arte del usuario (ver `arte.md`): `cards/`, `tiles/`, `ui/`, `dice/`, `num/`, `models/` (.glb con el nombre `<id>.glb` que usa `DEFAULT_MODELS`). |

## Modelos .glb
- `DEFAULT_MODELS` y `TOWER_URL` guardan nombres sin extensión. `loadGlb` carga desde `assets/models/`. Los GLB se solicitan durante el inicio. La partida espera a que se resuelvan, con un límite de 15 s desde cada solicitud. Si una falla o agota el plazo, se usa la alternativa local durante esa sesión y se ignora su llegada tardía. Las copias comparten geometrías y texturas.
- Cada camino guarda en `bridgeSize` las dimensiones locales del conjunto antes de girar. La caja de colisión usa esas dimensiones y el ángulo de la arista.
- Todo .glb nuevo se carga con `loadGlb`.

## Escena (v9)
- `pause(true)` en el menú: no dibuja nada. `build(st, { intro, onDone })`: con `intro` las losetas entran animadas; `onDone` muestra el HUD y arranca la IA. `finishIntro` la salta (un toque en el lienzo).
- Temporizadores de la escena (`after`) y animaciones (`tween`) van en **tiempo de escena** (dt limitado a 0,05 s por fotograma): en un móvil lento duran más que el reloj real. Por eso la interfaz espera con `S.onLand(fn)` a que los dados paren de verdad (`A.holding` en app.js) en vez de usar `setTimeout`.
- `playEvents(st)` devuelve `[{ e, delay, land }]` para que app.js anime la interfaz.
- `simulateThrow` registra 60 fotogramas por segundo y reintenta tiradas inestables. El dado visual se orienta dentro del cuerpo para mostrar la cara que determinó el motor.
- Tinte por reino: `tinted(material, reino, k)` con `onBeforeCompile` tras `map_fragment`; caché por material y reino; `customProgramCacheKey` fijo. Estandartes: `PlaneGeometry` con ondas en el sombreador de vértices (`flagTime`), textura de lienzo con color + emblema; en el bucle se orientan hacia la cámara.

## Mirada del Ojo (v10, scene.js)
- `makeEyeBeam()` crea el grupo `eye`: círculo de luz aditivo en el suelo (`pool`), cono con `ShaderMaterial` aditivo desde `EYE_O`, sprite del Ojo y un `SpotLight` sin sombras (intensidad 0 con gráficos ligeros). `eyeAt(x,z)` lo coloca; `eyeToHex(i, dur)` lo lleva a una región.
- `aimEye(ids)` (desde `spots()` de app.js en la fase `robber`) activa el modo apuntar; `aimEye(null)` lo quita. El arrastre se escucha en **fase de captura** del lienzo y pone `controls.enabled = false` antes de que OrbitControls empiece a girar. Al soltar, se ajusta a la región válida más cercana y llama a `onPick('aim', hex)`; app.js guarda `A.aim` y la barra de estado muestra «Enviar al Nazgûl» (`data-x="robber-ok"`).
- En `sync`, si el Nazgûl cambia de región, la luz barre hasta allí (salvo que ya esté apuntada ahí).
- Pruebas: `Scene3D.eyeHex()` (−2 fuera del modo apuntar) y `Scene3D.eyePos()`.
- v12: el cono es una malla propia (`coneShape`) con el aro de abajo horizontal sobre el suelo y el de arriba en el Ojo. La entrada mantiene `eye.k` en 1 desde el primer plano. La corona de fondo usa la malla de `crownMesh` y mantiene el Ojo en su centro.
- Lecho de la isla: llano hasta 0,11 del borde de las losetas, luego baja (SHORE = 0,21). Si baja desde el mismo borde salen dientes de sierra.
- Sombras: mapa 4096 si la pantalla mide ≥ 700 px de lado corto, si no 2048; cámara de sombra ±5,6.
- Cámara en vertical: fov 52 y `homeCam` calcula la distancia para que quepan 4,75 u a lo ancho; la niebla sigue a la distancia de la cámara.

## Rendimiento (scene.js)
- Esperar a `init` y `build`. La costa y las ondas se calculan por tramos. En `begin`, mantener la cubierta y el bucle parado hasta que `build` termine. El primer plano se dibuja con `drawFrame(0, …)`. Una página oculta no avanza el tiempo de escena.
- `warm(st)` incluye muestras de efectos y figuras de los reinos elegidos. `compileMaterials` replica las luces y la niebla para compilar por partes en Three r147. Las texturas se suben en tandas y se dibuja a 1×1 para preparar sombras. En calidad ligera se conserva el haz visible sin luz dinámica del Ojo. Comparar `Scene3D.progs()` antes y después de la animación.
- Efectos (polvo, anillo, humo, chispas, cohetes): **no llamar a `material.dispose()`**; three.js borra el programa al liberar el último material que lo usa.
- `adapt(real)` en el bucle: resolución adaptativa (baja 0,25 hasta 1× si los fotogramas pasan de 25 ms durante 1,5 s).
- Minas Morgul: objeto `morgul` (`f` destello 0→1, `u.uF`, `beams`); `morgulFlare()` desde `sync` al cambiar de región el Nazgûl y en su bajada de la entrada.

## Pausa local y partida guardada
- `Scene3D.freeze(true)` detiene el bucle sin ocultar el tablero. `gameDelay` conserva la espera restante de la IA, interfaz y efectos. `pauseGame` y `resumeGame` controlan también las animaciones del DOM. Los temporizadores de almacenamiento siguen activos. Al salir se cancelan los trabajos pendientes.
- `previousSave` conserva en memoria el registro anterior con el estado serializado, ya que las jugadas modifican el objeto al continuar. La opción de descartar restaura ese registro o elimina el autoguardado si no había partida. Recargar la página inicia otra sesión desde el último autoguardado.
Objeto `Save` en `app.js`: `put(st)` (copia local inmediata; en claude.ai también escribía en la nube a los 2 s), `flush()` (al salir, al ocultar la página), `get()` (la más reciente entre local y nube), `del()` (al terminar). En Pages solo hay copia local (localStorage). Formato del documento en la nube (antiguo): `{ st: JSON en texto, at, turn, vp, n }`. Al pasar a Firebase se puede reutilizar.

## Online (histórico, claude.ai)
Anfitrión autoritativo: aplicaba acciones (`act`) y emitía el estado completo troceado en mensajes de 1400 caracteres (`st`) tras cada cambio y cada 4 s. Los invitados pedían sincronía con `req`. Asiento = etiqueta `peer`; al recargar se recuperaba por nombre. Sirve de referencia para Firebase.

## Losetas
Las imágenes de `assets/tiles/` están normalizadas: se detectan las 6 aristas del marco (ajuste de rectas con OpenCV), se calculan los vértices como intersecciones y se deforma por 6 triángulos a un hexágono regular de 512 px con los vértices en x=0 y x=512. Así casan con `CircleGeometry(TILE_R, 6)` sin ajustes. Con ilustración, el prisma de la loseta va sin tapas (`openEnded`): con tapa, de lejos hay z-fighting.
- Cámara: near 0,3 y far 70 para tener precisión de profundidad; no bajar el near sin motivo.

## Pruebas
- Reglas e IA: `node` con rules.js + ai.js simulando 300 partidas (comprobar suma de recursos = 19 y que no se bloquea). Pendiente de convertir en `npm test`.
- Visual: Playwright con Chrome y `--use-angle=swiftshader --enable-unsafe-swiftshader`. Viewport 400×820. Va a 3-5 fps: la entrada del tablero tarda ~25 s de reloj; mejor saltarla con un clic. El vuelo inicial de cámara (`flyIn`) tarda ~30 s: esperar 40 s antes de mover la cámara o el tween la devuelve a su sitio.
- Se servía el juego en un origen falso con `page.route` y jsdelivr redirigido a copias locales (`npm pack three@0.147.0 cannon@0.6.2`); con `vendor/` ya no hará falta redirigir.
- Jugar la preparación desde la prueba: `AI.act(__tm.A.st, yo, {})` + `__tm.dispatch(a)`. Efectos: meter eventos en `st.ev` (con `n: ++st.evn`) y llamar a `__tm.render(true)`.
- Dados: inyectar `{k:'roll', d:[a,b]}` en `Scene3D.playEvents`, esperar a `!Scene3D.rolling()` y comparar `Scene3D.diceTop()` con `d`.
- `Scene3D.diceAt()` devuelve las posiciones locales en la superficie de tirada. Las figuras quedan fuera del mundo físico de los dados.
- Pantalla de carga: bloquear `js/app.js` en la prueba para fotografiarla.

## Validación del atlas (20-12-2026)

`node --check js/paisajes.js`. Abrir `paisajes.html`, elegir cada terreno, girar, acercar y alternar 6·8. En Chromium a 400 × 820 se revisaron el conjunto, el giro, los pastos y las fichas mediante la alternativa Canvas sin sombras ni animación. WebGL desactivado en el navegador de pruebas. Queda probar Safari real.

La vista principal de `paisajes.html` permite comparar Minas Morgul y La Comarca. La prueba anterior sigue en `?atlas=1`. Comprobados en Canvas a 400 × 820 el cambio de región, el giro, la ficha del 8 y la comparación. El modo alternativo ha incorporado un búfer de profundidad y resplandores estáticos. Verificar sombras, humo, niebla animada y zoom con dos dedos en Safari con WebGL. `node tests/reinos.js 3 90000` completó 360 partidas sin bloqueos ni errores de recursos.

En r147 el atlas fija `THREE.ColorManagement.legacyMode = false` antes de construir materiales y luces. Con salida sRGB el gris 0x808080 sin luz vuelve a 128 por canal, frente a 188 en el modo anterior. Prueba de geometría en Node con Three r147 sobre las dos maquetas. Transformar los vértices por instancia y matriz mundial. El canto inferior está en Y = −0,148 y la roca anterior llegaba a −0,610. Ahora solo la base y sus adornos bajan de Y = 0. Revisadas ambas caras de Minas Morgul y la vista de La Comarca en Canvas a 400 × 820. Falta comprobar el resultado iluminado con WebGL en iPhone.

## Prueba de la mirada en el atlas

Abrir `paisajes.html?ojo=1` o pulsar «Barad-dûr» en el atlas. `js/paisajes.js` prepara las dos losetas y cede el control a `js/mirada.js`. Los GLB de las torres se proyectan una vez para componer el fondo con cámara fija. Canvas dibuja la atmósfera, la pupila y el haz. Con WebGL se añade un foco sobre el terreno y el Nazgûl recorre un arco en 3D. La alternativa Canvas usa una proyección del mismo modelo. El estado del destino y la región ocupada son locales al atlas.

En el atlas, el cono se desvanece en el tramo final y un degradado radial de intensidad decreciente ilumina el suelo. El foco de Three.js tiene `penumbra = 1`. El contorno de selección se retira al aterrizar. La partida conserva su propio efecto en `js/scene.js`.

Para verificarlo, comprobar que abre en «Solo la cima», alternar las dos vistas, tocar La Comarca, confirmar el envío y arrastrar el foco de vuelta a Minas Morgul. Verificar que enviar a la región ya ocupada está deshabilitado. Probado con Canvas en vertical y horizontal. Queda por comprobar WebGL en Safari de iPhone.

## DLC I · Aliados de la Tierra Media (27-12-2026)

La opción local `allies` de `Rules.newGame` añade el estado `ally` a cada jugador. Si falta, se mantienen las reglas base y los guardados anteriores. Ejecutar `node tests/aliados.cjs` para comprobar los poderes y el catálogo. Las fuentes y Three r147 con sus controles y cargador, además de Cannon 0.6.2, se sirven localmente en la partida.

Se reutilizan las texturas de las sumas y los objetos de efectos. Las sombras del tablero se actualizan con más frecuencia cuando se mueven piezas que las proyectan.

## Comprobación de partidas de exploración (28-12-2026)

Se ejecutó `VOCES=1 node tests/reinos.js 3 281226` con las cuatro combinaciones de `LINDON` y `ALIADOS` a 0 y 1. Fueron 360 partidas por combinación. De las 720 de Lindon, 52 acabaron sin descubrir islas, 326 con una y 342 con ambas. En 605 se fundó al menos una colonia. Para repetir el recuento al terminar cada partida, contar las islas 1 y 2 con `R.exploration(st,id)===2` y comprobar si algún asiento tiene `R.colonies(st,p).size>0`. Son partidas entre máquinas. Queda valorar la experiencia y el equilibrio con jugadores humanos.
