import type { Continente } from '../src/data/esquema.ts'

/** Nombre exacto en la tabla 56936 del INE → código ISO 3166-1 numérico. */
const PAISES_POR_CONTINENTE: Record<Continente, Record<string, string>> = {
  europa: {
    Alemania: '276',
    Bélgica: '056',
    Bulgaria: '100',
    Dinamarca: '208',
    Finlandia: '246',
    Francia: '250',
    Irlanda: '372',
    Italia: '380',
    Lituania: '440',
    Moldavia: '498',
    Noruega: '578',
    'Países Bajos': '528',
    Polonia: '616',
    Portugal: '620',
    'Reino Unido': '826',
    Rumanía: '642',
    Rusia: '643',
    Suecia: '752',
    Suiza: '756',
    Ucrania: '804',
  },
  america: {
    Argentina: '032',
    Bolivia: '068',
    Brasil: '076',
    Canadá: '124',
    Chile: '152',
    Colombia: '170',
    Cuba: '192',
    Ecuador: '218',
    'Estados Unidos de América': '840',
    Honduras: '340',
    México: '484',
    Nicaragua: '558',
    Paraguay: '600',
    Perú: '604',
    'República Dominicana': '214',
    Uruguay: '858',
    Venezuela: '862',
  },
  africa: {
    Argelia: '012',
    Gambia: '270',
    Ghana: '288',
    Guinea: '324',
    'Guinea Ecuatorial': '226',
    Mali: '466',
    Marruecos: '504',
    Mauritania: '478',
    Nigeria: '566',
    Senegal: '686',
  },
  asia: {
    Bangladesh: '050',
    China: '156',
    Filipinas: '608',
    India: '356',
    Pakistán: '586',
  },
}

export const PAISES = new Map(
  Object.entries(PAISES_POR_CONTINENTE).flatMap(([continente, paises]) =>
    Object.entries(paises).map(
      ([nombre, id]) =>
        [nombre, { id, continente: continente as Continente }] as const,
    ),
  ),
)

/** Nombre en el INE → nombre que se muestra y continente (`null` si no tiene). */
export const OTROS = new Map<
  string,
  { nombre: string; continente: Continente | null }
>([
  [
    'Otro país de la Unión Europea sin España',
    { nombre: 'Resto de la Unión Europea', continente: 'europa' },
  ],
  [
    'Otro país del resto de Europa',
    { nombre: 'Resto de Europa', continente: 'europa' },
  ],
  ['Otro país de África', { nombre: 'Resto de África', continente: 'africa' }],
  [
    'Otros países de Centro América y Caribe',
    { nombre: 'Resto de Centroamérica y Caribe', continente: 'america' },
  ],
  [
    'Otro país de Sudamérica',
    { nombre: 'Resto de Sudamérica', continente: 'america' },
  ],
  ['Otro país de Asia', { nombre: 'Resto de Asia', continente: 'asia' }],
  ['De Oceanía', { nombre: 'Oceanía', continente: null }],
  ['Apátridas', { nombre: 'Apátridas', continente: null }],
])

/** Subtotales: se ignoran porque duplicarían a los países que contienen. */
export const SUBTOTALES = new Set([
  'Española',
  'País de la UE27_2020 sin España',
  'País de la UE28 sin España',
  'País de Europa menos UE27_2020',
  'País de Europa menos UE28',
  'De Africa',
  'De América del Norte',
  'De Centro América y Caribe',
  'De Sudamérica',
  'De Asia',
])
