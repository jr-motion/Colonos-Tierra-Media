# Arte del juego

## La Guerra del Anillo · Fase 3 · 02-01-2027

Los GLB originales, la escala, los soportes, la bandera y la bruma se conservan. En js/fortalezas.js se combinan las piezas con color por vértice. Gondor usa troneras y almenas cilíndricas de piedra clara, Rohan empalizada de troncos y garitas a dos aguas, Lothlórien arcos apuntados y agujas turquesa, Erebor contrafuertes facetados con relieves de cobre e Isengard tres anillos de basalto escalonados con nervios radiales. Cada entrada tiene puerta, herrajes y escalinata. Las torres altas llevan miradores, aspilleras y pendones. Comercio lleva balanza y esmalte rojo, Consejo una estrella azul y Saber un cristal verde. Gondor remata en pizarra, Rohan tiene cubiertas dobles de madera, Lothlórien agujas de teja verde, Erebor cobre escalonado e Isengard cuatro cuchillas de hierro sobre cada mirador. La galería galeria.html se conserva solo en el Site privado. Usa Scene3D.galleryCity y el mismo decorador que el tablero. Abre con Orthanc y permite cambiar reino, rama y muralla, girar, acercar y alternar entre perspectiva, vista superior y Detalle. Las sombras adicionales solo se activan en la galería.

## Mercancías · 02-01-2027

Tres ilustraciones originales en assets/cards (paper, cloth y coin en WebP). Pergamino con lacre sobre verde, tela bordada sobre granate y monedas con martillo sobre azul. Se comparten entre el panel del escudo, el comercio, los vuelos y los descartes. Sin cambios en los modelos, la marcha ni la niebla.

## Camino de Mordor · 01-01-2027

El módulo js/war-scene.js adapta el estudio volcánico privado de Sites. Se conservan sus cinco GLB de Tripo (4, 5, 6, 8 y 10) y sus cinco variantes lejanas en assets/marcha, sin reconversión. Solo se cargan al activar la guerra. El relieve se separa de la costa según puertos y rutas del mapa. El desplazamiento se comparte con la niebla volumétrica. La base de las antorchas se agrupa en tres lotes de instancias y el detalle se selecciona según el tamaño proyectado.

## El Mazo de Presagios · HUD (30-12-2026)

Se reutilizan los catorce anversos, el reverso, la filigrana y el giro de la fase 2. La miniatura bajo el menú mantiene la proporción 13:20 y un área táctil mínima de 44 × 44 píxeles. La carta de detalle y los costes variables usan el marco y los botones de partida. En el dock se sustituye únicamente la franja de precio afectada. La estrella avisa de un pago alternativo y el +1 indica escolta.

## El Mazo de Presagios · Cartas (30-12-2026)

Las quince ilustraciones de Juanlu están adaptadas en `assets/cards/presagios/`. Los anversos usan WebP de 780 × 1200 y el reverso de 910 × 1400 conserva el astrolabio y la ornamentación de origen. El brillo en diagonal pasa por el dorado durante la entrada.

El anverso lleva una filigrana vectorial común (`marco.svg`) con hojas simétricas, doble filete y un remate central. El título en Cinzel se superpone sobre un degradado inferior. Las partículas alrededor de la carta toman el color y el movimiento del motivo. Con movimiento reducido se muestra solo el anverso con un fundido.

## El Mazo de Presagios · Climatología (29-12-2026)

Desde arriba, la nieve deja zonas amplias de color sobre cultivos, pastos, colinas y bosques. En las cumbres se conserva una capa más blanca. El cambio es gradual al girar y acercar la cámara.

Comarca encuadra la puerta redonda del prado central. Al nevar se cubren primero las partes altas. Los claros del suelo se cierran y la cubierta de césped gana grosor. Las superficies verticales mantienen su color. La lluvia deja brillos entre las zonas oscuras y salpica al tocar el relieve. El deshielo conserva el brillo durante el secado.

En Horizonte, Barad-dûr queda sobre la línea del mar y el relieve ocupa el primer término. Tablero recupera el encuadre general. La cámara mantiene la curvatura del océano y el desenfoque de fondo al acercarse.

| Ambiente | Dirección de luz y movimiento |
|---|---|
| Primavera | Luz difusa, vegetación verde y polen ascendente. |
| Verano | Cielo abierto, sol cálido y reflejos intensos en el agua. |
| Otoño | Copas de cobre y ámbar con hojas en ráfagas y bruma baja. |
| Invierno | Azul de sombra, copos y nieve que baja por las laderas respetando las pendientes. |
| Tormenta | Lluvia oblicua, roca mojada, crestas y destellos fríos que alcanzan el mar y el tablero. |
| La sombra de Mordor | Ceniza y rescoldos, contraluz rojo, mayor presencia del iris, la corona y el haz. |
| La luz de Valinor | Claros dorados, haces que se abren hacia el suelo y motas luminosas. |

Los cambios de follaje y nieve se limitan al relieve. Las fichas, las miniaturas y las vetas de mithril conservan sus materiales.

## Maniobras de flota (28-12-2026)

Un aro azul destaca los barcos propios disponibles sin añadir otra miniatura. Los destinos usan siluetas doradas y el elegido pasa a tener un aro verde. El corsario espera al noroeste en mar abierto, separado de los barcos de comercio.

## El paso de Umbar (28-12-2026)

Barco original del usuario en assets/originales/umbar.glb (18.936 triángulos). Copia para el tablero en assets/models/umbar.glb, reducida con Blender a 9.846 triángulos con sus tres imágenes. El casco sigue el oleaje, aparece en el sector elegido y la ruta bloqueada se marca en rojo. Carga exclusiva del escenario de Umbar.

## Aliados sobre el tablero (28-12-2026)

La pieza entra desde abajo con giro corto, luz de contorno de facción y doce motas. El tablero conserva el movimiento tras un desenfoque de 6 px. Nombre y poder acompañan a la figura. Tras 1,72 s se recupera el foco en 0,26 s. Con movimiento reducido se muestra una pose fija.

## Mithril en Lindon (28-12-2026)

Roca oscura y vetas de plata azulada. El mineral usa emisión 1,72 y un halo aditivo agrupado por loseta con hasta 48 puntos tomados de las vetas. El halo sigue el despeje de la bruma y queda fijo con movimiento reducido. La ficha numérica va delante, junto a la vagoneta. En el ensayo ?lindon=1 las minas están en las playas de llegada para facilitar la revisión.

## Luz entre las nubes (28-12-2026)

Una luz azulada se enciende dentro de la bruma y se extiende hacia una segunda zona ligeramente violácea. Ambas se apagan de manera gradual. El foco cambia de lado, altura y anchura entre descargas. Los rayos conservan su trazo y las nubes se iluminan al mismo tiempo alrededor de la ramificación.

## Tormenta lejana en Lindon (28-12-2026)

La niebla conserva el tono blanco azulado del mar sobre las islas. Las lomas se distinguen por una leve sombra. Los relámpagos fríos se filtran entre las nubes a un lado u otro de la corona. El resplandor naranja del Ojo permanece estable durante la descarga y el tablero mantiene su iluminación.

## Las siluetas de Lindon (28-12-2026)

La misma bruma blanca de sombra azul se extiende por todo el mar abierto. Las dos islas se distinguen desde la salida por sus contornos apagados y unas lomas suaves. El perfil se mantiene fijo. Se usa el mismo viento sobre la tierra y el agua para que no aparezcan dos nubes aisladas. La base de la torre se pierde entre las vetas y las agujas se recortan alrededor del Ojo naranja.

Las líneas doradas guían la navegación. El primer barco aclara la playa más cercana. El segundo despeja la bruma desde esa orilla hacia el fondo en 1,8 segundos. Vuelven progresivamente el color, las tres losetas, las fichas y las ovejas. La bruma permanece en alta mar.

## Tirada sobre el cristal (28-12-2026)

Se conservan las seis caras originales y los cantos redondeados. Las sombras se abren y pierden intensidad al elevarse los dados. La suma dorada busca espacio entre ellos o a un lado, con el siete en rojo. El tablero recupera el enfoque al aterrizar. Se omite el desenfoque en calidad reducida y con movimiento reducido.

## Los Puertos Grises (27-12-2026)

Se conservan los GLB originales y los terrenos del tablero. Los barcos de travesía usan `assets/models/barco.glb` con tinte y estandarte del reino. El modelo de puerto mantiene su rótulo de intercambio. Una silueta dorada indica la colocación previa. El botón Barco usa un SVG integrado sobre el fondo del dock. Validar color, tamaño y contraste en móvil.

El mar combina dos oleajes oblicuos. En aguas abiertas destacan las crestas y los reflejos cálidos. En los bajíos la espuma sigue la playa y se disuelve por tramos. La altura de los cascos acompaña al oleaje. Se reutilizan el barco y la textura de normales que genera el juego.

Cómo llega arte nuevo: el usuario lo sube a `assets/entrada/` (desde la web de GitHub) y pide integrarlo. El agente lo procesa, lo coloca en su carpeta, actualiza esta tabla y borra la entrada.

## Ya integrado (carpeta `assets/`)
Los archivos GLB están en `assets/models/`. Los diez originales de esta entrega se guardan en `assets/originales/` con el mismo nombre normalizado.

| Elemento | Archivo | Origen |
|---|---|---|
| Marcadores, botones y barra de acciones | `assets/ui/juego/` (15 WebP) | usuario, 19-12-2026 |
| Gran Ruta y Ejército dentro del marcador | `assets/ui/juego/oro.webp` con texto en Crimson | usuario, 19-12-2026 |
| Marco compartido de partida y título de comercio | `assets/ui/comercio/` (marco, emblema y título) | usuario, 19-12-2026 |
| Carga e inicio | `ui/inicio/` | Mapas, Barad-dûr, título, botones e iconos. Crimson Pro y EB Garamond con licencias OFL |
| Configuración local | `ui/partida/` | Marco sin texto y seis pares de placas. Las dos placas de Mordor proceden de los JPEG individuales del usuario, el resto del ZIP |
| 6 losetas (bosque, pastos, sembrados, colinas, montañas, desierto) | `assets/tiles/*.jpg` 512×512 | lámina del usuario, recortada |
| 5 cartas de materia prima | `assets/cards/{wood,sheep,wheat,brick,ore}.webp` 360×554 | usuario |
| 5 cartas de desarrollo | `assets/cards/{knight,road,plenty,monopoly,vp}.webp` | usuario |
| Gran Ruta Comercial, Gran Ejército de Caballería | `assets/cards/{longest,army}.webp` | usuario |
| Tarjeta de costes de construcción | `assets/cards/costs.webp` (botón del martillo) | usuario |
| Reverso verde (materias primas) | `assets/cards/back.webp` 360×554 con esquinas transparentes (mitad inferior = superior girada) | usuario, 16-12-2026 |
| Reverso granate (desarrollo) | `assets/cards/back-dev.webp` 360×554 con esquinas transparentes | usuario, 16-12-2026 |
| Caras Galadhon (Lothlórien) | `caras-galadhon.glb` (10819 tri, 650 KB) | usuario, 18-12-2026 |
| Edoras (Rohan) | `edoras.glb` (9497 tri, 399 KB) | usuario, 18-12-2026 |
| La Montaña Solitaria (Erebor) | `montana-solitaria.glb` (9547 tri, 551 KB) | usuario, 18-12-2026 |
| Orthanc (Isengard) | `orthanc.glb` (10153 tri, 438 KB) | usuario, 18-12-2026 |
| Barad-dûr (Mordor) | `barad-dur.glb` (10280 tri, 392 KB) | usuario, 18-12-2026 |
| Barco de los nueve puertos | `barco.glb` (10846 tri, 666 KB) | usuario, 18-12-2026 |
| Poblado común | `casita.glb` (10188 tri, 559 KB) | usuario, 18-12-2026 |
| Minas Tirith (Gondor) | `minas-tirith.glb` (9434 tri, 609 KB) | usuario, 18-12-2026 |
| Nazgûl | `nazgul.glb` (10429 tri, 381 KB) | usuario, 18-12-2026 |
| Camino común | `puente.glb` (11163 tri, 352 KB) | usuario, 18-12-2026 |
| Torre del Ojo (referencia del atlas) | `54d56d7e6d299437296c8cf723be1087` (mordor.glb, la primera Barad-dûr) | usuario |
| Desierto = Minas Morgul | `assets/tiles/desert.jpg` | usuario, 16-12-2026 |
| Reverso de las losetas | `assets/tiles/back.jpg` (hexágono normalizado como las losetas) | usuario, 16-12-2026 |
| Fondo del menú en iPad y pantallas anchas (≥ 3:5) | `title-land.webp` 2048×1536 (mapa de la Tierra Media sin barra) | usuario, 16-12-2026 |
| Pantalla de carga apaisada (iPad y pantallas ≥ 3:4) | `loading-land.webp` (2048 px, barra vaciada) + `loading-land-fill.webp` (relleno dorado 865×47) | usuario, 16-12-2026 |
| Pantalla de carga y título | `loading-bg.webp` (fondo vertical 1449×2576 con la barra vaciada), `loading-fill.webp`, `loading-blur2.jpg`, `logo.webp`, `title-top.webp` | usuario, Gemini (16-12-2026) |
| Números dorados 0-10 | `assets/num/0..10.webp` (alto 128; el 0 sale del 10) | usuario, 16-12-2026 |
| Placa y etiquetas anteriores (en desuso) | `plaque.webp`, `tag-ruta.webp`, `tag-ejercito.webp` | usuario, 16-12-2026 |
| Marco del nombre nuevo | `name-frame2.webp` (madera con runas, texto borrado) | usuario, 16-12-2026 |
| Pestañas del comercio | `tab-on.webp` (oro), `tab-off.webp` (madera), simétricas y sin texto | usuario, 16-12-2026 |
| Botones con texto | `btn-maquina`, `btn-online`, `btn-empezar`, `btn-cambiar`, `btn-tirar` (.webp) | usuario, Gemini |
| Botones y marcos vacíos (9-slice) | `btn-gold`, `btn-dark`, `status`, `name-frame`, `panel`, `divider`, `sel-on` / `sel-off` | recortados de bocetos; texto borrado por inpainting |
| Placas de reino (6) y emblemas (6) | `plq-<reino>.webp` 600 px, `crest-<reino>.webp` 128 px (gondor, rohan, mordor, elfos, isengard, enanos) | recortados del boceto; los emblemas van en las fichas de jugador y en los estandartes 3D |
| Fichas de la barra de acciones (8) | `act-dados`, `act-camino`, `act-poblado`, `act-ciudad`, `act-ciudad-gondor`, `act-carta`, `act-comercio`, `act-fin` (192 px) | usuario, Gemini |
| Botones del HUD | `hud-menu`, `hud-costes` (martillo), `hud-cronica` (página), `ico-reglas` | ficha de menú del usuario y lámina de iconos |
| Caras de los dados 1-6 | `assets/dice/1..6.webp` 512 px | usuario, Gemini (16-12-2026) |

## Falta
| Elemento | Prioridad | Nota |
|---|---|---|
| 9 fichas de puerto (4 de 3:1 y una 2:1 por materia) | Media | ahora son etiquetas de texto |
| Fichas de acción **sin texto** | Media | solo si el rótulo dibujado (~7 px en un móvil de 375 px) se lee mal: icono + coste, el nombre lo pondría el código |
| Iconos pequeños de las 5 materias primas | Baja | para costes y los «+1» que flotan |
| Icono de Ajustes (engranaje o similar) | Baja | el botón de Ajustes del menú va sin icono |
| Icono de la PWA (192 y 512 px) | Media | para instalar el juego en la pantalla de inicio; se puede sacar del logo o del emblema |

## Interfaz (botones, iconos, logo)
- Integrada en v9 (ver tabla). Los recortes se hicieron con OpenCV (máscaras por color y distancia al fondo pizarra #1e2427) y el texto de las piezas vacías se borró por inpainting.
- Sin usar todavía de la lámina de iconos: dados, siguiente, menú, camino, comercio, ciudad.
- Brief con prompts para Gemini en `brief-gemini.md`. Números, puntos y texto se ponen por código. Destino: `assets/ui/`.
- Gemini (Nano Banana 3) ya genera fondos transparentes: no hace falta el fondo magenta del brief.

## Especificaciones
- **Cartas:** vertical 13:20 (p. ej. 1300×2000 px), una carta por imagen o lámina limpia con fondo uniforme.
- **Losetas:** hexágono con vértices a izquierda y derecha, centrado, el borde del marco tocando los lados. Normalizar como dice `tecnico.md` → «Losetas».
- **Figuras 3D:** .glb (glTF binario) con texturas dentro, base en el suelo, eje Y arriba. Tamaño indiferente (se escala solo). El camino, alargado.
  - **Entrega del 18-12-2026**. Las diez mallas ya vienen simplificadas. Mantener sin cambios vértices, índices, UV y normales. Convertir solo las texturas a WebP de hasta 1024 px (calidad 90) y conservar los mapas PBR. Usar material a dos caras.
  - Algunas mallas de origen tienen aristas abiertas. Comparar desde varios ángulos antes de atribuir defectos a la conversión. No soldar ni rellenar automáticamente. Medir el rendimiento en el dispositivo antes de plantear otra reducción, especialmente en el puente.
  - **Guardar los .glb originales** (fuera de Pages o en `assets/originales/`): sin ellos no se puede volver a reducir una figura.
  - El reino se distingue por la peana (poblado/ciudad) o la franja (camino) de su color, que el código ajusta al tamaño de la figura.
- Reinos y colores: Gondor (blanco), Rohan (verde), Mordor (rojo), Lothlórien (azul), Isengard (negro), Erebor (naranja). Ciudades: Minas Tirith, Edoras, Barad-dûr, Caras Galadhon, Orthanc, la Montaña Solitaria.

## Atlas experimental (20-12-2026)

`js/paisajes.js` genera la malla, los árboles, el puente, el arroyo, los picos, la cerca y el rebaño con semilla fija. No sustituye imágenes de assets. La vista privada usa la copia local de Three r147.

Minas Morgul tiene tres recintos escalonados, torre central esbelta con ocho agujas, casas de tejado a dos aguas, torreones cuadrados, puente diagonal de tres arcos y foso de tonos verdes. Las montañas forman parte del terreno. La Comarca combina tres casas en la ladera con puertas de tablones, ventanas y chimeneas, dos árboles y cuatro ovejas. Los materiales y la geometría se generan en Three.js. Se simplifica la imagen conceptual para la vista de tablero.

## Barad-dûr en el atlas

La vista «Torre completa» usa `barad-dur.glb` y «Solo la cima» usa `54d56d7e6d299437296c8cf723be1087.glb`. La silueta oscura se funde con la bruma del fondo. El atlas abre con la cima entre brumas. La pupila sigue al foco ámbar, que se difumina sobre la loseta sin aro exterior. La luz se atenúa tras el vuelo. Se conserva el contraste con el verde de Minas Morgul. Los modelos originales permanecen intactos.

## Tablero e icono (21-12-2026)

La geometría del atlas pasa a `js/terrenos.js`. La partida mantiene una silueta más baja y reserva los bordes para los caminos. Las imágenes de `assets/tiles/` se conservan. El emblema de Juanlu se exporta sin recortar en `assets/ui/colonos-180.png` para iOS y en 64 y 192 px para navegador.

## Legibilidad en partida (21-12-2026)

En la partida y en «Propuesta» de `caminos.html`, La Comarca concentra una casa, un árbol y dos ovejas en el prado. Lothlórien usa grupos de coníferas y una copa dorada. Erebor concentra las cumbres sobre roca azul grisácea. El perímetro desciende hasta la base. Los puentes descansan sobre soportes biselados con borde oscuro y color de reino. Los GLB conservan su escala. Las peanas de poblados y ciudades repiten el color de la ruta. Gondor conserva el marfil y Erebor el naranja. Se respetan los colores personalizados. Minas Morgul, colinas y sembrados sirven de referencia sin cambios.

Los prados claros se reconocen por la puerta redonda y las dos ovejas, que caminan y se paran a pacer a ritmos distintos. Al acercarse se ven el frutal, las flores y las calabazas detrás de la valla. En el verde oscuro de Lothlórien destacan el mallorn dorado y el arroyo. Los faroles, las piedras y la pasarela aparecen de cerca. La madera clara queda en el interior para distinguir la pasarela de las rutas de los jugadores.

## Entrada en partida (21-12-2026)

«El despertar» abre con Barad-dûr entre la bruma. La cámara baja la mirada al mar, gira y asciende mientras la isla emerge desde el centro del reparto real. El relieve crece por regiones. Las aspas giran, llegan los barcos y el Nazgûl desciende a Minas Morgul. Las fichas aparecen al final para reservar el primer plano al paisaje. La banda sonora se sintetiza en la propia página.

En el plano inicial, el iris de fuego del atlas se mueve entre las dos agujas de la nueva cima. La pupila sigue el haz mientras barre el mar. Su extremo se difumina sobre el agua y acaba en Minas Morgul. La onda de la isla se deshace antes de detenerse para que el océano recupere su oleaje habitual.

## Corona del horizonte y sonido (22-12-2026)

La partida y «El despertar» usan la misma corona de piedra oscura. Dos agujas flanquean el iris, con reflejos cálidos hacia el interior y cantos fríos hacia el horizonte. El cuerpo inferior se pierde entre velos oscuros móviles. Al situarse entre la cámara y el tablero, la torre se desvanece. El aro ámbar sigue el relieve y se atenúa en muros y laderas abruptas. Las fichas ocultan la luz del suelo. El centro queda casi transparente.

La música usa notas graves sostenidas y una melodía pulsada con ecos y silencios. El vuelo combina aire y dos silbidos con un armónico. Los caminos suenan más agudos que los poblados y las ciudades, con un rebote más tenue.

### Transición entre la torre, el mar y el primer turno

En la toma baja, el agua se oscurece gradualmente hasta el mismo color del cielo (#060910). La dirección de la torre modula la distancia de la bruma sin dibujar un sector negro de bordes visibles. Se conservan las agujas, el iris y los velos de la cima.

El paisaje emerge de forma continua. El Nazgûl se inclina al entrar, pierde velocidad y recupera la vertical mientras aparece su sombra. En el primer turno los puntos dorados crecen del centro hacia fuera y quedan quietos para facilitar la elección.

## Victoria y avisos (23-12-2026)

La corona y su iris encendido asoman en la bruma a la izquierda. Los fuegos se separan de la torre y una franja nítida cruza las losetas centrales, con mayor desenfoque en primer plano que al fondo.

La cámara abre el cielo sobre la partida terminada. En vertical el primer estallido queda centrado sobre el mar y la clasificación entra desde abajo con el escudo sobre el borde. En horizontal el fuego queda a la izquierda del panel. La luz de la salva se rompe sobre el oleaje y se extingue junto a las chispas. El arco del horizonte se suaviza en pantallas anchas. El mar lejano cae un poco más en los extremos. Durante la partida, el desenfoque entra al acercarse con la cámara baja y se disipa antes del centro del encuadre. Los fuegos y la clasificación quedan nítidos.

Los fuegos dibujan el Árbol Blanco con sus estrellas, el caballo, la torre y el Ojo, la hoja, la mano y el yunque bajo las montañas. Las partículas siguen el dibujo interior de los seis `assets/ui/crest-*.webp` sin incluir el aro. Se reutilizan las placas de `ui/partida/`, el marco de comercio y la banda de estado de `ui/juego/`. El siete muestra el iris del atlas. Se conservan los originales.

## DLC I · Aliados de la Tierra Media (27-12-2026)

Las 18 figuras GLB aportadas por el usuario se cargan bajo demanda desde `assets/aliados/`. El catálogo de `js/reinos.js` agrupa tres por reino. Éomer es el caballero de Rohan. El Rey Brujo conserva la textura de sustitución del usuario. La galería normaliza el encuadre y permite girar y acercar cada pieza.
