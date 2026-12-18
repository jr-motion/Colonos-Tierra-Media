# AGENTS.md — Colonos de la Tierra Media

Juego estilo Catan en 3D (Three.js 0.147 + cannon.js 0.6.2, sin compilación) con temática del Señor de los Anillos. Se juega en GitHub Pages: sobre todo solo contra la IA y sin conexión; a veces online con unos pocos amigos. **Uso privado: no publicar ni anunciar** (ver `docs/decisiones.md`).

## Antes de cada tarea
1. Lee `docs/plan.md` y `docs/pendientes.md`.
2. Si tocas código, lee `docs/tecnico.md`. Si es arte, `docs/arte.md`. Si son reglas o nombres, `docs/decisiones.md`.
3. Si no te dicen otra cosa, haz la **primera tarea sin marcar** de `docs/pendientes.md`.
4. `docs/hoja-de-ruta.md` (expansiones) solo si preguntan por expansiones, DLC, variantes o escenarios.

## Al terminar cada tarea (en la misma PR que el código)
- `docs/pendientes.md`: marca lo hecho y añade lo nuevo.
- `docs/plan.md`: una línea en la tabla de versiones.
- `docs/decisiones.md`: las decisiones nuevas y su motivo.
- Ideas futuras a `docs/ideas.md`, nunca a pendientes.

## Reglas fijas
- Reglas = **Catan base exacto**. Cualquier cambio de reglas va como expansión o variante opcional.
- Usa los nombres temáticos de `docs/decisiones.md` (camino, Nazgûl, Gran Ruta Comercial…).
- El arte del usuario se integra como diseño por defecto en `assets/`. Si llega a `assets/entrada/`, procésalo (ver `docs/arte.md`) y mueve el resultado a su carpeta.
- Modelos .glb: reducir a ~8-10K triángulos y texturas de 1024 px con la receta de `docs/arte.md`; van en `assets/models/`. **Guarda el original** en `assets/originales/` (o pide al usuario que lo guarde).
- Losetas nuevas: normalizar a hexágono regular de 512 px como dice `docs/tecnico.md`.
- **Prueba antes de dar algo por hecho**: reglas en Node (300 partidas, recursos = 19 por tipo, sin bloqueos) y lo visual con Playwright a 400×820 (móvil). El usuario da el visto bueno final en su móvil.
- No cambies versiones de three.js ni cannon.js sin motivo: el código usa la API de three 0.147 (UMD, `examples/js`).
- Una tarea por PR. No empieces otra si hay una PR abierta sin fusionar.

## Historia
El proyecto nació en claude.ai (hasta el 18-12-2026). En los docs quedan menciones a «artifact», `/_blob/<id>`, `upload_asset`, `publish_files` y `window.claude` (`room`, `db`, `user`): **son históricas**. Hoy el repo es la única fuente de verdad. Contexto de la migración en `docs/historial-claude.md`.

## Estructura
`index.html` · `js/` (rules, ai, scene, app, cards, sfx) · `assets/` (cards, tiles, ui, dice, num, models) · `docs/`.
