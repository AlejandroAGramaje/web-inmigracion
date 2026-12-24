import type { Datos } from '../../data/esquema.ts'

export const DATOS: Datos = {
  fuente: { nombre: 'Prueba', url: 'https://example.com' },
  anios: [2002, 2003, 2004],
  poblacionTotal: [1000, 1000, 1000],
  extranjeros: [165, 215, 265],
  paises: [
    {
      id: '250',
      nombre: 'Francia',
      continente: 'europa',
      residentes: [100, 100, 100],
    },
    {
      id: '504',
      nombre: 'Marruecos',
      continente: 'africa',
      residentes: [50, 100, 150],
    },
    {
      id: '012',
      nombre: 'Argelia',
      continente: 'africa',
      residentes: [10, 10, 10],
    },
  ],
  otros: [
    { nombre: 'Resto de África', continente: 'africa', residentes: [5, 5, 5] },
  ],
}
