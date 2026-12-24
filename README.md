# Inmigración en España

Globo terráqueo interactivo con la **población extranjera residente en España por país de nacionalidad, de 2002 a 2026**.

![Globo con flechas desde cada país hasta España, ranking y línea temporal](docs/captura.png)

## Qué se puede hacer

- Girar y acercar el globo, y ver una flecha por país con grosor proporcional a sus residentes.
- Recorrer los años con la línea temporal o con el botón de reproducir.
- Filtrar por continente y abrir la ficha de cualquiera de los 52 países.
- Usarlo con ratón, pantalla táctil o teclado.

## Los datos

Salen de una única fuente oficial: la [Estadística Continua de Población del INE, tabla 56936](https://www.ine.es/jaxiT3/Tabla.htm?t=56936).

- Son **residentes a 1 de enero** de cada año, no llegadas.
- Cuentan por nacionalidad: quien obtiene la española deja de aparecer.
- Los países que el INE agrupa en «Otro país de…», Oceanía y los apátridas no tienen flecha, pero sí suman en los totales.
- Un script valida los datos con Zod antes de generar el JSON: años completos, sin negativos, códigos presentes en el mapa y sumas que cuadran con el total.

El mapa es [world-atlas](https://github.com/topojson/world-atlas), a partir de Natural Earth.

## Cómo está hecho

Sitio estático en **TypeScript** con **D3** y **SVG**, sin framework ni servidor. Los datos se precalculan.

| Carpeta      | Contenido                                          |
| ------------ | -------------------------------------------------- |
| `scripts/`   | Descarga del INE y conversión de CSV a JSON        |
| `src/data/`  | Esquemas, carga y consultas                        |
| `src/state/` | Estado central (patrón Observer)                   |
| `src/globe/` | Proyección, países y flechas                       |
| `src/ui/`    | Paneles, filtro y línea temporal                   |
| `tests/e2e/` | Pruebas de navegador, con accesibilidad (axe-core) |

La interfaz lanza acciones, el estado avisa y el globo y los paneles se redibujan: los datos van siempre en una dirección.

## Ponerlo en marcha

Hace falta Node.js 24.

```powershell
npm ci
npm run dev        # servidor de desarrollo
npm test           # pruebas unitarias
npm run test:e2e   # pruebas de navegador
npm run build      # versión de producción en dist/
```

Para actualizar los datos: `npm run data:descargar` y después `npm run data`.
