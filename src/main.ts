import { cargarDatos, cargarMapa } from './data/carga.ts'
import { maximoPorPais } from './data/consultas.ts'
import { formatearEntero } from './data/formato.ts'
import { crearGlobo, type Mapa } from './globe/globo.ts'
import { crearAplicacion } from './state/aplicacion.ts'
import { crearFiltro } from './ui/filtro.ts'
import { crearLineaTemporal } from './ui/linea-temporal.ts'
import { crearPaneles } from './ui/paneles.ts'

const buscar = <E extends HTMLElement>(selector: string) =>
  document.querySelector<E>(selector)!
const aviso = buscar('#aviso')

try {
  const [datos, mapa] = await Promise.all([cargarDatos(), cargarMapa()])
  const app = crearAplicacion(datos)

  aviso.hidden = true
  buscar('#contenido').hidden = false
  buscar('#pie').hidden = false

  crearFiltro(app)
  crearPaneles(app)
  crearLineaTemporal(app)
  // El mapa es un archivo fijo de world-atlas, comprobado al generar los datos
  crearGlobo(buscar('#escenario'), app, mapa as Mapa)

  const maximo = maximoPorPais(datos)
  buscar('#escala').append(
    ...[0, maximo / 4, maximo].map((valor) => {
      const marca = document.createElement('span')
      marca.textContent = formatearEntero(valor / 1000)
      return marca
    }),
  )
  const fuente = buscar<HTMLAnchorElement>('#fuente')
  fuente.href = datos.fuente.url
  fuente.textContent = datos.fuente.nombre
} catch (error) {
  console.error(error)
  aviso.hidden = false
  aviso.textContent = 'No se han podido cargar los datos. Recarga la página.'
}
