import { expect, test } from 'vitest'
import datos from '../../../public/data/inmigracion.json'
import { HITOS } from '../../data/hitos.ts'

test('la mayor caída de residentes ocurrió en el año que dice el hito', () => {
  const { anios, extranjeros } = datos
  // Cambio durante cada año: de su 1 de enero al siguiente
  const cambios = extranjeros.slice(1).map((v, i) => v - extranjeros[i])
  const peor = anios[cambios.indexOf(Math.min(...cambios))]
  const hito = HITOS.find(({ texto }) => texto === 'Mayor caída de residentes')
  expect(hito?.anio).toBe(peor)
})
