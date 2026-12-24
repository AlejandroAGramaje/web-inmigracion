import { datosEsquema, type Datos } from './esquema.ts'

/** Únicas funciones impuras de `data/`: dependen de la red. */
async function pedir(archivo: string): Promise<unknown> {
  const respuesta = await fetch(`${import.meta.env.BASE_URL}data/${archivo}`)
  if (!respuesta.ok) {
    throw new Error(`No se ha podido cargar ${archivo} (${respuesta.status})`)
  }
  return respuesta.json()
}

export async function cargarDatos(): Promise<Datos> {
  return datosEsquema.parse(await pedir('inmigracion.json'))
}

export const cargarMapa = () => pedir('world-110m.json')
