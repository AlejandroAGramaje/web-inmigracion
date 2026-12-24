import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const errores: string[] = []
  page.on('pageerror', (error) => errores.push(error.message))
  await page.goto('/')
  await expect(page.locator('#anio')).toHaveText('2026')
  expect(errores).toEqual([])
})

test('muestra las flechas, el ranking y los totales del último año', async ({
  page,
}) => {
  await expect(page.locator('#total')).toHaveText('7,28 M')
  await expect(page.locator('#porcentaje')).toHaveText(/14,7/)
  await expect(page.locator('#ranking li').first()).toContainText('Marruecos')
  await expect(page.locator('.arco')).toHaveCount(52)
})

test('el filtro deja solo un continente', async ({ page }) => {
  await page.locator('#filtro').getByText('Asia').click()
  await expect(page.locator('#ranking li').first()).toContainText('China')
  await expect(page.locator('#ranking li:visible')).toHaveCount(5)
  await expect(page.locator('.arco:not([display=none])')).toHaveCount(5)
  await expect(page.locator('#total-texto')).toHaveText('residentes de Asia')
})

test('al elegir un país aparece su ficha', async ({ page }) => {
  const colombia = page.getByRole('button', { name: /Colombia/ })
  await colombia.click()
  await expect(page.locator('#ficha')).toContainText('746.700 residentes')
  await colombia.click()
  await expect(page.locator('#ficha')).toContainText('Elige un país')
})

test('la lista da acceso a los países fuera del ranking', async ({ page }) => {
  const lista = page.getByLabel('Elegir un país')
  await expect(lista.locator('option')).toHaveCount(53)
  await lista.selectOption({ label: 'Noruega' })
  await expect(page.locator('.ficha-nombre')).toHaveText('Noruega')
  await lista.selectOption('')
  await expect(page.locator('#ficha')).toContainText('Elige un país')
})

test('en el móvil la línea temporal está siempre a la vista', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#linea')).toBeInViewport({ ratio: 1 })
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(ancho).toBe(390)
})

test('el año se cambia con el teclado', async ({ page }) => {
  const linea = page.getByRole('slider', { name: 'Año' })
  await linea.press('ArrowLeft')
  await expect(page.locator('#anio')).toHaveText('2025')
  await linea.press('Home')
  await expect(page.locator('#anio')).toHaveText('2002')
  await expect(page.getByLabel('Año anterior')).toBeDisabled()
})

test('el play avanza y se puede pausar', async ({ page }) => {
  await page.getByRole('button', { name: 'Reproducir' }).click()
  await expect(page.locator('#anio')).toHaveText('2004')
  await page.getByRole('button', { name: 'Pausar' }).click()
  const anio = await page.locator('#anio').textContent()
  await page.waitForTimeout(1200)
  await expect(page.locator('#anio')).toHaveText(anio!)
})

test('arrastrar gira el globo', async ({ page }) => {
  const marca = page.locator('.marca-espana')
  await expect(marca).toHaveAttribute('transform', /translate/)
  const antes = await marca.getAttribute('transform')
  const globo = (await page.locator('#globo').boundingBox())!
  const x = globo.x + globo.width / 2
  const y = globo.y + globo.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 120, y, { steps: 5 })
  await page.mouse.up()
  await expect(marca).not.toHaveAttribute('transform', antes!)
})

test('no tiene problemas de accesibilidad detectables', async ({ page }) => {
  await page.getByRole('button', { name: /Marruecos/ }).click()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(
    violations.map(({ id, nodes }) => [id, ...nodes.map((n) => n.html)]),
  ).toEqual([])
})
