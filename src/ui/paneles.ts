import {
  filtrarPaises,
  ranking,
  serieTotal,
  valorEn,
} from '../data/consultas.ts'
import type { Pais } from '../data/esquema.ts'
import {
  formatearCorto,
  formatearEntero,
  formatearPorcentaje,
  NOMBRE_FILTRO,
} from '../data/formato.ts'
import type { Aplicacion, Estado } from '../state/aplicacion.ts'
import { crearSvg } from './svg.ts'

const PUESTOS = 10
const GRAFICA = { ancho: 280, alto: 72 }

const buscar = (selector: string) =>
  document.querySelector<HTMLElement>(selector)!

function crear(etiqueta: string, clase: string, texto = ''): HTMLElement {
  const elemento = document.createElement(etiqueta)
  elemento.className = clase
  elemento.textContent = texto
  return elemento
}

/** Los paneles muestran años enteros: nunca una cifra interpolada. */
export function crearPaneles(app: Aplicacion): void {
  const pintarResumen = crearResumen(app)
  const pintarRanking = crearRanking(app)
  const pintarFicha = crearFicha(app)
  const pintarSelector = crearSelector(app)

  const pintar = (estado: Estado) => {
    const entero = { ...estado, anio: Math.round(estado.anio) }
    pintarResumen(entero)
    pintarRanking(entero)
    pintarFicha(entero)
    pintarSelector(entero)
  }

  pintar(app.obtener())
  app.suscribir((nuevo, anterior) => {
    const cambia =
      Math.round(nuevo.anio) !== Math.round(anterior.anio) ||
      nuevo.filtro !== anterior.filtro ||
      nuevo.seleccion !== anterior.seleccion
    if (cambia) pintar(nuevo)
  })
}

function crearResumen({ datos }: Aplicacion) {
  return ({ anio, filtro }: Estado) => {
    const total = valorEn(serieTotal(datos, filtro), datos.anios, anio)
    const poblacion = valorEn(datos.poblacionTotal, datos.anios, anio)
    buscar('#anio').textContent = String(anio)
    buscar('#total').textContent = formatearCorto(total)
    buscar('#porcentaje').textContent = formatearPorcentaje(total / poblacion)
    buscar('#total-texto').textContent =
      filtro === 'todos'
        ? 'residentes extranjeros'
        : `residentes de ${NOMBRE_FILTRO[filtro]}`
  }
}

function crearRanking(app: Aplicacion) {
  // Las filas se reutilizan para no perder el foco del teclado al cambiar de año
  const filas = Array.from({ length: PUESTOS }, (_, i) => {
    const boton = document.createElement('button')
    boton.type = 'button'
    const nombre = crear('span', 'nombre')
    const barra = crear('span', 'barra')
    const valor = crear('span', 'valor')
    const puesto = crear('span', 'puesto', String(i + 1).padStart(2, '0'))
    boton.append(puesto, nombre, barra, valor)
    const elemento = document.createElement('li')
    elemento.append(boton)
    const fila = { elemento, boton, nombre, barra, valor, id: '' }
    boton.addEventListener('click', () => app.alternarPais(fila.id))
    return fila
  })
  buscar('#ranking').append(...filas.map(({ elemento }) => elemento))

  return ({ anio, filtro, seleccion }: Estado) => {
    const paises = ranking(app.datos, anio, filtro)
    const mayor = paises[0].valor
    buscar('#titulo-ranking').textContent =
      'Principales países de origen' +
      (filtro === 'todos' ? '' : ` · ${NOMBRE_FILTRO[filtro]}`)

    filas.forEach((fila, i) => {
      fila.elemento.hidden = i >= paises.length
      if (i >= paises.length) return
      const { pais, valor } = paises[i]
      fila.id = pais.id
      fila.elemento.dataset.continente = pais.continente
      fila.boton.setAttribute('aria-pressed', String(pais.id === seleccion))
      fila.nombre.textContent = pais.nombre
      fila.barra.style.width = `${(valor / mayor) * 100}%`
      fila.valor.textContent = formatearCorto(valor)
    })
  }
}

/** Da acceso con el teclado a todos los países, no solo a los del ranking. */
function crearSelector(app: Aplicacion) {
  const selector = document.querySelector<HTMLSelectElement>('#elegir')!
  let filtroPintado = ''
  selector.addEventListener('change', () => {
    // Vacío: vuelve a pulsar el elegido, que así se quita
    const id = selector.value || app.obtener().seleccion
    if (id) app.alternarPais(id)
  })

  return ({ filtro, seleccion }: Estado) => {
    if (filtro !== filtroPintado) {
      filtroPintado = filtro
      const paises = filtrarPaises(app.datos, filtro).toSorted((a, b) =>
        a.nombre.localeCompare(b.nombre, 'es'),
      )
      selector.replaceChildren(
        new Option('Elegir un país…', ''),
        ...paises.map(({ id, nombre }) => new Option(nombre, id)),
      )
    }
    selector.value = seleccion ?? ''
  }
}

function crearFicha({ datos, primero }: Aplicacion) {
  const ficha = buscar('#ficha')

  return ({ anio, seleccion }: Estado) => {
    const paises = ranking(datos, anio, 'todos')
    const puesto = paises.findIndex(({ pais }) => pais.id === seleccion)
    if (puesto === -1) {
      delete ficha.dataset.continente
      ficha.replaceChildren(
        crear(
          'p',
          'vacia',
          'Elige un país en la lista, en el globo o en el ranking para ver su evolución.',
        ),
      )
      return
    }

    const { pais, valor } = paises[puesto]
    ficha.dataset.continente = pais.continente
    ficha.replaceChildren(
      crear('p', 'ficha-nombre', pais.nombre),
      crear(
        'p',
        'puesto',
        `${NOMBRE_FILTRO[pais.continente]} · puesto ${puesto + 1} de ${paises.length}`,
      ),
      crear('p', 'cifra', `${formatearEntero(valor)} residentes`),
      crear('p', 'variacion', describirVariacion(pais, valor, anio)),
      dibujarEvolucion(pais, valor, anio),
    )
  }

  function describirVariacion(pais: Pais, valor: number, anio: number) {
    if (anio === primero) return 'Primer año de la serie'
    const cambio = valor - valorEn(pais.residentes, datos.anios, anio - 1)
    const signo = cambio < 0 ? '−' : '+'
    return `${signo}${formatearEntero(Math.abs(cambio))} respecto a ${anio - 1}`
  }

  function dibujarEvolucion(pais: Pais, valor: number, anio: number) {
    const { anios } = datos
    const { ancho, alto } = GRAFICA
    const ultimo = anios[anios.length - 1]
    const maximo = Math.max(...pais.residentes)
    const x = (a: number) =>
      4 + ((a - primero) / (ultimo - primero)) * (ancho - 8)
    const y = (v: number) => alto - 2 - (v / maximo) * (alto - 8)
    const curva = pais.residentes
      .map((v, i) => `${x(anios[i]).toFixed(1)} ${y(v).toFixed(1)}`)
      .join('L')

    const svg = crearSvg('svg', {
      viewBox: `0 0 ${ancho} ${alto + 16}`,
      role: 'img',
      'aria-label': `Evolución de ${primero} a ${ultimo}. Máximo: ${formatearEntero(maximo)} residentes.`,
    })
    svg.append(
      crearSvg('path', {
        class: 'area',
        d: `M${x(primero)} ${alto}L${curva}L${x(ultimo)} ${alto}Z`,
      }),
      crearSvg('path', { class: 'curva', d: `M${curva}` }),
      crearSvg('line', {
        class: 'marca',
        x1: x(anio),
        x2: x(anio),
        y1: 0,
        y2: alto,
      }),
      crearSvg('circle', { cx: x(anio), cy: y(valor), r: 3.5 }),
      crearSvg('text', { x: 2, y: alto + 14 }, String(primero)),
      crearSvg(
        'text',
        { x: ancho - 2, y: alto + 14, 'text-anchor': 'end' },
        String(ultimo),
      ),
    )
    return svg
  }
}
