import {
  geoGraticule10,
  geoInterpolate,
  geoOrthographic,
  geoPath,
} from 'd3-geo'
import { scaleSqrt } from 'd3-scale'
import { select } from 'd3-selection'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { maximoPorPais, ranking, valorEn } from '../data/consultas.ts'
import { formatearEntero } from '../data/formato.ts'
import type { Pais } from '../data/esquema.ts'
import type { Aplicacion } from '../state/aplicacion.ts'
import {
  centroPrincipal,
  crearAnillos,
  crearTrayecto,
  crearVista,
  dibujarAnillos,
  dibujarArco,
  dibujarPunta,
  aVector,
  ESPANA,
  proyectar,
  type Arco,
  type Coordenadas,
  type Trayecto,
} from './geometria.ts'

export type Mapa = Topology<{ countries: GeometryCollection }>
type Territorio = Feature<Polygon | MultiPolygon>

interface Flecha {
  pais: Pais
  origen: Coordenadas
  trayecto: Trayecto
}

const ID_ESPANA = '724'
const VECTOR_ESPANA = aVector(ESPANA)
const VISTA_INICIAL: [number, number] = [28, -28]
/** Las mismas que muestra el ranking: animarlas todas iría a saltos. */
const FLECHAS_ANIMADAS = 10
const ZOOM = { minimo: 0.8, maximo: 4 }

const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)')
const limitar = (valor: number, minimo: number, maximo: number) =>
  Math.min(Math.max(valor, minimo), maximo)

export function crearGlobo(
  contenedor: HTMLElement,
  app: Aplicacion,
  mapa: Mapa,
): void {
  const { datos } = app
  const buscar = <E extends Element>(selector: string) =>
    contenedor.querySelector<E>(selector)!
  const globo = buscar<HTMLElement>('#globo')
  const etiqueta = buscar<HTMLElement>('#etiqueta')

  const territorios = (
    feature(mapa, mapa.objects.countries).features as Territorio[]
  ).filter(({ geometry }) => geometry !== null)
  const territorioPorId = new Map(territorios.map((t) => [String(t.id), t]))
  const paisPorId = new Map(datos.paises.map((pais) => [pais.id, pais]))
  const flechas: Flecha[] = datos.paises.flatMap((pais) => {
    const territorio = territorioPorId.get(pais.id)
    if (!territorio) return []
    const origen = centroPrincipal(territorio)
    return [{ pais, origen, trayecto: crearTrayecto(origen) }]
  })

  // La escala es fija para todos los años: así los grosores son comparables
  const maximo = maximoPorPais(datos)
  const grosor = scaleSqrt([0, maximo], [0.4, 7])
  const estilo = getComputedStyle(document.documentElement)
  const token = (nombre: string) => estilo.getPropertyValue(nombre).trim()
  const relleno = scaleSqrt<string>()
    .domain([0, maximo / 4, maximo])
    .range([
      token('--globo-relleno-0'),
      token('--globo-relleno-1'),
      token('--globo-relleno-2'),
    ])

  // --- Capas, de atrás hacia delante ---
  // Mapa y flechas van en capas separadas: la animación de las flechas no
  // obliga al navegador a repintar también el mapa
  const fondo = select(buscar<SVGSVGElement>('.capa-mapa'))
  const frente = select(buscar<SVGSVGElement>('.capa-flechas'))
  const sombra = fondo.append('circle').attr('fill', 'url(#sombra-globo)')
  const oceano = fondo.append('circle').attr('class', 'oceano')
  const reticula = fondo.append('path').attr('class', 'reticula')
  const tierras = fondo
    .append('g')
    .selectAll('path')
    .data(territorios)
    .join('path')
    .attr('class', 'territorio')
    .classed('espana', (t) => t.id === ID_ESPANA)
    .classed('con-datos', (t) => paisPorId.has(String(t.id)))
  const borde = fondo.append('circle').attr('class', 'borde')
  const arcos = frente
    .append('g')
    .selectAll('g')
    .data(flechas)
    .join('g')
    .attr('class', 'arco')
    .attr('data-continente', ({ pais }) => pais.continente)
  const brillos = arcos.append('path').attr('class', 'brillo')
  const bases = arcos.append('path').attr('class', 'base')
  const flujos = arcos.append('path').attr('class', 'flujo')
  const puntas = arcos.append('path').attr('class', 'punta')
  const origenes = frente
    .append('g')
    .selectAll('circle')
    .data(flechas)
    .join('circle')
    .attr('class', 'origen')
    .attr('data-continente', ({ pais }) => pais.continente)
  const marcas = frente.selectAll<SVGElement, Flecha>('.arco, .origen')
  const nodos = {
    brillo: brillos.nodes() as Element[],
    base: bases.nodes() as Element[],
    flujo: flujos.nodes() as Element[],
    punta: puntas.nodes() as Element[],
    origen: origenes.nodes() as Element[],
  }
  const espana = frente.append('g').attr('class', 'marca-espana')
  espana.append('circle').attr('r', 9).attr('class', 'anillo')
  espana.append('circle').attr('r', 3)
  espana.append('path').attr('d', 'M-15 0H-11M11 0H15M0 -15V-11M0 11V15')
  espana
    .append('text')
    .attr('x', -14)
    .attr('y', 24)
    .attr('text-anchor', 'end')
    .text('ESPAÑA')

  const anillos = territorios.map(crearAnillos)
  const proyeccionReticula = geoOrthographic().clipAngle(90).precision(0.4)
  const trazarReticula = geoPath(proyeccionReticula).digits(1)
  const lineasReticula = geoGraticule10()

  let rotacion: [number, number] = [...VISTA_INICIAL]
  let zoom = 1
  let ancho = 0
  let alto = 0
  let arcosDibujados: Arco[] = []
  let geometriaCaducada = true
  let mapaPintado = ''
  const grosores: number[] = []

  /** Costoso: solo al girar, acercar o cambiar de tamaño. */
  function dibujarGeometria() {
    const radio = Math.max(80, Math.min(ancho, alto) / 2 - 26) * zoom
    const x = ancho / 2
    const y = alto / 2
    const vista = crearVista(rotacion, radio, x, y)
    proyeccionReticula
      .scale(radio)
      .translate([x, y])
      .rotate([...rotacion, 0])

    for (const circulo of [oceano, borde]) {
      circulo.attr('cx', x).attr('cy', y).attr('r', radio)
    }
    sombra
      .attr('cx', x)
      .attr('cy', y)
      .attr('r', radio * 1.1)
    reticula.attr('d', trazarReticula(lineasReticula))

    tierras.attr('d', (_, i) => dibujarAnillos(vista, anillos[i]))

    arcosDibujados = flechas.map(({ trayecto }) => dibujarArco(vista, trayecto))
    for (const capa of [brillos, bases, flujos]) {
      capa.attr('d', (_, i) => arcosDibujados[i].linea)
    }
    origenes.each(function ({ trayecto }) {
      const punto = proyectar(vista, trayecto.origen)
      select(this)
        .attr('cx', punto.x)
        .attr('cy', punto.y)
        .style('visibility', punto.visible ? 'visible' : 'hidden')
    })

    const centro = proyectar(vista, VECTOR_ESPANA)
    espana
      .attr('transform', `translate(${centro.x},${centro.y})`)
      .attr('display', centro.visible ? null : 'none')
  }

  /** Ligero: colores, grosores y selección. Se repite en cada paso del play. */
  function dibujarValores(conGeometria: boolean) {
    const { anio, filtro, seleccion } = app.obtener()
    const visible = (pais: Pais) =>
      filtro === 'todos' || pais.continente === filtro
    const valor = (pais: Pais, cuando = anio) =>
      valorEn(pais.residentes, datos.anios, cuando)
    // El mapa y las flechas destacadas cambian de año en año; entre medias solo
    // se animan los grosores
    const entero = Math.round(anio)
    const clave = [entero, filtro, seleccion].join()
    if (clave !== mapaPintado) {
      mapaPintado = clave
      tierras
        .classed('elegido', (t) => t.id === seleccion)
        .style('fill', (t) => {
          const pais = paisPorId.get(String(t.id))
          return pais && visible(pais) ? relleno(valor(pais, entero)) : null
        })

      const destacados = new Set(
        ranking(datos, entero, filtro)
          .slice(0, FLECHAS_ANIMADAS)
          .map(({ pais }) => pais.id),
      )
      arcos.classed(
        'destacado',
        ({ pais }) => destacados.has(pais.id) || pais.id === seleccion,
      )
      marcas
        .attr('display', ({ pais }) => (visible(pais) ? null : 'none'))
        .classed(
          'atenuado',
          ({ pais }) => seleccion !== null && pais.id !== seleccion,
        )
        .classed('elegido', ({ pais }) => pais.id === seleccion)
    }

    flechas.forEach(({ pais }, i) => {
      const nuevo = Math.round(grosor(valor(pais)) * 10) / 10
      // Recalcular estilos es lo que más cuesta en el play, y en cada fotograma
      // casi ningún grosor cambia a la vista: solo se tocan los que sí
      const cambia = nuevo !== grosores[i]
      if (cambia) {
        grosores[i] = nuevo
        nodos.brillo[i].setAttribute('stroke-width', String(nuevo + 5))
        nodos.base[i].setAttribute('stroke-width', String(nuevo))
        nodos.flujo[i].setAttribute(
          'stroke-width',
          String(Math.max(0.8, nuevo * 0.45)),
        )
        nodos.origen[i].setAttribute('r', String(1.8 + nuevo * 0.6))
      }
      if (cambia || conGeometria) {
        nodos.punta[i].setAttribute(
          'd',
          dibujarPunta(arcosDibujados[i].final, nuevo),
        )
      }
    })
  }

  function dibujar() {
    if (ancho === 0 || alto === 0) return
    if (geometriaCaducada) dibujarGeometria()
    dibujarValores(geometriaCaducada)
    geometriaCaducada = false
  }

  // Varios cambios seguidos se dibujan una sola vez por fotograma
  let pendiente = 0
  const pedirDibujo = () => {
    pendiente ||= requestAnimationFrame(() => {
      pendiente = 0
      dibujar()
    })
  }
  const pedirGeometria = () => {
    geometriaCaducada = true
    pedirDibujo()
  }

  // --- Girar y acercar ---
  let animacion = 0
  const detenerGiro = () => cancelAnimationFrame(animacion)

  function girarHacia([destinoX, destinoY]: [number, number]) {
    detenerGiro()
    const [inicioX, inicioY] = rotacion
    // Por el camino corto: nunca más de media vuelta
    const giroX = ((((destinoX - inicioX + 180) % 360) + 360) % 360) - 180
    const duracion = sinMovimiento.matches ? 0 : 900
    const comienzo = performance.now()
    const paso = (ahora: number) => {
      const t = duracion ? limitar((ahora - comienzo) / duracion, 0, 1) : 1
      const suave = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
      rotacion = [
        inicioX + giroX * suave,
        inicioY + (destinoY - inicioY) * suave,
      ]
      geometriaCaducada = true
      dibujar()
      if (t < 1) animacion = requestAnimationFrame(paso)
    }
    animacion = requestAnimationFrame(paso)
  }

  function acercar(factor: number) {
    zoom = limitar(zoom * factor, ZOOM.minimo, ZOOM.maximo)
    pedirGeometria()
  }

  const ocultarEtiqueta = () => (etiqueta.hidden = true)

  // Un puntero (ratón o dedo) gira el globo; dos dedos lo acercan o alejan
  const punteros = new Map<number, [number, number]>()
  let recorrido = 0
  const separacion = () => {
    const [a, b] = [...punteros.values()]
    return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
  }
  globo.addEventListener('pointerdown', (evento) => {
    if (evento.button !== 0) return
    if (punteros.size === 0) recorrido = 0
    punteros.set(evento.pointerId, [evento.clientX, evento.clientY])
    detenerGiro()
    ocultarEtiqueta()
  })
  globo.addEventListener('pointermove', (evento) => {
    const anterior = punteros.get(evento.pointerId)
    if (!anterior) return
    const dx = evento.clientX - anterior[0]
    const dy = evento.clientY - anterior[1]
    const separacionAnterior = punteros.size === 2 ? separacion() : 0
    punteros.set(evento.pointerId, [evento.clientX, evento.clientY])
    recorrido += Math.hypot(dx, dy)
    // Un temblor de pocos píxeles sigue siendo una pulsación
    if (recorrido <= 4) return

    globo.setPointerCapture(evento.pointerId)
    globo.classList.add('girando')
    if (separacionAnterior) return acercar(separacion() / separacionAnterior)
    const grados = 75 / Number(oceano.attr('r'))
    rotacion = [
      rotacion[0] + dx * grados,
      limitar(rotacion[1] - dy * grados, -80, 80),
    ]
    pedirGeometria()
  })
  // "pointercancel" llega cuando el navegador usa el dedo para mover la página
  for (const fin of ['pointerup', 'pointercancel'] as const) {
    addEventListener(fin, (evento) => {
      punteros.delete(evento.pointerId)
      if (punteros.size === 0) globo.classList.remove('girando')
    })
  }
  // Soltar después de girar no cuenta como pulsar un país
  globo.addEventListener(
    'click',
    (evento) => {
      if (recorrido > 4) evento.stopPropagation()
    },
    { capture: true },
  )
  globo.addEventListener(
    'wheel',
    (evento) => {
      evento.preventDefault()
      acercar(Math.exp(-evento.deltaY * 0.0015))
    },
    { passive: false },
  )
  buscar('#acercar').addEventListener('click', () => acercar(1.25))
  buscar('#alejar').addEventListener('click', () => acercar(0.8))
  buscar('#centrar').addEventListener('click', () => {
    zoom = 1
    girarHacia(VISTA_INICIAL)
  })

  // --- Elegir país y etiqueta emergente ---
  function mostrarEtiqueta(evento: MouseEvent, id: string) {
    const pais = paisPorId.get(id)
    if (!pais && id !== ID_ESPANA) return ocultarEtiqueta()
    const anio = Math.round(app.obtener().anio)
    const nombre = document.createElement('b')
    nombre.textContent = pais?.nombre ?? 'España'
    const detalle = pais
      ? `${formatearEntero(valorEn(pais.residentes, datos.anios, anio))} residentes en ${anio}`
      : 'País de destino'
    etiqueta.replaceChildren(nombre, detalle)
    etiqueta.hidden = false
    const marco = contenedor.getBoundingClientRect()
    const x = evento.clientX - marco.left + 14
    etiqueta.style.left = `${Math.min(x, marco.width - etiqueta.offsetWidth - 4)}px`
    etiqueta.style.top = `${evento.clientY - marco.top + 14}px`
  }
  const elegir = (id: string) => {
    const pais = paisPorId.get(id)
    const { filtro } = app.obtener()
    if (pais && (filtro === 'todos' || pais.continente === filtro)) {
      app.alternarPais(id)
    }
  }
  tierras
    .on('mousemove', (evento: MouseEvent, t) =>
      mostrarEtiqueta(evento, String(t.id)),
    )
    .on('mouseleave', ocultarEtiqueta)
    .on('click', (_evento, t) => elegir(String(t.id)))
  origenes
    .on('mousemove', (evento: MouseEvent, { pais }) =>
      mostrarEtiqueta(evento, pais.id),
    )
    .on('mouseleave', ocultarEtiqueta)
    .on('click', (_evento, { pais }) => elegir(pais.id))

  app.suscribir((nuevo, anterior) => {
    if (nuevo.seleccion && nuevo.seleccion !== anterior.seleccion) {
      const flecha = flechas.find(({ pais }) => pais.id === nuevo.seleccion)
      if (flecha) {
        // A medio camino, para que se vean el país y España a la vez
        const [x, y] = geoInterpolate(flecha.origen, ESPANA)(0.5)
        girarHacia([-x, -y * 0.8])
      }
    }
    pedirDibujo()
  })

  new ResizeObserver(([entrada]) => {
    ancho = entrada.contentRect.width
    alto = entrada.contentRect.height
    for (const capa of [fondo, frente]) {
      capa.attr('viewBox', `0 0 ${ancho} ${alto}`)
    }
    geometriaCaducada = true
    dibujar()
  }).observe(globo)
}
