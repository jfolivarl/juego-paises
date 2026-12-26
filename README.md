# Conexión de países

Juego de geografía: se iluminan dos países y hay que encontrar la ruta terrestre más corta entre ellos, escribiendo un país vecino cada vez o tocándolo en el mapa.

## Modos

- **Fácil:** mapa con relieve o OpenStreetMap debajo, para ver el terreno y las calles.
- **Medio:** mapa de países sin nombres.
- **Difícil:** solo se ven los países de tu ruta, sin ningún otro país en el mapa.

## Cómo se juega

1. Escribe el nombre de un país vecino del que estás (el buscador muestra la bandera).
2. Un punto verde significa que el país conecta; un punto rojo, que no conecta con el país actual.
3. Llega al destino para ver el resumen: tu ruta, la mejor ruta posible y la puntuación.

Puntuación: 1000 puntos, menos 80 por cada fallo, menos 60 por cada país de más respecto a la ruta óptima.

## Archivos

- `index.html`: estructura de la página.
- `style.css`: estilos (paleta oscura, sin degradados).
- `countries.js`: países (código, nombre, id numérico) y fronteras terrestres y cruces marítimos cortos.
- `grafo.js`: lógica del juego (grafo, ruta más corta y partidas).
- `main.js`: mapa Leaflet, globo 3D (se carga solo al pulsar 3D), buscador, modos y ranking.
- `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png`: icono y datos para instalarlo como app.

## Datos y tecnologías

- Fronteras: [world-atlas](https://github.com/topojson/world-atlas) (110 m), con [topojson-client](https://github.com/topojson/topojson-client).
- Mapa: [Leaflet](https://leafletjs.com/).
- Globo 3D: [globe.gl](https://globe.gl/).
- Mapas base: [OpenTopoMap](https://opentopomap.org/) y [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Actualizar

- Para cambiar países o fronteras, edita `countries.js`.
- El ranking se guarda en el propio navegador (localStorage).

Autor: Juan Felipe Olivar Londoño
