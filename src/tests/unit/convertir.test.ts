import { describe, expect, test } from 'vitest'
import { convertir } from '../../../scripts/convertir.ts'
import { OTROS, PAISES } from '../../../scripts/nacionalidades.ts'

const IDS = new Set([...PAISES.values()].map(({ id }) => id))
const NACIONALIDADES = [...PAISES.keys(), ...OTROS.keys()]

/** CSV inventado con 1.000 residentes por nacionalidad, en dos años. */
function crearCsv(cambiar: (filas: string[]) => string[] = (f) => f): string {
  const fila = (nacionalidad: string, anio: number, total: string) =>
    `${nacionalidad};Todas las edades;Total;1 de enero de ${anio};${total}`
  const filas = [2003, 2002].flatMap((anio) => [
    fila('Total', anio, '40.000.000'),
    fila('Extranjera', anio, `${NACIONALIDADES.length}.000`),
    fila('De Africa', anio, '""'),
    ...NACIONALIDADES.map((n) => fila(n, anio, '1.000')),
  ])
  return ['\uFEFFNacionalidad;Edad;Sexo;Periodo;Total', ...cambiar(filas)].join(
    '\r\n',
  )
}

describe('convertir', () => {
  test('ordena los años y lee los puntos de miles', () => {
    const datos = convertir(crearCsv(), IDS)
    expect(datos.anios).toEqual([2002, 2003])
    expect(datos.poblacionTotal).toEqual([40_000_000, 40_000_000])
    expect(datos.paises.find((p) => p.id === '504')).toEqual({
      id: '504',
      nombre: 'Marruecos',
      continente: 'africa',
      residentes: [1000, 1000],
    })
  })

  test('ignora otras fechas, edades y sexos', () => {
    const csv = crearCsv((filas) => [
      ...filas,
      'Marruecos;Todas las edades;Total;1 de abril de 2002;9',
      'Marruecos;De 0 a 4 años;Total;1 de enero de 2002;9',
      'Marruecos;Todas las edades;Mujeres;1 de enero de 2002;9',
    ])
    expect(convertir(csv, IDS)).toEqual(convertir(crearCsv(), IDS))
  })

  const cambiarMarruecos = (nuevo: (fila: string) => string[]) =>
    crearCsv((filas) =>
      filas.flatMap((f) =>
        f.startsWith('Marruecos;') && f.includes('2002') ? nuevo(f) : [f],
      ),
    )

  test.each([
    ['falta un año', () => [], /Falta el dato de Marruecos en 2002/],
    [
      'la cifra está vacía',
      (f: string) => [f.replace('1.000', '""')],
      /Cifra no válida/,
    ],
    [
      'la cifra es negativa',
      (f: string) => [f.replace('1.000', '-5')],
      /Cifra no válida/,
    ],
    ['hay un dato repetido', (f: string) => [f, f], /Dato repetido/],
    [
      'las nacionalidades no suman el total',
      (f: string) => [f.replace('1.000', '9.000')],
      /2002: las nacionalidades suman/,
    ],
    [
      'aparece una nacionalidad desconocida',
      (f: string) => [f, f.replace('Marruecos', 'Atlántida')],
      /Sin clasificar: Atlántida/,
    ],
  ])('falla si %s', (_caso, nuevo, mensaje) => {
    expect(() => convertir(cambiarMarruecos(nuevo), IDS)).toThrow(mensaje)
  })

  test('falla si un país no está en el mapa', () => {
    const sinMarruecos = new Set([...IDS].filter((id) => id !== '504'))
    expect(() => convertir(crearCsv(), sinMarruecos)).toThrow(
      /Marruecos \(504\) no está en el mapa/,
    )
  })
})
