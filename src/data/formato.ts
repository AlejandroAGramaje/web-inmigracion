import type { Filtro } from './consultas.ts'

// "always": por defecto el español no separa los miles en números de 4 cifras
const entero = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 0,
  useGrouping: 'always',
})
const millones = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const decimal = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export const formatearEntero = (valor: number) => entero.format(valor)

export const formatearPorcentaje = (proporcion: number) =>
  `${decimal.format(proporcion * 100)} %`

/** 1003312 → "1,00 M", 746700 → "747 mil", 320 → "320" */
export function formatearCorto(valor: number): string {
  if (valor >= 999_500) return `${millones.format(valor / 1_000_000)} M`
  if (valor >= 1000) return `${entero.format(valor / 1000)} mil`
  return entero.format(valor)
}

export const NOMBRE_FILTRO: Record<Filtro, string> = {
  todos: 'Todos',
  europa: 'Europa',
  america: 'América',
  africa: 'África',
  asia: 'Asia',
}
