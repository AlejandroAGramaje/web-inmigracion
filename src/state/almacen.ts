export interface Almacen<T> {
  obtener: () => Readonly<T>
  actualizar: (cambios: Partial<T>) => void
  /** Avisa en cada cambio, con el estado nuevo y el anterior. */
  suscribir: (
    aviso: (nuevo: Readonly<T>, anterior: Readonly<T>) => void,
  ) => void
}

/** Patrón Observer: guarda el estado y avisa a quien se haya suscrito. */
export function crearAlmacen<T extends object>(inicial: T): Almacen<T> {
  let estado = inicial
  const avisos: ((nuevo: T, anterior: T) => void)[] = []

  return {
    obtener: () => estado,
    actualizar(cambios) {
      const claves = Object.keys(cambios) as (keyof T)[]
      if (claves.every((clave) => Object.is(estado[clave], cambios[clave]))) {
        return
      }
      const anterior = estado
      estado = { ...estado, ...cambios }
      for (const aviso of avisos) aviso(estado, anterior)
    },
    suscribir: (aviso) => void avisos.push(aviso),
  }
}
