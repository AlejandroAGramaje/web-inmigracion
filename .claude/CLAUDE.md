# CLAUDE.md — Inmigración en España interactiva

Este archivo lo lee Claude Code al empezar cada sesión. Mantenlo actualizado al cerrar cada fase.

## 0. ⚠️ REGLA PRINCIPAL: terminar la web

**El objetivo es acabar y publicar el proyecto.** Claude escribe el código; yo decido, pruebo y doy el visto bueno.

- Implementa las tareas completas, con sus tests, sin esperar a que las programe yo.
- Elige la solución más sencilla que cumpla el objetivo. Lo que no haga falta para la versión 1 va a "Extras".
- Pregunta solo por decisiones de producto o difíciles de deshacer. En lo demás, elige lo razonable y dímelo.
- Nunca inventes datos ni des por bueno algo sin comprobarlo.
- Pide permiso antes de fusionar en `main` o publicar.

## 1. Cómo quiero que trabajes

Soy estudiante de Ingeniería Informática y el proyecto es para mi portfolio. **Háblame siempre en español.**

- Respuestas cortas: qué has hecho, qué he de mirar y qué viene después.
- Sin preguntas de examen ni lecciones, salvo que las pida.
- Explica en una o dos frases las decisiones importantes, para que pueda defenderlas en una entrevista.
- Código legible, con comentarios que expliquen el porqué.

## 2. El proyecto

Web interactiva que muestra la **población extranjera residente en España por país de nacionalidad (2002-2026)**:

- Globo terráqueo 3D (proyección ortográfica) que se gira arrastrando y se acerca con la rueda.
- Flechas curvas desde cada país hasta España, **coloreadas por continente** y con grosor proporcional a los residentes, con animación de "flujo".
- Panel con el año, el total de extranjeros, el % sobre la población total y el ranking de los 10 primeros países.
- Ficha de país con una mini gráfica de su evolución.
- Línea temporal (2002-2026) con hitos históricos y **botón de play** (el prototipo no lo tenía).
- Filtro por continente: Todos, Europa, América, África y Asia.

**Diseño de referencia:** `design/` (variante "Aurora Final 3 - Continentes", en HTML y PNG), con sus colores y medidas ya pasados a
`src/styles/tokens.css`. Es un **prototipo**: hay que
reproducir su aspecto, **no copiar su estructura interna** (todo en un archivo, datos mezclados con el código).

⚠️ **Los datos del prototipo son inventados.** Nunca reutilices esas cifras.

## 3. Entorno de desarrollo

- **Windows nativo, sin WSL.** Terminal: **PowerShell**. Da siempre los comandos para PowerShell
  (por ejemplo `curl.exe` en lugar de `curl` y rutas con `\`).
- Git for Windows y GitHub CLI (`gh`), ya autenticado con `gh auth login`.
- VS Code con la extensión de Claude Code.
- **Node.js 24 LTS** y npm. Migraremos a Node 26 cuando sea LTS: hay que cambiarlo a la vez en `package.json` (`engines`), el CI y el `Dockerfile`.
- El CI y Docker se ejecutan en **Linux**: cuidado con las mayúsculas en los imports y con los saltos de línea (`.gitattributes` con `eol=lf`).

## 4. Stack decidido

Justificación completa en `docs/estudio-tecnologico.md`.

| Área                | Elección                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| Arquitectura        | Sitio **estático** sin backend; los datos se precalculan al construir                                      |
| Lenguaje            | **TypeScript** estricto                                                                                    |
| Interfaz            | **TS puro + módulos**                                                                                      |
| Visualización       | **D3** (`d3-geo`, `geoOrthographic`, `geoInterpolate`, escalas) dibujando en **SVG**; plan B: Canvas       |
| Mapa                | TopoJSON **world-atlas 110m**, servido localmente (no desde CDN) + `topojson-client`                       |
| Validación de datos | **Zod**                                                                                                    |
| Construcción        | **Vite 8**, npm (`package-lock.json`, `npm ci` en CI)                                                      |
| Calidad             | **ESLint + typescript-eslint + Prettier**; Husky + lint-staged + commitlint                                |
| Tests               | **Vitest** (unitarios e integración) y **Playwright** (E2E, regresión visual y accesibilidad con axe-core) |
| Git                 | **GitHub Flow**, Conventional Commits, SemVer, squash merge                                                |
| CI/CD               | **GitHub Actions** (runners de GitHub); Dependabot                                                         |
| Publicación         | **Servidor propio** (Debian) con Docker, GHCR y **Caddy** (HTTPS). Se monta en la última etapa             |

## 5. Decisiones

**Tomadas:**

- **Interfaz:** TypeScript puro + D3, sin framework.
- **TypeScript 6**, porque typescript-eslint exige `<6.1.0`.
- **Script de datos:** TypeScript, para compartir tipos y esquemas con la app.
- **Publicación:** en mi propio servidor, no en GitHub Pages. Se deja para la última etapa.
- **Datos:** una sola tabla del INE (56936), de 2002 a 2026. Oceanía, apátridas y "Otro país de…" cuentan en los totales, sin flecha.

## 6. Estructura de carpetas (objetivo)

```text
.github/workflows/ci.yml · .github/dependabot.yml
data/raw/              CSV originales del INE, NUNCA se editan a mano
scripts/build-data.ts  CSV → JSON validado con Zod
public/data/           inmigracion.json + world-110m.json
src/data/              tipos, esquema, carga, interpolación (puro)
src/state/             estado central de la app (puro, patrón Observer)
src/globe/             proyección, países y flechas (D3)
src/ui/                paneles, ranking, línea temporal y filtros
src/styles/            tokens.css (diseño) + estilos
src/main.ts            punto de entrada: solo conecta las piezas
src/tests/unit/ · tests/e2e/
docs/adr/              registro de decisiones (ADR)
docs/estudio-tecnologico.md
deploy/                compose.yaml, Caddyfile, script de actualización
design/                prototipo de referencia (no se despliega)
Dockerfile · nginx.conf · .dockerignore · .gitattributes
```

## 7. Reglas de código

- **TypeScript en modo `strict`**, sin `any`, con `forceConsistentCasingInFileNames`.
- **Regla de dependencias:** `ui/` y `globe/` pueden importar `state/` y `data/`, nunca al revés. `data/` y `state/` son **funciones puras** y no tocan el DOM.
- **Flujo de datos en una sola dirección:** evento → acción sobre el estado → el estado notifica → globo y paneles se redibujan. Nadie modifica el estado por su cuenta.
- Los **datos externos se validan con Zod** en ejecución. Los tipos de TS no existen en tiempo de ejecución.
- Identificadores en **español y sin tildes ni ñ** (`pais`, `residentes`, `anio`), coherentes con el dominio.
- **Colores y tipografía solo desde los tokens CSS** (`src/styles/tokens.css`). Nada de valores hexadecimales sueltos.
- **Accesibilidad:** navegación por teclado, etiquetas `aria` y contraste suficiente.
- **No añadas dependencias sin justificarlo** y preguntarme antes.
- Vite borra los tipos sin comprobarlos, así que el CI ejecuta `tsc --noEmit`.

## 8. Datos

- La medida es el **stock**: residentes extranjeros a 1 de enero por nacionalidad. No son llegadas, y la interfaz debe dejarlo claro.
- Fuente única: INE, Estadística Continua de Población, **tabla 56936** (2002-2026, 52 países, sin huecos en los eneros).
  CSV: `https://www.ine.es/jaxiT3/files/t/csv_bdsc/56936.csv`
- Filas que se usan: `Todas las edades`, sexo `Total`, periodo `1 de enero de …`. Incluye `Total` (población de España) y `Extranjera`.
- Formato: UTF-8 con BOM, separador `;`, punto de miles y `""` para valores ausentes.
- **No se usa la tabla 03005** del Padrón: acaba en 2020 y mezclarla crearía una ruptura de serie. Por eso la web empieza en 2002 y no en 1998.
- El CSV completo pesa unos 25 MB: en `data/raw/` se guarda solo el extracto de los eneros, generado por script.
- Países con **ISO 3166-1 numérico como texto** (`"504"` para Marruecos), igual que los `id` de world-atlas.
- Zod comprueba que no falte ningún año, que no haya negativos y que cada código exista en el mapa.
- Comprobado el 19-12-2026: las cifras de 2026 son definitivas y coinciden con el Censo Anual del INE (24-11-2026): 7.278.134 extranjeros y 49.618.622 habitantes.
- "Otro país de…", Oceanía y apátridas no tienen flecha, pero cuentan en los totales.

## 9. Git y flujo de trabajo

- **Nunca hagas commit directo en `main`.** Usa una rama por tarea: `feat/…`, `fix/…`, `docs/…`, `chore/…`, `test/…`, `ci/…`.
- **Conventional Commits:** tipo en inglés y descripción en español. Ejemplos: `feat: añadir filtro por continente`, `fix: corregir arco que cruza el polo`.
- Todo entra en `main` mediante **Pull Request con squash merge** y con el CI en verde.
- **Antes de decir que algo está terminado**, deben pasar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
- Pipeline actual: `npm ci` → lint → tipos → tests → build. En la última etapa se añade la imagen Docker y su subida a GHCR (**solo desde `main`**).
- **Nada de runners propios** (el repo es público). Tampoco se guardan secretos en el repo.

## 10. Plan y estado actual

Cada etapa termina con algo que se puede ver funcionando.

- [x] **Etapa 1 — Base:** Vitest, Husky, commitlint y CI. En local; falta fusionar el PR #3
- [x] **Etapa 2 — Datos:** CSV del INE → `build-data.ts` + Zod → `inmigracion.json` (2002-2026), con tests
- [x] **Etapa 3 — Globo y flechas:** girar, zoom, España resaltada, arcos por continente y tooltip
- [x] **Etapa 4 — Paneles y tiempo:** estado central, totales, ranking, ficha, filtro, línea temporal y play
- [x] **Etapa 5 — Pulir:** móvil, teclado, contraste, rendimiento, un E2E básico y README
- [ ] **Etapa 6 — Publicar en mi servidor** ← **SIGUIENTE**: Docker + Nginx, GHCR, Debian con Caddy, dominio y HTTPS

**Extras, solo después de publicar:** regresión visual, Trivy y reescribir los paneles con un framework.

## 11. Comandos

Desde PowerShell:

```powershell
npm run dev        # servidor de desarrollo
npm run build      # build de producción en dist/
npm run lint       # ESLint + Prettier
npm run typecheck  # tsc --noEmit
npm test           # Vitest
npm run test:e2e   # Playwright
npm run data       # regenera public/data/ a partir de data/raw/
npm run data:descargar  # actualiza data/raw/ desde el INE
```

## 12. Agentes expertos

Están en `.claude/agents/`. Implementan y revisan código de su especialidad.

| Agente                 | Especialidad                               | Modelo |
| ---------------------- | ------------------------------------------ | ------ |
| `experto-typescript`   | TypeScript, estado y arquitectura de capas | Opus   |
| `experto-datos`        | INE, CSV, TopoJSON y Zod                   | Opus   |
| `experto-d3`           | Globo, flechas, SVG y rendimiento          | Opus   |
| `experto-interfaz`     | HTML, CSS, diseño y accesibilidad          | Sonnet |
| `experto-testing`      | Vitest, Playwright y axe-core              | Sonnet |
| `experto-despliegue`   | Docker, Nginx, Caddy y Linux               | Sonnet |
| `experto-herramientas` | npm, Vite, ESLint, Prettier y Husky        | Sonnet |
| `experto-github`       | Git, PR, GitHub Actions y GHCR             | Sonnet |

**Cómo colaboran:** la conversación principal coordina.

- Lo pequeño se hace directamente. Los agentes son para trabajo con entidad o revisiones a fondo.
- Si un agente devuelve `Consultar a <agente>: …`, traslada la pregunta con su contexto y devuelve la respuesta si hace falta.
- En paralelo, solo tareas independientes y que no toquen los mismos archivos.
- Quien coordina comprueba el resultado y entrega una sola respuesta.
