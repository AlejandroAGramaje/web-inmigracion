import { geoArea, geoCentroid, geoDistance, geoInterpolate } from 'd3-geo'
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson'

export type Coordenadas = [number, number]
/** Punto en el espacio: el globo tiene radio 1 y su centro es el origen. */
type Vector = readonly [number, number, number]
type Territorio = Feature<Polygon | MultiPolygon>

export const ESPANA: Coordenadas = [-3.7, 40.4]

const RADIANES = Math.PI / 180

export function aVector([longitud, latitud]: Position, altura = 0): Vector {
  const l = longitud * RADIANES
  const f = latitud * RADIANES
  const escala = 1 + altura
  return [
    Math.cos(f) * Math.cos(l) * escala,
    Math.cos(f) * Math.sin(l) * escala,
    Math.sin(f) * escala,
  ]
}

export interface Vista {
  radio: number
  x: number
  y: number
  cosX: number
  sinX: number
  cosY: number
  sinY: number
}

/** La rotación usa el mismo criterio que `rotate` de D3. */
export function crearVista(
  [giroX, giroY]: Coordenadas,
  radio: number,
  x: number,
  y: number,
): Vista {
  return {
    radio,
    x,
    y,
    cosX: Math.cos(giroX * RADIANES),
    sinX: Math.sin(giroX * RADIANES),
    cosY: Math.cos(giroY * RADIANES),
    sinY: Math.sin(giroY * RADIANES),
  }
}

export interface Punto {
  x: number
  y: number
  visible: boolean
}

// Una décima de píxel basta, y redondear así es más rápido que toFixed
const redondear = (valor: number) => Math.round(valor * 10) / 10

/**
 * Proyección ortográfica hecha a mano. D3 repite senos y arcosenos para cada
 * punto en cada fotograma; con vectores ya calculados bastan multiplicaciones.
 */
function girar(vista: Vista, [x, y, z]: Vector): Vector {
  const x1 = x * vista.cosX - y * vista.sinX
  return [
    y * vista.cosX + x * vista.sinX,
    -(z * vista.cosY + x1 * vista.sinY),
    x1 * vista.cosY - z * vista.sinY,
  ]
}

export function proyectar(vista: Vista, vector: Vector): Punto {
  const [x, y, profundidad] = girar(vista, vector)
  return {
    x: redondear(vista.x + vista.radio * x),
    y: redondear(vista.y + vista.radio * y),
    // Detrás del globo solo se ve lo que sobresale por el borde
    visible: profundidad > 0 || x * x + y * y > 1.0005,
  }
}

/** Contornos de un país como vectores: se calculan una sola vez. */
export function crearAnillos({ geometry }: Territorio): Vector[][] {
  const anillos =
    geometry.type === 'Polygon'
      ? geometry.coordinates
      : geometry.coordinates.flat()
  return anillos.map((anillo) => anillo.map((punto) => aVector(punto)))
}

/**
 * Los puntos de la cara oculta se llevan al borde del globo. Es válido porque
 * ningún país abarca tanto como para verse por los dos lados a la vez.
 */
export function dibujarAnillos(vista: Vista, anillos: Vector[][]): string {
  let trazado = ''
  for (const anillo of anillos) {
    let algunoVisible = false
    let tramo = ''
    for (const vector of anillo) {
      const [x, y, profundidad] = girar(vista, vector)
      const visible = profundidad > 0
      algunoVisible ||= visible
      const escala = vista.radio / (visible ? 1 : Math.hypot(x, y) || 1)
      tramo += `${tramo ? 'L' : 'M'}${redondear(vista.x + x * escala)} ${redondear(vista.y + y * escala)}`
    }
    if (algunoVisible) trazado += `${tramo}Z`
  }
  return trazado
}

export interface Trayecto {
  origen: Vector
  puntos: Vector[]
}

/** Parte del arco que no cambia al girar: se calcula una vez por país. */
export function crearTrayecto(origen: Coordenadas): Trayecto {
  const interpolar = geoInterpolate(origen, ESPANA)
  const distancia = geoDistance(origen, ESPANA)
  const alturaMaxima = Math.min(0.42, 0.04 + distancia * 0.2)
  // Los arcos cortos necesitan menos puntos para verse curvos
  const pasos = Math.round(14 + distancia * 14)
  const puntos = Array.from({ length: pasos + 1 }, (_, i) =>
    aVector(
      interpolar(i / pasos),
      Math.sin((Math.PI * i) / pasos) * alturaMaxima,
    ),
  )
  return { origen: aVector(origen), puntos }
}

export interface Arco {
  linea: string
  /** Los dos últimos puntos, que marcan la dirección de la punta. */
  final: [Punto, Punto]
}

export function dibujarArco(vista: Vista, { puntos }: Trayecto): Arco {
  const pantalla = puntos.map((punto) => proyectar(vista, punto))
  let linea = ''
  let trazando = false
  for (const { x, y, visible } of pantalla) {
    if (visible) linea += `${trazando ? 'L' : 'M'}${x} ${y}`
    trazando = visible
  }
  const ultimo = pantalla.length - 1
  return { linea, final: [pantalla[ultimo - 1], pantalla[ultimo]] }
}

export function dibujarPunta([antes, final]: Arco['final'], grosor: number) {
  if (!antes.visible || !final.visible) return ''

  const largo = Math.hypot(final.x - antes.x, final.y - antes.y) || 1
  const ux = (final.x - antes.x) / largo
  const uy = (final.y - antes.y) / largo
  const lado = 4 + grosor * 1.2
  const x = final.x - ux * 8
  const y = final.y - uy * 8
  const esquina = (signo: number) =>
    `${redondear(x - ux * lado - signo * uy * lado * 0.6)} ${redondear(y - uy * lado + signo * ux * lado * 0.6)}`
  return `M${redondear(x)} ${redondear(y)}L${esquina(1)}L${esquina(-1)}Z`
}

/**
 * Centro del polígono mayor. Con el país entero, la Guayana Francesa
 * desplazaría el centro de Francia hacia el Atlántico.
 */
export function centroPrincipal({ geometry }: Territorio): Coordenadas {
  if (geometry.type === 'Polygon') return geoCentroid(geometry)
  const poligonos = geometry.coordinates.map((coordinates): Polygon => ({
    type: 'Polygon',
    coordinates,
  }))
  return geoCentroid(
    poligonos.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a)),
  )
}
