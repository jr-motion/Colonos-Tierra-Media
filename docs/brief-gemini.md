# Colonos de la Tierra Media — Brief de diseño para Gemini

Nota (18-12-2026): Gemini (Nano Banana 3) ya genera fondos transparentes, así que el fondo magenta de abajo ya no hace falta. El arte nuevo se sube a `assets/entrada/` del repo.

Sube SIEMPRE junto al prompt 2-3 imágenes de referencia (una carta, un reverso, la paleta) para que mantenga el estilo.

## Reglas para todas las imágenes
- Fondo transparente (antes: magenta puro #FF00FF). Nada de sombras proyectadas sobre el fondo.
- **Un elemento por imagen**, centrado, con margen del 10 %.
- **Sin texto** salvo en el logo. Gemini escribe mal: los números, letras y puntos los pone el juego con código.
- Mismo estilo en toda la serie: ilustración pintada a mano, fantasía medieval, ornamento celta/élfico dorado, como las cartas y losetas que ya existen.

## Estilo (pégalo al inicio de cada prompt)
> Estilo: ilustración de juego de mesa de fantasía medieval inspirada en la Tierra Media, pintada a mano, ornamentos celtas y élficos grabados en oro envejecido, pergamino crema, verde bosque oscuro y granate. Bordes limpios, legible en pequeño en un móvil. Fondo transparente, sin sombra en el fondo, sin texto, sin marca de agua.

## Paleta (de la interfaz)
| Uso | Color |
|---|---|
| Fondo | #0f1316 |
| Paneles | #161b20 |
| Oro (principal) | #d4a73a (degradado #e2bb55 → #b88a26) |
| Texto sobre oro | #1d1508 |
| Pergamino / texto | #f1e8d2 |
| Texto suave | #b9ad92 |
| Rojo (6 y 8, alertas) | #c0392b |

Tipografías del juego: **Cinzel** (títulos) y **Alegreya Sans** (texto).

Reinos: Gondor blanco · Rohan verde · Mordor rojo · Lothlórien azul · Isengard negro · Erebor naranja.

---

Lo ya hecho (logo, fondos, iconos de acción, botones, dados, emblemas) está en `arte.md`. Pendiente de este brief:

## Iconos de materias primas — prioridad baja
5 iconos 512×512, en una sola cuadrícula. Que se parezcan a los de la tarjeta de costes.
> [estilo] Cuadrícula de 5 iconos de recursos, mismo estilo: troncos de madera, ladrillos de arcilla rojiza, ovillo/oveja de lana, gavilla de trigo dorado, roca de mineral gris con vetas. Separados y con mucho espacio entre ellos.

## Ficha de puerto (base) — prioridad media
UNA imagen 512×512. El «3:1» o «2:1» y el icono de la materia se ponen por código.
> [estilo] Ficha de puerto de juego de mesa: escudo de madera con un pequeño barco élfico de vela blanca en la parte superior y un espacio liso vacío abajo. Sin texto.

## Fichas de acción sin texto — solo si hacen falta
Si los rótulos de la barra de acciones no se leen en el móvil: las mismas 8 fichas (`act-*`) con el icono y el coste, sin el nombre.

## Icono de la app (PWA)
> [estilo] Icono cuadrado de aplicación: el emblema hexagonal dorado con el árbol blanco, sobre fondo verde bosque oscuro, sin texto, que se lea bien a 48 px.
1024×1024, se reduce a 512 y 192.

## Ojo con los emblemas
Son símbolos muy reconocibles de Tolkien: para uso privado no hay problema; si algún día se publicara, harían falta versiones propias.

## Cómo entregarlo
- PNG a máxima resolución, tal cual sale de Gemini, a `assets/entrada/` del repo.
- Nombre del archivo = lo que es (ficha-puerto, icono-app, recursos…).
- El agente recorta, reduce, lo mete en `assets/ui/` y lo prueba en móvil.
