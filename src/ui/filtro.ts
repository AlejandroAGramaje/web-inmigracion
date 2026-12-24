import type { Filtro } from '../data/consultas.ts'
import { NOMBRE_FILTRO } from '../data/formato.ts'
import type { Aplicacion } from '../state/aplicacion.ts'

export function crearFiltro(app: Aplicacion): void {
  const grupo = document.querySelector<HTMLFieldSetElement>('#filtro')!

  for (const filtro of Object.keys(NOMBRE_FILTRO) as Filtro[]) {
    const opcion = document.createElement('input')
    opcion.type = 'radio'
    opcion.name = 'continente'
    opcion.checked = filtro === app.obtener().filtro
    opcion.addEventListener('change', () => app.filtrar(filtro))

    const etiqueta = document.createElement('label')
    etiqueta.append(opcion, NOMBRE_FILTRO[filtro])
    grupo.append(etiqueta)
  }
}
