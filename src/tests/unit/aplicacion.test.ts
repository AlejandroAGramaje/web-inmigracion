import { describe, expect, test, vi } from 'vitest'
import { crearAplicacion } from '../../state/aplicacion.ts'
import { DATOS } from './datos-prueba.ts'

describe('aplicación', () => {
  test('empieza en el último año y no se sale de la serie', () => {
    const app = crearAplicacion(DATOS)
    expect(app.obtener().anio).toBe(2004)
    app.irAAnio(2010)
    expect(app.obtener().anio).toBe(2004)
    app.irAAnio(1990)
    expect(app.obtener().anio).toBe(2002)
  })

  test('avisa solo cuando algo cambia', () => {
    const app = crearAplicacion(DATOS)
    const aviso = vi.fn()
    app.suscribir(aviso)
    app.irAAnio(2004)
    expect(aviso).not.toHaveBeenCalled()
    app.irAAnio(2003)
    expect(aviso).toHaveBeenCalledOnce()
  })

  test('el filtro quita la selección solo si el país deja de verse', () => {
    const app = crearAplicacion(DATOS)
    app.alternarPais('504')
    app.filtrar('africa')
    expect(app.obtener().seleccion).toBe('504')
    app.filtrar('europa')
    expect(app.obtener().seleccion).toBeNull()
  })

  test('la reproducción vuelve a empezar y se detiene al final', () => {
    const app = crearAplicacion(DATOS)
    app.alternarReproduccion()
    expect(app.obtener()).toMatchObject({ anio: 2002, reproduciendo: true })
    app.avanzar(1.5)
    expect(app.obtener()).toMatchObject({ anio: 2003.5, reproduciendo: true })
    app.avanzar(1)
    expect(app.obtener()).toMatchObject({ anio: 2004, reproduciendo: false })
  })

  test('al pausar se queda en un año entero', () => {
    const app = crearAplicacion(DATOS)
    app.alternarReproduccion()
    app.avanzar(0.7)
    app.alternarReproduccion()
    expect(app.obtener()).toMatchObject({ anio: 2003, reproduciendo: false })
  })
})
