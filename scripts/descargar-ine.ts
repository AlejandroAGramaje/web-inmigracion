// Descarga la tabla del INE (unos 25 MB) y guarda solo lo que usa la web.
// Se ejecuta a mano cuando el INE publica un año nuevo.
import { writeFile } from 'node:fs/promises'
import { URL_INE } from './convertir.ts'

const respuesta = await fetch(URL_INE)
if (!respuesta.ok) throw new Error(`El INE responde ${respuesta.status}`)

const [cabecera, ...filas] = (await respuesta.text())
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
const eneros = filas.filter((fila) =>
  fila.includes(';Todas las edades;Total;1 de enero de '),
)
if (eneros.length === 0) throw new Error('El INE ha cambiado el formato')

await writeFile(
  'data/raw/ine-56936-eneros.csv',
  [cabecera, ...eneros, ''].join('\n'),
)
console.log(`Guardadas ${eneros.length} filas`)
