import { datosEsquema, type Datos } from '../src/data/esquema.ts'
import { OTROS, PAISES, SUBTOTALES } from './nacionalidades.ts'

export const URL_INE = 'https://www.ine.es/jaxiT3/files/t/csv_bdsc/56936.csv'

const PERIODO = /^1 de enero de (\d{4})$/

/** "5.434.153" → 5434153. Un valor ausente es un error, nunca un cero. */
function leerCifra(texto: string, contexto: string): number {
  if (!/^\d{1,3}(\.\d{3})*$/.test(texto)) {
    throw new Error(`Cifra no válida en ${contexto}: "${texto}"`)
  }
  return Number(texto.replaceAll('.', ''))
}

/** Convierte el CSV del INE en los datos de la web y comprueba que cuadran. */
export function convertir(csv: string, idsDelMapa: ReadonlySet<string>): Datos {
  const series = new Map<string, Map<number, number>>()

  const lineas = csv.replace(/^\uFEFF/, '').split(/\r?\n/)
  for (const linea of lineas.slice(1)) {
    if (linea === '') continue
    const [nacionalidad, edad, sexo, periodo, total] = linea.split(';')
    const anio = PERIODO.exec(periodo ?? '')?.[1]
    if (edad !== 'Todas las edades' || sexo !== 'Total' || !anio) continue
    if (SUBTOTALES.has(nacionalidad)) continue

    const serie = series.get(nacionalidad) ?? new Map<number, number>()
    series.set(nacionalidad, serie)
    if (serie.has(Number(anio))) {
      throw new Error(`Dato repetido: ${nacionalidad}, ${anio}`)
    }
    serie.set(Number(anio), leerCifra(total, `${nacionalidad}, ${anio}`))
  }

  const anios = [...(series.get('Total')?.keys() ?? [])].sort((a, b) => a - b)

  const extraer = (nacionalidad: string): number[] => {
    const serie = series.get(nacionalidad)
    if (!serie) throw new Error(`Falta la nacionalidad "${nacionalidad}"`)
    series.delete(nacionalidad)
    return anios.map((anio) => {
      const valor = serie.get(anio)
      if (valor === undefined) {
        throw new Error(`Falta el dato de ${nacionalidad} en ${anio}`)
      }
      return valor
    })
  }

  const datos = datosEsquema.parse({
    fuente: {
      nombre: 'INE, Estadística Continua de Población, tabla 56936',
      url: 'https://www.ine.es/jaxiT3/Tabla.htm?t=56936',
    },
    anios,
    poblacionTotal: extraer('Total'),
    extranjeros: extraer('Extranjera'),
    paises: [...PAISES].map(([nombre, pais]) => ({
      ...pais,
      nombre,
      residentes: extraer(nombre),
    })),
    otros: [...OTROS].map(([nombreIne, otro]) => ({
      ...otro,
      residentes: extraer(nombreIne),
    })),
  })

  // Lo que quede sin extraer es una nacionalidad nueva que hay que clasificar
  if (series.size > 0) {
    throw new Error(`Sin clasificar: ${[...series.keys()].join(', ')}`)
  }
  for (const { id, nombre } of datos.paises) {
    if (!idsDelMapa.has(id))
      throw new Error(`${nombre} (${id}) no está en el mapa`)
  }
  comprobarSumas(datos)
  return datos
}

/** El INE redondea cada cifra por separado: se admite media unidad por sumando. */
function comprobarSumas({ anios, extranjeros, paises, otros }: Datos): void {
  const sumandos = [...paises, ...otros]
  anios.forEach((anio, i) => {
    const suma = sumandos.reduce((total, s) => total + s.residentes[i], 0)
    if (Math.abs(suma - extranjeros[i]) > sumandos.length / 2) {
      throw new Error(
        `${anio}: las nacionalidades suman ${suma}, pero el total es ${extranjeros[i]}`,
      )
    }
  })
}
