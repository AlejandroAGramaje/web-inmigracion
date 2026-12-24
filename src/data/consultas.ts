import type { Continente, Datos, Pais } from './esquema.ts'

export type Filtro = Continente | 'todos'

/**
 * Valor de una serie en un año, interpolando entre dos eneros.
 * Solo se usa para animar el globo: los paneles muestran siempre años enteros.
 */
export function valorEn(
  serie: readonly number[],
  anios: readonly number[],
  anio: number,
): number {
  const posicion = Math.min(Math.max(anio - anios[0], 0), anios.length - 1)
  const anterior = Math.floor(posicion)
  const siguiente = Math.min(anterior + 1, anios.length - 1)
  const avance = posicion - anterior
  return serie[anterior] + (serie[siguiente] - serie[anterior]) * avance
}

export function filtrarPaises(datos: Datos, filtro: Filtro): Pais[] {
  return filtro === 'todos'
    ? datos.paises
    : datos.paises.filter((pais) => pais.continente === filtro)
}

export interface PaisConValor {
  pais: Pais
  valor: number
}

export function ranking(
  datos: Datos,
  anio: number,
  filtro: Filtro,
): PaisConValor[] {
  return filtrarPaises(datos, filtro)
    .map((pais) => ({
      pais,
      valor: valorEn(pais.residentes, datos.anios, anio),
    }))
    .sort((a, b) => b.valor - a.valor)
}

/** Total de cada año. Por continente incluye también su "Resto de…". */
export function serieTotal(datos: Datos, filtro: Filtro): number[] {
  if (filtro === 'todos') return datos.extranjeros
  const series = [...datos.paises, ...datos.otros].filter(
    ({ continente }) => continente === filtro,
  )
  return datos.anios.map((_, i) =>
    series.reduce((suma, { residentes }) => suma + residentes[i], 0),
  )
}

export function maximoPorPais(datos: Datos): number {
  return Math.max(...datos.paises.flatMap(({ residentes }) => residentes))
}
