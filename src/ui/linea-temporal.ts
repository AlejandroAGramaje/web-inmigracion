import { scaleLinear } from 'd3-scale'
import { serieTotal } from '../data/consultas.ts'
import { formatearEntero } from '../data/formato.ts'
import { HITOS } from '../data/hitos.ts'
import type { Aplicacion } from '../state/aplicacion.ts'
import { crearSvg } from './svg.ts'

const ALTO = 118
const TECHO = 44
const SUELO = 92
/** En pantallas estrechas no hay hitos, así que se recorta su hueco. */
const RECORTE = 30
const MARGEN = 16
const SEGUNDOS_POR_ANIO = 0.8

export function crearLineaTemporal(app: Aplicacion): void {
  const { datos, primero, ultimo } = app
  const buscar = <E extends Element>(selector: string) =>
    document.querySelector<E>(selector)!
  const svg = buscar<SVGSVGElement>('#linea')
  const reproducir = buscar<HTMLButtonElement>('#reproducir')
  const anterior = buscar<HTMLButtonElement>('#anterior')
  const siguiente = buscar<HTMLButtonElement>('#siguiente')

  const x = scaleLinear([primero, ultimo], [0, 0])
  let ancho = 0
  let serie = serieTotal(datos, app.obtener().filtro)
  let barras: SVGRectElement[] = []
  let rotulos: SVGTextElement[] = []
  let cursor = crearSvg('g')

  svg.setAttribute('aria-valuemin', String(primero))
  svg.setAttribute('aria-valuemax', String(ultimo))

  /** Estructura completa: solo al cambiar el ancho o el filtro. */
  function construir() {
    if (ancho === 0) return
    x.range([MARGEN, ancho - MARGEN])
    serie = serieTotal(datos, app.obtener().filtro)
    const y = scaleLinear([0, Math.max(...serie)], [SUELO, TECHO])
    const anchoBarra = Math.max(3, (x(primero + 1) - x(primero)) * 0.55)
    const estrecho = ancho < 700

    barras = datos.anios.map((anio, i) =>
      crearSvg('rect', {
        x: x(anio) - anchoBarra / 2,
        y: y(serie[i]),
        width: anchoBarra,
        height: SUELO - y(serie[i]),
      }),
    )
    const rotular = (anio: number, i: number) => {
      if (estrecho && i % 4 !== 0) return ''
      return ancho < 1000 ? `'${String(anio).slice(2)}` : String(anio)
    }
    rotulos = datos.anios.map((anio, i) =>
      crearSvg(
        'text',
        { x: x(anio), y: SUELO + 16, 'text-anchor': 'middle' },
        rotular(anio, i),
      ),
    )
    cursor = crearSvg('g', { class: 'cursor' })
    cursor.append(
      crearSvg('line', { y1: TECHO - 8, y2: SUELO + 2 }),
      crearSvg('path', { d: `M-5 ${TECHO - 14}h10l-5 6z` }),
    )

    const arriba = estrecho ? RECORTE : 0
    svg.setAttribute('viewBox', `0 ${arriba} ${ancho} ${ALTO - arriba}`)
    svg.replaceChildren(...barras, ...rotulos)
    // En el móvil los textos se pisarían: se quedan solo las barras
    if (!estrecho) dibujarHitos()
    svg.append(cursor)
    pintar()
  }

  /** Cada hito baja a la primera fila donde no choca con el anterior. */
  function dibujarHitos() {
    const finales: number[] = []
    for (const { anio, texto } of HITOS) {
      const grupo = crearSvg('g', { class: 'hito' })
      const rotulo = crearSvg('text', {}, texto)
      grupo.append(rotulo)
      svg.append(grupo)

      const largo = rotulo.getComputedTextLength()
      const alFinal = x(anio) + 4 + largo > ancho
      const inicio = alFinal ? x(anio) - 4 - largo : x(anio) + 4
      let fila = 0
      while (finales[fila] !== undefined && finales[fila] > inicio - 8) fila++
      finales[fila] = inicio + largo

      const alturaTexto = 11 + fila * 13
      rotulo.setAttribute('x', String(inicio))
      rotulo.setAttribute('y', String(alturaTexto))
      grupo.prepend(
        crearSvg('line', {
          x1: x(anio),
          x2: x(anio),
          y1: alturaTexto + 3,
          y2: SUELO,
        }),
      )
    }
  }

  /** Lo que cambia con el año: se ejecuta en cada fotograma del play. */
  function pintar() {
    const { anio, reproduciendo } = app.obtener()
    const redondo = Math.round(anio)
    barras.forEach((barra, i) => {
      barra.classList.toggle('pasado', datos.anios[i] < redondo)
      barra.classList.toggle('actual', datos.anios[i] === redondo)
      rotulos[i].classList.toggle('actual', datos.anios[i] === redondo)
    })
    cursor.setAttribute('transform', `translate(${x(anio)},0)`)

    svg.setAttribute('aria-valuenow', String(redondo))
    svg.setAttribute(
      'aria-valuetext',
      `${redondo}: ${formatearEntero(serie[redondo - primero])} residentes`,
    )
    anterior.disabled = redondo === primero
    siguiente.disabled = redondo === ultimo
    reproducir.toggleAttribute('data-reproduciendo', reproduciendo)
    reproducir.setAttribute(
      'aria-label',
      reproduciendo ? 'Pausar' : 'Reproducir',
    )
  }

  // --- Ratón, dedo y teclado ---
  const anioEn = (evento: PointerEvent) =>
    x.invert(evento.clientX - svg.getBoundingClientRect().left)
  svg.addEventListener('pointerdown', (evento) => {
    svg.setPointerCapture(evento.pointerId)
    app.irAAnio(anioEn(evento))
  })
  svg.addEventListener('pointermove', (evento) => {
    if (svg.hasPointerCapture(evento.pointerId)) app.irAAnio(anioEn(evento))
  })
  svg.addEventListener('lostpointercapture', () =>
    app.irAAnio(Math.round(app.obtener().anio)),
  )

  const mover = (pasos: number) =>
    app.irAAnio(Math.round(app.obtener().anio) + pasos)
  const teclas: Record<string, () => void> = {
    ArrowLeft: () => mover(-1),
    ArrowDown: () => mover(-1),
    ArrowRight: () => mover(1),
    ArrowUp: () => mover(1),
    Home: () => app.irAAnio(primero),
    End: () => app.irAAnio(ultimo),
  }
  svg.addEventListener('keydown', (evento) => {
    const accion = teclas[evento.key]
    if (!accion) return
    evento.preventDefault()
    accion()
  })
  anterior.addEventListener('click', () => mover(-1))
  siguiente.addEventListener('click', () => mover(1))

  // --- Reproducción ---
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)')
  let ultimoInstante = 0
  function avanzar(instante: number) {
    if (!app.obtener().reproduciendo) return
    const anios = Math.max(
      0,
      (instante - ultimoInstante) / 1000 / SEGUNDOS_POR_ANIO,
    )
    // Con movimiento reducido salta de año en año, sin transición
    if (!sinMovimiento.matches || anios >= 1) {
      ultimoInstante = instante
      // El tope evita un salto brusco al volver de otra pestaña
      app.avanzar(Math.min(anios, 1))
    }
    requestAnimationFrame(avanzar)
  }
  reproducir.addEventListener('click', app.alternarReproduccion)

  app.suscribir((nuevo, previo) => {
    if (nuevo.reproduciendo && !previo.reproduciendo) {
      ultimoInstante = performance.now()
      requestAnimationFrame(avanzar)
    }
    if (nuevo.filtro !== previo.filtro) construir()
    else pintar()
  })

  new ResizeObserver(([entrada]) => {
    ancho = entrada.contentRect.width
    construir()
  }).observe(svg)
  // El ancho de los hitos depende de la tipografía, que puede llegar después
  void document.fonts.ready.then(construir)
}
