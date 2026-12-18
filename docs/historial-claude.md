# Historial: de claude.ai a GitHub + ChatGPT/Codex (18-12-2026)

Resumen de la conversación en la que se decidió migrar, y del contexto que tenía Claude sobre el usuario y el proyecto.

## Contexto del usuario y del proyecto
- Quiere un juego como Catan (mismas reglas) en 3D con animaciones, para jugar solo contra la máquina y online con sus amigos.
- Temática del Señor de los Anillos. Hace su propio arte (losetas, cartas, reversos, interfaz con Gemini) y genera las figuras 3D con Tencent Hunyuan3D (mínimo 50K triángulos; hay que reducirlas).
- Los jugadores no personalizan nada: el arte lo integra el agente. Como mucho, una opción de pruebas solo para él.
- Quiere añadir expansiones más adelante (ver `hoja-de-ruta.md`).
- Quiere un proyecto eficiente: un `plan.md` que derive a los demás .md, para que cada chat nuevo sepa qué hacer.
- Juega desde GitHub Pages (jr-motion.github.io/Colonos-Tierra-Media). No usaba el artifact de claude.ai para jugar.
- **No lo va a publicar**: lo jugará sobre todo solo y sin conexión, y con sus amigos y como mucho alguna persona más.
- Tiene el título de FP superior de Realización audiovisual; criterio visual exigente: las pruebas en su móvil y su iPad son las que mandan.

## Decisiones de la migración
1. **El repo de GitHub es la única fuente de verdad**: código y docs (`AGENTS.md` + `docs/`). Se descartó tener los .md en el proyecto de ChatGPT porque el chat de ChatGPT no puede editar los archivos de su proyecto y Codex no los ve: habría que resubirlos a mano tras cada tarea.
2. **Herramientas**: Codex edita el repo y abre PR; el chat de ChatGPT (proyecto con la app de GitHub conectada, solo lectura) sirve para planificar y revisar. El usuario fusiona.
3. **Se abandona el artifact de claude.ai.** Hay que quitar del código lo que dependía de él: `window.claude` (`room` para el online, `db` para la partida en la nube, `user` para saber si es el propietario) y la carga de .glb desde `/_blob/`.
4. **Prioridad: jugar sin conexión.** Convertir el juego en PWA (instalable, con caché de todo, three.js y cannon.js incluidos en el repo en vez de jsdelivr).
5. **Personalización** (pruebas de arte en el navegador, IndexedDB): fuera de claude.ai no hay forma de saber quién es el propietario. Opciones: activarla con `?dev=1` (suficiente: solo cambia el navegador de quien la usa) o quitarla, porque subir el arte al repo y verlo en Pages ya cumple su función. **Pendiente de decidir.**
6. **Online con amigos: Firebase, más adelante.** Dos caminos:
   - Anfitrión como árbitro (como ahora): el anfitrión aplica `Rules` y escribe el estado; los invitados escriben acciones. Rápido y suficiente entre amigos. Si el anfitrión se va, la partida se para.
   - Servidor árbitro: `rules.js` ya corre en Node, así que encaja en Cloud Functions (exige plan Blaze, de pago por uso) o en Cloudflare Durable Objects / PartyKit. Más robusto y más trabajo.
   - Firebase gratuito (Spark): tope de 100 conexiones simultáneas en Realtime Database y, si se pasa un límite, la app se desactiva sin cobrar. De sobra para amigos. Reglas de seguridad desde el primer día. Con Firebase Auth se resuelve también la partida guardada en la nube y lo del propietario.
   - **Pendiente de decidir.**
7. **Publicar al público, descartado**: los nombres de Tolkien («Tierra Media» es marca de Middle-earth Enterprises, que ha mandado cartas de cese a proyectos gratuitos de fans) y Catan (marca y arte protegidos; han actuado contra clones) arriesgan una retirada. Si algún día se quiere, haría falta una versión con tema original (los nombres y el arte ya están separados: `CARD_DEFS`, `assets/`).
8. Se valoró trabajar con Claude y Codex a la vez (reparto por archivos y revisión cruzada de PR). Es viable, pero el usuario eligió pasarlo todo a ChatGPT/Codex.

## Cómo trabajaba Claude (para mantener el nivel)
- Leía `plan.md` y `pendientes.md` al empezar y actualizaba pendientes, versiones y decisiones al acabar.
- Probaba siempre: reglas en Node con 300 partidas simuladas y lo visual con Playwright (Chrome con swiftshader, 400×820), sirviendo el juego en un origen falso y con jsdelivr redirigido a copias locales (ver `tecnico.md`, «Pruebas»).
- Un chat por bloque de trabajo.
