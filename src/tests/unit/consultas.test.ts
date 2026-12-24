import { describe, expect, test } from 'vitest'
import { ranking, serieTotal, valorEn } from '../../data/consultas.ts'
import { formatearCorto, formatearEntero } from '../../data/formato.ts'
import { DATOS } from './datos-prueba.ts'

test('valorEn interpola entre años y no se sale de la serie', () => {
  const serie = [100, 200, 400]
  const anios = [2002, 2003, 2004]
  expect(valorEn(serie, anios, 2003)).toBe(200)
  expect(valorEn(serie, anios, 2003.5)).toBe(300)
  expect(valorEn(serie, anios, 1990)).toBe(100)
  expect(valorEn(serie, anios, 2050)).toBe(400)
})

describe('ranking', () => {
  test('ordena de mayor a menor según el año', () => {
    const nombres = (anio: number) =>
      ranking(DATOS, anio, 'todos').map(({ pais }) => pais.nombre)
    expect(nombres(2002)).toEqual(['Francia', 'Marruecos', 'Argelia'])
    expect(nombres(2004)).toEqual(['Marruecos', 'Francia', 'Argelia'])
  })

  test('filtra por continente', () => {
    expect(ranking(DATOS, 2002, 'africa')).toHaveLength(2)
    expect(ranking(DATOS, 2002, 'asia')).toEqual([])
  })
})

test('serieTotal incluye el "Resto de" del continente', () => {
  expect(serieTotal(DATOS, 'africa')).toEqual([65, 115, 165])
  expect(serieTotal(DATOS, 'todos')).toBe(DATOS.extranjeros)
})

test('los formatos redondean sin cambiar de unidad a destiempo', () => {
  expect(formatearEntero(7278134)).toBe('7.278.134')
  expect(formatearEntero(2586)).toBe('2.586')
  expect(formatearCorto(1003312)).toBe('1,00 M')
  expect(formatearCorto(999600)).toBe('1,00 M')
  expect(formatearCorto(746700)).toBe('747 mil')
  expect(formatearCorto(70)).toBe('70')
})
