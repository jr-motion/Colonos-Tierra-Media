# Arte del juego

Cómo llega arte nuevo: el usuario lo sube a `assets/entrada/` (desde la web de GitHub) y pide integrarlo. El agente lo procesa, lo coloca en su carpeta, actualiza esta tabla y borra la entrada.

## Ya integrado (carpeta `assets/`)
Los .glb están en `assets/models/<id>.glb`; el `<id>` es el que aparece abajo (antes, en claude.ai, se cargaban como `/_blob/<id>`).

| Elemento | Archivo | Origen |
|---|---|---|
| 6 losetas (bosque, pastos, sembrados, colinas, montañas, desierto) | `assets/tiles/*.jpg` 512×512 | lámina del usuario, recortada |
| 5 cartas de materia prima | `assets/cards/{wood,sheep,wheat,brick,ore}.webp` 360×554 | usuario |
| 5 cartas de desarrollo | `assets/cards/{knight,road,plenty,monopoly,vp}.webp` | usuario |
| Gran Ruta Comercial, Gran Ejército de Caballería | `assets/cards/{longest,army}.webp` | usuario |
| Tarjeta de costes de construcción | `assets/cards/costs.webp` (botón del martillo) | usuario |
| Reverso verde (materias primas) | `assets/cards/back.webp` 360×554 con esquinas transparentes (mitad inferior = superior girada) | usuario, 16-12-2026 |
| Reverso granate (desarrollo) | `assets/cards/back-dev.webp` 360×554 con esquinas transparentes | usuario, 16-12-2026 |
| Poblado (todos los reinos), estilo nuevo | `4e65a6abea5018f09efd0bfc7aaf5501` (poblado2.glb, 8K tri, 422 KB) | usuario, 16-12-2026 |
| Nazgûl (ladrón) | `07744d9a109eb508524b2b2c5cb602f9` (nazgul.glb, 9K tri, 350 KB) | usuario, 16-12-2026 |
| Barad-dûr (ciudad de Mordor), estilo nuevo | `51ed15ff784fb8ba2a3817799d46e8b1` (barad-dur.glb, 10K tri, 504 KB) | usuario, 16-12-2026 |
| Edoras (ciudad de Rohan) | `84d087dc14a0bee2b935e2b68e643867` (edoras.glb, 10K tri, 556 KB) | usuario, 16-12-2026 |
| Camino (todos los reinos) | `314eb67822681773a25a93dc81c6930b` (calzada.glb, 3,2K tri, 320 KB) | usuario |
| Ciudad de Gondor (Minas Tirith) | `9047bd6d111de413c0382cc1850dfe92` (minas_tirith.glb, 7,9K tri, 383 KB) | usuario |
| Torre del Ojo (solo la cima, al fondo) | `54d56d7e6d299437296c8cf723be1087` (mordor.glb, la primera Barad-dûr) | usuario |
| Desierto = Minas Morgul | `assets/tiles/desert.jpg` | usuario, 16-12-2026 |
| Reverso de las losetas | `assets/tiles/back.jpg` (hexágono normalizado como las losetas) | usuario, 16-12-2026 |
| Fondo del menú en iPad y pantallas anchas (≥ 3:5) | `title-land.webp` 2048×1536 (mapa de la Tierra Media sin barra) | usuario, 16-12-2026 |
| Pantalla de carga apaisada (iPad y pantallas ≥ 3:4) | `loading-land.webp` (2048 px, barra vaciada) + `loading-land-fill.webp` (relleno dorado 865×47) | usuario, 16-12-2026 |
| Pantalla de carga y título | `loading-bg.webp` (fondo vertical 1449×2576 con la barra vaciada), `loading-fill.webp`, `loading-blur2.jpg`, `logo.webp`, `title-top.webp` | usuario, Gemini (16-12-2026) |
| Números dorados 0-10 | `assets/num/0..10.webp` (alto 128; el 0 sale del 10) | usuario, 16-12-2026 |
| Placa de jugador vacía (9-slice) + etiquetas | `plaque.webp`, `tag-ruta.webp`, `tag-ejercito.webp` | usuario, 16-12-2026 |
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
| Figuras 3D: ciudades de Lothlórien, Isengard y Erebor; camino y Minas Tirith con el estilo nuevo (opcional) | Alta | las ciudades que faltan siguen siendo provisionales hechas con código. **Orthanc debe distinguirse por la silueta**: torre lisa de obsidiana con 4 cuernos arriba dentro del anillo de muralla de Isengard, sin ojo, sin fuego ni pinchos. Minas Tirith y el camino se redujeron con la receta antigua y no se tienen los originales |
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
  - El usuario genera con Tencent Hunyuan3D (mínimo 50K triángulos). **Se mandan tal cual y el agente las reduce** a ~8K triángulos y texturas de 1024 px con gltf-transform. Objetivo final: <1 MB por figura.
  - Receta: `weld` → `simplify` con error 0,006, sin bloquear bordes, hasta 8-10K → texturas webp 1024 (calidad 82) → materiales a dos caras. **Sin `quantize` y sin error alto**: la receta antigua (error 0,03) plegaba la malla y salían agujeros. Comprobar tras reducir: 0 aristas de borde y pocas aristas no-manifold. El camino se deja en ~3K (hay hasta 60 en mesa).
  - **Guardar los .glb originales** (fuera de Pages o en `assets/originales/`): sin ellos no se puede volver a reducir una figura.
  - El reino se distingue por la peana (poblado/ciudad) o la franja (camino) de su color, que el código ajusta al tamaño de la figura.
- Reinos y colores: Gondor (blanco), Rohan (verde), Mordor (rojo), Lothlórien (azul), Isengard (negro), Erebor (naranja). Ciudades: Minas Tirith, Edoras, Barad-dûr, Caras Galadhon, Orthanc, la Montaña Solitaria.
