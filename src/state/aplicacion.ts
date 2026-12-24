import type { Filtro } from '../data/consultas.ts'
import type { Datos } from '../data/esquema.ts'
import { crearAlmacen } from './almacen.ts'

export interface Estado {
  /** Puede tener decimales mientras se arrastra o se reproduce. */
  anio: number
  filtro: Filtro
  /** Código ISO del país elegido. */
  seleccion: string | null
  reproduciendo: boolean
}

export type Aplicacion = ReturnType<typeof crearAplicacion>

/** Única puerta para cambiar el estado: la interfaz solo llama a estas acciones. */
export function crearAplicacion(datos: Datos) {
  const primero = datos.anios[0]
  const ultimo = datos.anios[datos.anios.length - 1]
  const almacen = crearAlmacen<Estado>({
    anio: ultimo,
    filtro: 'todos',
    seleccion: null,
    reproduciendo: false,
  })
  const { obtener, actualizar, suscribir } = almacen
  const limitar = (anio: number) => Math.min(Math.max(anio, primero), ultimo)

  return {
    datos,
    primero,
    ultimo,
    obtener,
    suscribir,

    /** Elección manual de año: detiene la reproducción. */
    irAAnio: (anio: number) =>
      actualizar({ anio: limitar(anio), reproduciendo: false }),

    filtrar(filtro: Filtro) {
      const elegido = datos.paises.find(({ id }) => id === obtener().seleccion)
      const sigueVisible = filtro === 'todos' || elegido?.continente === filtro
      actualizar({
        filtro,
        seleccion: sigueVisible ? obtener().seleccion : null,
      })
    },

    alternarPais: (id: string) =>
      actualizar({ seleccion: obtener().seleccion === id ? null : id }),

    alternarReproduccion() {
      const { anio, reproduciendo } = obtener()
      if (reproduciendo) {
        actualizar({ reproduciendo: false, anio: Math.round(anio) })
      } else {
        // Al final de la serie, vuelve a empezar
        actualizar({
          reproduciendo: true,
          anio: anio >= ultimo ? primero : anio,
        })
      }
    },

    /** Avance de la reproducción; se detiene sola en el último año. */
    avanzar(anios: number) {
      const anio = limitar(obtener().anio + anios)
      actualizar({ anio, reproduciendo: anio < ultimo })
    },
  }
}
