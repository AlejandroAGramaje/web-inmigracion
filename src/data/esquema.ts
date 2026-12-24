import { z } from 'zod'

export const continenteEsquema = z.enum(['europa', 'america', 'africa', 'asia'])
export type Continente = z.infer<typeof continenteEsquema>

const cifra = z.number().int().nonnegative()

const paisEsquema = z.object({
  // ISO 3166-1 numérico como texto: "032" no es lo mismo que 32
  id: z.string().regex(/^\d{3}$/),
  nombre: z.string().min(1),
  continente: continenteEsquema,
  residentes: z.array(cifra),
})

/** Categorías sin un punto en el mapa: cuentan en los totales, pero no tienen flecha. */
const otroEsquema = z.object({
  nombre: z.string().min(1),
  continente: continenteEsquema.nullable(),
  residentes: z.array(cifra),
})

/**
 * Todas las series son paralelas a `anios`: la posición `i` de cada una
 * corresponde al 1 de enero de `anios[i]`.
 */
export const datosEsquema = z
  .object({
    fuente: z.object({ nombre: z.string(), url: z.url() }),
    anios: z.array(z.number().int()).min(1),
    poblacionTotal: z.array(cifra),
    extranjeros: z.array(cifra),
    paises: z.array(paisEsquema).min(1),
    otros: z.array(otroEsquema),
  })
  .superRefine((datos, ctx) => {
    const error = (message: string) => ctx.addIssue({ code: 'custom', message })
    const { anios, poblacionTotal, extranjeros, paises, otros } = datos

    anios.forEach((anio, i) => {
      if (anio !== anios[0] + i) error(`Falta un año antes de ${anio}`)
    })

    const series = [
      { nombre: 'Población total', residentes: poblacionTotal },
      { nombre: 'Extranjeros', residentes: extranjeros },
      ...paises,
      ...otros,
    ]
    for (const { nombre, residentes } of series) {
      if (residentes.length !== anios.length) {
        error(
          `${nombre}: ${residentes.length} cifras para ${anios.length} años`,
        )
      }
    }

    if (new Set(paises.map((p) => p.id)).size !== paises.length) {
      error('Hay códigos de país repetidos')
    }
  })

export type Datos = z.infer<typeof datosEsquema>
export type Pais = Datos['paises'][number]
