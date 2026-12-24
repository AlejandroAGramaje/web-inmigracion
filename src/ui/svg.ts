export function crearSvg<K extends keyof SVGElementTagNameMap>(
  nombre: K,
  atributos: Record<string, string | number> = {},
  texto = '',
): SVGElementTagNameMap[K] {
  const elemento = document.createElementNS(
    'http://www.w3.org/2000/svg',
    nombre,
  )
  for (const [clave, valor] of Object.entries(atributos)) {
    elemento.setAttribute(clave, String(valor))
  }
  elemento.textContent = texto
  return elemento
}
