# Hoja de ruta — Expansiones y DLC

Léelo solo cuando el usuario pregunte por expansiones, DLC, variantes de reglas o escenarios.
Todas son opcionales: el juego base sigue siendo el Catan base exacto (ver `decisiones.md`). Cada expansión se activa al crear la partida.

## Requisito antes de empezar cualquiera
- [ ] Cerrar las pruebas pendientes en el móvil y el iPad (`pendientes.md`).
- [ ] Tener el online con Firebase probado con un amigo real (si se quiere online en la expansión).
- Motivo: cada expansión trae reglas nuevas, IA nueva e interfaz nueva. Con el juego base sin probar, no se sabría de dónde viene cada fallo.

## Coste oculto de cada expansión
1. **Reglas** en `Rules` + pruebas en Node (partidas simuladas sin bloqueos).
2. **IA** que sepa jugarla (suele ser lo más caro).
3. **Interfaz en el móvil** (375 px): dónde cabe lo nuevo.
4. **Arte** (cartas, fichas, figuras .glb) y su sitio en `arte.md`.
5. **Online**: que el estado nuevo viaje y se guarde.

## Orden previsto
| # | Expansión | Basada en | Esfuerzo | Estado |
|---|---|---|---|---|
| 1 | Aliados de la Tierra Media | Helpers of Catan | Bajo | Implementada en local |
| 2 | Ampliación 5-6 jugadores | Ampliación 5-6 | Bajo | Idea |
| 3 | Los Puertos Grises | Navegantes | Medio | Lindon y Umbar en local |
| 4 | El Mazo de Presagios | Acontecimientos y estaciones | Opcional | Fase 5 aprobada |
| 5 | Escenarios | Mercaderes y Bárbaros | Medio por escenario | Idea |
| 6 | Corsarios de Umbar | Exploradores y Piratas | Alto | Idea |
| 7 | La Guerra del Anillo | Ciudades y Caballeros | Alto | Idea |
| 8 | La Sombra se Extiende | Leyenda de los Conquistadores | Muy alto | Idea; requiere la 7 |

## Fichas

### 1. Aliados de la Tierra Media
Se activa al crear una partida contra la máquina. Cada reino tiene tres figuras propias con las mismas funciones de construcción, comercio y defensa. Los poderes se alternan sin repartir cartas ni cambiar de personaje entre reinos. El modo online queda fuera de esta versión.

### 2. Ampliación 5-6 jugadores
- **Qué es**: tablero de 30 losetas, más puertos y una fase de construcción especial entre turnos.
- **IA**: casi la misma; solo la fase especial.
- **Interfaz**: 6 marcadores en el móvil no caben en una fila: hay que rediseñarlos.
- **Arte**: ya existen los 6 reinos; faltan figuras (Caras Galadhon, Orthanc, Montaña Solitaria).

### 3. Los Puertos Grises
- **Las costas de Lindon** ya se puede seleccionar contra la máquina. Dos islas de tres losetas, ocho travesías de dos barcos, colonización, guardado e IA. Compatible con Aliados.
- **Exploración**. La niebla se abre en dos pasos. Se puede practicar con `?lindon=1` sin guardar.
- **Siguiente revisión**. Probar en iPhone y iPad la visibilidad de los canales con niebla, el rendimiento y el premio de colonización antes de ampliar el mapa.
- **El paso de Umbar**. Segundo escenario con rutas conectadas, barcos móviles, elección de corsario y descubrimiento por loseta. Ensayo con `?umbar=1`. Ambos escenarios incluyen mithril y victoria a 14 puntos en partidas nuevas.
- **Ideas para después**. Otros archipiélagos, campañas y misiones navales. El modo online sigue fuera de esta fase.

### 4. El Mazo de Presagios

Expansión opcional compatible con el clásico, Aliados y Los Puertos Grises. Los dados físicos se mantienen. El mazo independiente revela una carta cada tres rondas completas.

1. Climatología y estaciones en una escena de ensayo con selector manual. Aprobada.
2. Catorce cartas ilustradas y reverso común con revelación sincronizada con la climatología. Fase visual aprobada en iPhone.
3. Reglas y duración de los catorce efectos aprobadas con los ajustes de Rohan y Valle. Libro interactivo y calendario en `augurios.html`.
4. IA adaptada a los 14 efectos. [Comparativa y cuestiones abiertas](equilibrio-presagios.md). Aprobado el ajuste de los Elfos en ambos mapas marítimos.
5. Integración en partida local, sonido ambiental y optimización. Aprobada el 31-12-2026 con la corrección del botón Barco.

### 5. Escenarios (Mercaderes y Bárbaros)
- **El Viaje del Anillo** (propuesta 17-12-2026): la Comunidad avanza por una pista de ~12 casillas (Comarca → Rivendel → Moria → Lothlórien → Rohan → Cirith Ungol → Monte del Destino). En tu turno puedes pagar provisiones (trigo + lana, o un set por casilla) para que avance; cada aportación da una ficha de Ayuda. El Ojo avanza en una pista paralela con cada 7. Si la Comunidad llega primero, la partida acaba: +2 PV a quien más ayudó y gana quien tenga más PV. Si el Ojo la alcanza: la Comunidad retrocede y quien menos ayudó pierde una ciudad (vuelve a poblado). Algunas casillas tienen evento (Moria: nadie produce mineral un turno). Riesgo: que todos esperen a que paguen los demás; lo frena el premio en PV y el castigo.
- **Motor compartido**: la «amenaza que avanza» sirve también para La Guerra del Anillo. Hacer antes este escenario sirve de prueba.
- Pescadores del Anduin.
- Caravanas de enanos.
- Cada escenario es un mini proyecto.

### 6. Corsarios de Umbar (Exploradores y Piratas)
- **Qué es**: misiones con barcos; los corsarios hacen de Nazgûl en el mar.
- Requiere tener antes Los Puertos Grises.

### 7. La Guerra del Anillo (Ciudades y Caballeros)
- **Qué es**: mercancías (pergamino, tela, monedas), mejoras de ciudad y caballeros que se activan; los ejércitos de Sauron avanzan por el camino de Mordor en lugar de los bárbaros.
- **Propuesta 17-12-2026**: las ciudades en Lothlórien dan pergamino, en la Comarca tela y en Erebor monedas. Hay 3 ramas de mejora (Comercio, Consejo Blanco y Saber de Rivendel) y el nivel 4 da metrópoli (+2 PV). Los caballeros pasan a ser Guardianes (3 niveles; se activan con trigo). Un dado de evento mueve el ejército desde Barad-dûr. Cuando llega, su fuerza es el número de ciudades y se compara con los Guardianes activos. Si gana la defensa, el que más aportó se lleva «Defensor de la Tierra Media» (PV). Si pierde, el que menos aportó baja una ciudad a poblado. Las cartas de progreso sustituyen a las de desarrollo y se juega a 13 PV.
- **Por fases**: 1) solo ejércitos + Guardianes; 2) mercancías y mejoras; 3) metrópolis y cartas de progreso.
- **IA**: la más difícil de todas.
- **Interfaz**: la que más llena el móvil (mercancías, mejoras, caballeros).
- Solo cuando todo lo anterior esté estable.

### 8. La Sombra se Extiende (Leyenda de los Conquistadores)
- **Original**: 3 capítulos encadenados sobre Ciudades y Caballeros. Los invasores desembarcan y avanzan por el tablero; las regiones que ocupan dejan de producir y se lucha con los caballeros. Si ocupan demasiadas regiones, pierden todos. Capítulo 2: ámbar, vino, fundiciones (cañón +1) y granjas de caballos (caballería que sale de tu red). Capítulo 3: liberar 16 fuertes antes de que lleguen refuerzos.
- **Propuesta 17-12-2026**:
  - Cap. 1 «Resistid»: orcos de Mordor y corsarios de Umbar desembarcan y avanzan hacia el oeste. El dado de dirección se orienta desde Mordor.
  - Cap. 2 «Detened a la Sombra»: mithril y miruvor en lugar de ámbar y vino; Forjas de Erebor (cañón); los Rohirrim son la caballería.
  - Cap. 3 «Liberad la Tierra Media»: fortalezas que tomar (Dol Guldur, Orthanc, Cirith Ungol, Minas Morgul…).
- **Riesgo**: es semicooperativa y se puede perder entre todos, así que la IA tiene que colaborar contra la Sombra y a la vez competir. Es lo más difícil de todo el proyecto.

## Decisiones tomadas
- 29-12-2026 · Los presagios acompañan a los dados y conservan su física.
