# Conexión de países

Juego de geografía: se iluminan dos países y hay que encontrar la ruta terrestre más corta entre ellos, escribiendo un país vecino cada vez.

## Modos

- **Mapa base oscuro:** los países sobre un mapa oscuro con sus nombres.
- **Solo silueta:** países en azul oscuro sobre un fondo azul oscuro, sin mapa de fondo.

## Cómo se juega

1. Escribe el nombre de un país vecino del que estás. El buscador muestra la bandera.
2. Un punto verde significa que el país conecta; un punto rojo, que no conecta con el país actual.
3. Llega al destino para ver el resumen: tu ruta, la mejor ruta posible, cuántos países te habrías ahorrado y la puntuación.

Puntuación: 1000 puntos, menos 80 por cada fallo y menos 60 por cada país de más respecto a la ruta óptima.

## Archivos

- `index.html`: estructura de la página.
- `style.css`: estilos (paleta oscura, sin degradados).
- `countries.js`: países (código, nombre, id numérico) y fronteras terrestres y cruces marítimos cortos.
- `grafo.js`: lógica del juego (grafo, ruta más corta y partidas).
- `main.js`: mapa Leaflet, buscador, modos, resultado, confeti y ranking.
- `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png`: icono y datos para instalarlo como app.

## Datos y tecnologías

- Fronteras: [world-atlas](https://github.com/topojson/world-atlas) (110 m), con [topojson-client](https://github.com/topojson/topojson-client).
- Mapa: [Leaflet](https://leafletjs.com/).
- Mapa base oscuro: [CARTO](https://carto.com/attributions) con datos de [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Actualizar

- Para cambiar países o fronteras, edita `countries.js`.
- El ranking se guarda en el propio navegador (localStorage).

Autor: Juan Felipe Olivar Londoño
