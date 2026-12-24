import { geoOrthographic } from 'd3-geo'
import { expect, test } from 'vitest'
import {
  aVector,
  centroPrincipal,
  crearAnillos,
  crearTrayecto,
  crearVista,
  dibujarAnillos,
  dibujarArco,
  dibujarPunta,
  ESPANA,
  proyectar,
  type Coordenadas,
} from '../../globe/geometria.ts'

const vistaDesde = ([longitud, latitud]: Coordenadas) =>
  crearVista([-longitud, -latitud], 100, 200, 200)

test('coincide con la proyección ortográfica de D3', () => {
  const d3 = geoOrthographic()
    .scale(100)
    .translate([200, 200])
    .rotate([28, -28])
  const vista = crearVista([28, -28], 100, 200, 200)
  for (const punto of [ESPANA, [-74, 4.6], [2, 48], [-58, -34]] as const) {
    const [x, y] = d3([...punto])!
    const propia = proyectar(vista, aVector([...punto]))
    expect(Math.abs(propia.x - x)).toBeLessThan(0.1)
    expect(Math.abs(propia.y - y)).toBeLessThan(0.1)
  }
})

test('un país de la cara oculta no se dibuja', () => {
  const pais = crearAnillos({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [0, 10],
          [10, 10],
          [0, 0],
        ],
      ],
    },
  })
  expect(dibujarAnillos(vistaDesde([5, 5]), pais)).toMatch(/^M.*Z$/)
  expect(dibujarAnillos(vistaDesde([-175, -5]), pais)).toBe('')
})

test('el punto al que miramos queda en el centro y su antípoda, oculta', () => {
  const vista = vistaDesde(ESPANA)
  const centro = proyectar(vista, aVector(ESPANA))
  expect(centro.x).toBeCloseTo(200)
  expect(centro.y).toBeCloseTo(200)
  expect(centro.visible).toBe(true)
  expect(proyectar(vista, aVector([176.3, -40.4])).visible).toBe(false)
})

test('detrás del globo solo se ve lo que sobresale por el borde', () => {
  const vista = vistaDesde([0, 0])
  expect(proyectar(vista, aVector([100, 0])).visible).toBe(false)
  expect(proyectar(vista, aVector([100, 0], 0.3)).visible).toBe(true)
})

test('la flecha no tiene punta si España está detrás', () => {
  const trayecto = crearTrayecto([-74, 4.6])
  const punta = (centro: Coordenadas) =>
    dibujarPunta(dibujarArco(vistaDesde(centro), trayecto).final, 3)
  expect(punta(ESPANA)).toMatch(/^M.*Z$/)
  expect(punta([176, -40])).toBe('')
})

test('el centro de un país ignora sus territorios pequeños y lejanos', () => {
  const cuadrado = (x: number, y: number, lado: number) => [
    [
      [x, y],
      [x, y + lado],
      [x + lado, y + lado],
      [x + lado, y],
      [x, y],
    ],
  ]
  const [longitud] = centroPrincipal({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: [cuadrado(-54, 3, 2), cuadrado(0, 44, 6)],
    },
  })
  expect(longitud).toBeCloseTo(3)
})
