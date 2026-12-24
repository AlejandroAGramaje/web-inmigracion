import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { convertir } from './convertir.ts'

const rutaMapa = createRequire(import.meta.url).resolve(
  'world-atlas/countries-110m.json',
)
const mapa = JSON.parse(await readFile(rutaMapa, 'utf8')) as {
  objects: { countries: { geometries: { id?: string }[] } }
}
const ids = new Set(
  mapa.objects.countries.geometries.flatMap(({ id }) => id ?? []),
)

const csv = await readFile('data/raw/ine-56936-eneros.csv', 'utf8')
const datos = convertir(csv, ids)

await mkdir('public/data', { recursive: true })
await writeFile('public/data/inmigracion.json', JSON.stringify(datos) + '\n')
await copyFile(rutaMapa, 'public/data/world-110m.json')

console.log(
  `${datos.paises.length} países, de ${datos.anios[0]} a ${datos.anios.at(-1)}`,
)
