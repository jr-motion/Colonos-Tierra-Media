# PLAN — Colonos de la Tierra Media (léeme primero)

Juego estilo Catan en 3D con temática del Señor de los Anillos: sobre todo solo contra la IA y sin conexión; a veces online con unos pocos amigos. Uso privado.
Juego: https://jr-motion.github.io/Colonos-Tierra-Media/ (repo jr-motion/Colonos-Tierra-Media, rama `main`).

## Cómo arrancar cada tarea
1. Lee `AGENTS.md`, este archivo y `pendientes.md`.
2. Si vas a tocar código, lee `tecnico.md`.
3. Al terminar, en la misma PR: actualiza `pendientes.md`, la tabla de versiones de abajo y, si hay decisiones, `decisiones.md`.
4. Una tarea por chat y una PR por tarea. Actualiza la vista privada de pruebas de Colonos antes de fusionar y espera el visto bueno del usuario para publicar en GitHub Pages.

## Archivos (en `docs/`)
| Archivo | Para qué |
|---|---|
| `pendientes.md` | Lista priorizada de lo que falta. La siguiente tarea es la primera sin hacer. |
| `arte.md` | Inventario de arte (qué hay, qué falta) y especificaciones de formato. |
| `ideas.md` | Mejoras futuras y ambientación, sin compromiso. |
| `hoja-de-ruta.md` | Expansiones y DLC. **No lo leas al empezar**: solo si preguntan por expansiones, DLC, variantes o escenarios. |
| `decisiones.md` | Decisiones tomadas y por qué, para no volver a discutirlas. |
| `tecnico.md` | Arquitectura, archivos, pruebas. |
| `brief-gemini.md` | Prompts para generar arte con Gemini. |
| `historial-claude.md` | Contexto del usuario y de la migración desde claude.ai (18-12-2026). |
| `chatgpt-proyecto.md` | Instrucciones del proyecto de ChatGPT. |

## Estado actual (18-12-2026)
- Jugable completo contra la IA (reglas Catan base 3-4 jugadores) en GitHub Pages, con partida guardada en local.
- El online y la partida en la nube dependían de claude.ai (`window.claude`) y **no funcionan en Pages**. Se rehará con Firebase más adelante.
- Arte del usuario integrado: 6 losetas, 10 cartas, 2 cartas especiales, tarjeta de costes, 2 reversos, interfaz completa de Gemini y caras de los dados.
- Figuras 3D del usuario para los seis reinos, poblado, camino, Nazgûl y barcos de puerto.
- Desierto = Minas Morgul. El Ojo vive en la cima de Barad-dûr, al fondo del mar, entre tinieblas.
- Experiencia: entrada animada del tablero, dados con física, Ojo de Sauron con el 7, mirada del Ojo (foco de luz que se arrastra para mover al Nazgûl), cartas que vuelan, fuegos al ganar, sonidos sintetizados.

## Versiones
| Fecha | Agente | Cambio |
|---|---|---|
| 02-01-2027 | Codex | DLC VII, fase 3. Murallas, anillos de Isengard, metrópolis, IA y panel. Torreones, materiales y galería de detalle en revisión privada. |
| 02-01-2027 | Codex | DLC VII, fase 2. Mercancías, Mejoras, guía y cinco reinos jugables frente a Mordor en #30. |
| 01-01-2027 | Codex | DLC VII, fase 1. Ejércitos de Mordor y Guardianes publicados en #29. |
| 01-01-2027 | Codex | Bruma volumétrica en el mar y en las islas. Revisión privada en curso. |
| 31-12-2026 | Codex | PR #27 · DLC IV aprobado para publicación. Barco solo se activa si se puede construir o mover. Verificados los costes de Presagios y los traslados sin madera. |
| 30-12-2026 | Codex | DLC IV · Fase 5. Mazo opcional integrado en partida local con clima, revelación, costes, sonido y guardado. 1.200 partidas simuladas. |
| 30-12-2026 | Codex | DLC IV · Fase 4 aprobada. IA para los 14 presagios, escolta explícita y ajuste de puertos de los Elfos en Lindon y Umbar. 23.040 partidas y 7.680 de contraste marítimo. [Resultados](equilibrio-presagios.md) y ensayo en estrategia.html. |
| 30-12-2026 | Codex | DLC IV · Fase 3 aprobada. Reglas de los 14 presagios y visor en augurios.html. Rohan cambia trigo por lana y Valle permite un cambio 3:1. |
| 30-12-2026 | Codex | DLC IV · Fase 2. Catorce cartas ilustradas, reverso, marco élfico y revelación manual sincronizada con el clima. |
| 29-12-2026 | Codex | DLC IV · El Mazo de Presagios, fase 1. Siete ambientes, nieve adaptada al encuadre, humedad e impactos de lluvia con primer plano de La Comarca. |
| 28-12-2026 | Codex | Umbar · Selección guiada de barcos, confirmación de destino y fondeaderos separados. |
| 28-12-2026 | Codex | Corrección del bloqueo de precarga del mithril y prueba de arranque. |
| 28-12-2026 | Codex | Los Puertos Grises · El paso de Umbar, exploración por loseta, flota móvil y corsario. |
| 28-12-2026 | Codex | Aliados · Presentación breve sobre el tablero con desenfoque y ensayo privado. |
| 28-12-2026 | Codex | Lindon · Minas de mithril, halo azul y elección de materias. Victoria a 14 en partidas nuevas. |
| 28-12-2026 | Codex | Lindon · Tormenta más continua, luz difusa entre las nubes y truenos reservados para las descargas fuertes. |
| 28-12-2026 | Codex | Lindon · Bruma de igual tono sobre mar e islas, relámpagos entre las nubes de la torre y trueno lejano. |
| 28-12-2026 | Codex | Lindon · Siluetas de las dos islas desde el inicio. La bruma retrocede suavemente al llegar sin levantar el terreno. |
| 28-12-2026 | Codex | Lindon · Mar y bruma continuos en las dos islas ocultas. La costa se abre en dos etapas al navegar. |
| 28-12-2026 | Codex | Lindon · Bruma blanca permanente sobre el mar y ante la torre, con el Ojo visible durante la exploración. |
| 28-12-2026 | Codex | DLC III · Exploración de Lindon. El primer barco revela la costa y el segundo descubre la isla. Ensayo guiado y partidas locales con IA. |
| 28-12-2026 | Codex | Suavizado de bordes y mayor detalle de los cantos de los dados en pantallas de alta densidad. |
| 28-12-2026 | Codex | Dados sobre el cristal en todos los modos. Rebotes contra los bordes de la pantalla, giro durante la tirada y ensayo sin guardado. |
| 27-12-2026 | Codex | Lindon · Corregido el corte circular junto a las islas. Oleaje cruzado, espuma y movimiento de los barcos en ambos tableros. |
| 27-12-2026 | Codex | DLC III · Los Puertos Grises, fase 1. Las costas de Lindon para 3–4 jugadores locales, travesías, colonización, IA y guardado, compatible con Aliados. |
| 27-12-2026 | Codex | DLC I opcional en local con 18 aliados, galería 3D y guía. Turnos de IA sin cinemáticas, interfaz estable y menos cálculos al tirar los dados. |
| 26-12-2026 | Codex | Plano de victoria con Barad-dûr a la izquierda y efecto de maqueta en el tablero. |
| 26-12-2026 | Codex | Orientación de los seis emblemas en los fuegos 3D y enfoque del fondo de hasta 2,4 px. |
| 23-12-2026 | Codex | Arco lateral del horizonte, desenfoque suave en planos cercanos y proyección del Ojo sobre el relieve. |
| 23-12-2026 | Codex | Horizonte curvo al acercar el tablero y plano de victoria con fuegos 3D y reflejos en el oleaje. Ensayo con `?final=isengard`. |
| 23-12-2026 | Codex | Contraluz de Barad-dûr sobre el mar, avisos y ventanas con el arte de partida y fuegos de victoria con los seis emblemas. |
| 23-12-2026 | Codex | Diálogos solo en pantalla. Retirada la voz local y su selector sin cambios en música ni efectos. |
| 22-12-2026 | Codex | Fase 2. Voces sin alteración de tono, preferencia por voces locales mejoradas y prueba por reino desde Ajustes. |
| 22-12-2026 | Codex | Fase 2. Entrada continua del terreno y el Nazgûl, puntos de selección sin destello y transición de la bruma al mar. |
| 22-12-2026 | Codex | Fase 2. Selector de reinos sin fundido, música ambiente y voces locales, efectos de caída y vuelo, cima de Barad-dûr en 3D y aro de luz. |
| 21-12-2026 | Codex | Fase 2. «El despertar» abre cada partida nueva con su reparto real. Salto con un toque y acceso directo a guardados. |
| 21-12-2026 | Codex | «El despertar». Se disipa la onda inicial y vuelve el iris animado del atlas con el haz activo desde el primer plano. |
| 21-12-2026 | Codex | Fase 2. Ensayo de entrada «El despertar» con el tablero 3D, sonido y controles de reproducción en una página independiente. |
| 21-12-2026 | Codex | Fase 2. La partida incorpora el relieve aprobado de La Comarca, Lothlórien y Erebor, las ovejas animadas, dos niveles de detalle y soportes para los seis reinos. |
| 21-12-2026 | Codex | Fase 2, comparador. Ovejas animadas, huerto en La Comarca y pasarela bajo el mallorn en Lothlórien. Dos niveles de detalle según el encuadre. |
| 21-12-2026 | Codex | Fase 2, prueba de legibilidad. Comparador en caminos.html con tres regiones, dos niveles de detalle y caminos de cuatro reinos. |
| 21-12-2026 | Codex | Motor gráfico, fase 2. Seis terrenos 3D del tablero, geometría compartida con el atlas e icono de Colonos para iPhone y navegador. |
| 21-12-2026 | Codex | Motor gráfico, fase 1. Mar con oleaje cruzado, rompientes, bruma oscura en Barad-dûr, luz del atlas y sombras adaptadas a móvil en la partida |
| 20-12-2026 | Codex | Atlas 3D de Minas Morgul y La Comarca con tres recintos, relieve corregido, color sRGB y comparación. Prueba interactiva con la cima de Barad-dûr y el haz difuso del Ojo y acceso a las tres losetas originales |
| 19-12-2026 | Codex | Fase 3 de facciones. 168 frases contextuales y pruebas comparativas con y sin narración |
| 19-12-2026 | Codex | Fase 2 de facciones. Ofertas de la IA, relaciones temporales, límites de frecuencia y 12.000 partidas de validación |
| 19-12-2026 | Codex | Confirmación del Nazgûl adaptable, acciones disponibles en dorado, recursos a cero oscurecidos y entrada sin segundo fundido |
| 19-12-2026 | Codex | Estrategias de IA por reino, prioridad de victoria directa y ajuste de Rohan e Isengard con simulaciones reproducibles |
| 19-12-2026 | Codex | Marcadores con placas doradas de Gran Ruta y Ejército, barra de acciones y ventanas con marco común, casco exclusivo de comercio y acción principal dorada |
| 19-12-2026 | Codex | Carga, inicio y configuración contra la máquina con mapa, emblema y selección dorada de reino y rivales |
| 19-12-2026 | Codex | Pausa local de IA, dados e interfaz y salida con opción de recuperar el guardado anterior |
| 19-12-2026 | Codex | Arranque por etapas, primer fotograma con el reloj parado y salto por toque completo. Carga validada por el usuario |
| 18-12-2026 | Codex | Diez modelos sin reducción de malla, barcos compartidos y colisiones ajustadas al puente |
| 18-12-2026 | Claude | Migración: el repo pasa a ser la única fuente de verdad; docs en `docs/` y `AGENTS.md` para Codex. Sin cambios de código |
| 17-12-2026 v13.3 | Claude | Los dados chocan con el tamaño real de poblados, ciudades (cilindro con el radio de la peana y la altura del modelo) y Nazgûl: antes atravesaban Minas Tirith y otras figuras. Si ninguna tirada sale limpia, se elige la que deja más dados en el suelo |
| 16-12-2026 v13.2 | Claude | Copia en GitHub Pages; los .glb van en `assets/models/<id>.glb` y `loadGlb` prueba local o `/_blob/` según el sitio |
| 16-12-2026 v13.1 | Claude | Arreglo: en el móvil la imagen del menú salía a tamaño real |
| 16-12-2026 v13 | Claude | Menú del iPad con el mapa a pantalla completa; precalentado de sombreadores/texturas/figuras antes de la entrada, efectos que no recompilan, resolución adaptativa; haz de Minas Morgul más grande con destello cada vez que vuela el Nazgûl |
| 16-12-2026 v12 | Claude | Ojo en la cima de Barad-dûr entre tinieblas; haz con cono oblicuo; Minas Morgul como desierto; reverso de loseta con volteo; playa llana y sombras más finas; Nazgûl con reflejos; interfaz escalonada; móvil compacto; carga apaisada para iPad |
| 16-12-2026 v11 | Claude | Haz del Ojo visible de verdad; reversos nuevos; entrada nueva (regiones que brotan); playa y lecho con textura; la ilustración de la loseta arroja sombra |
| 16-12-2026 v10 | Claude | Nazgûl, Barad-dûr, Edoras y poblado nuevo (.glb sin agujeros); mirada del Ojo; carga y título nuevos; números dorados; placas de jugador; comercio con arte nuevo |
| 16-12-2026 v9 | Claude | Interfaz con el arte de Gemini; entrada del tablero; figuras teñidas + aro + estandarte; dados con física (cannon.js); Ojo de Sauron, cartas que vuelan, fuegos, sonidos |
| 15-12-2026 v8 | Claude | Bugs: Nazgûl quieto al construir, descarte sin bloqueo, comercio que se quedaba en «pensando…» |
| 15-12-2026 v7 | Claude | Partida guardada (nube de claude.ai + local); «Guardar y salir»; variante «Tablero equilibrado» |
| 15-12-2026 v6 | Claude | Sin z-fighting en las losetas de lejos; horizonte con niebla oscura y mar circular |
| 15-12-2026 v5 | Claude | Losetas recortadas a hexágono exacto; costa en zigzag con playa; agua nueva; etiquetas de puerto siempre visibles |
| 15-12-2026 v4 | Claude | Figuras .glb del usuario (poblado, camino, Minas Tirith, ladrón provisional) |
| 15-12-2026 v3 | Claude | Cartas especiales, reverso de desarrollo, agua 3D con espuma, Ajustes, «calzada» pasa a «camino» |
| 15-12-2026 v2 | Claude | Losetas y cartas del usuario; tablero con hexágonos de vértices laterales |
| 15-12-2026 v1 | Claude | Reglas, IA, 3D, online, personalización local |
