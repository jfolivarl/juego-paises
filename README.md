# Conexión de países

Juego de geografía en el navegador. Se iluminan dos países en el mapa y hay que encontrar la ruta terrestre más corta entre ellos, país a país.

## Cómo se juega

1. Se muestran el país de origen y el de destino.
2. Escribe en el buscador el siguiente país de la ruta, o pulsa directamente sobre el mapa.
3. Cada país debe limitar con el último que has aceptado. Si no, aparece en gris transparente como fallo.
4. Al llegar al destino se muestra el resumen: tu ruta frente a la ruta más corta, con el número de saltos (fronteras cruzadas) y los fallos.

## Estructura del repositorio

Todos los archivos están en la raíz, sin subcarpetas.

| Archivo | Contenido |
| --- | --- |
| `index.html` | Estructura de la página, metaetiquetas y sprite de iconos |
| `style.css` | Estilos (tema oscuro fijo, diseño adaptable) |
| `main.js` | Interfaz: mapa, buscador, botones y resumen |
| `grafo.js` | Lógica pura: grafo, ruta más corta y estado de la partida |
| `countries.js` | Datos: países, banderas, identificadores del mapa y fronteras |
| `manifest.webmanifest` | Instalación como aplicación |
| `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `apple-touch-icon.png` | Iconos |

## Cómo actualizar los datos

- **Añadir un país:** añadir una entrada en `PAISES` (código ISO 3166-1 alfa-2, nombre, id numérico ISO 3166-1).
- **Añadir o quitar una frontera:** editar el par en `FRONTERAS`. Las fronteras se usan en ambos sentidos.
- **Territorios de ultramar:** se tratan como su país. Por ejemplo, la Guayana Francesa cuenta como Francia, y por eso Brasil conecta con Francia.
- **Túnel del Canal:** se incluye como frontera Francia–Reino Unido.
- **Islas:** están incluidas. Se conectan por cruces marítimos cortos (sección `Cruces marítimos` de `FRONTERAS`). Cada cruce cuenta como un salto.

## Datos externos

- Mapa: Leaflet 1.9.4 desde cdnjs, con `topojson-client` desde jsDelivr y datos `world-atlas` (50 m).
- Mapas base: Sin fondo, Relieve (OpenTopoMap, CC-BY-SA) y OpenStreetMap.
- Banderas: flagcdn.com.

Sin conexión no carga el mapa, pero el buscador y la partida siguen funcionando.

## Controles

- Cuadro de búsqueda arriba: escribe el país y pulsa Enter o un resultado. También puedes pulsar un país del mapa.
- Menú (arriba a la derecha): ruta, saltos, fallos, deshacer, ver solución, mapa base y pantalla completa.
- Botones redondos + y − a la derecha; abajo a la izquierda, el botón N (vista inicial), la escala y el autor en la misma línea.
