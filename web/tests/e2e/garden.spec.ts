import { expect, test as base, type Page } from '@playwright/test'
import { PLANTS } from '../../src/plants'
import { steppedClock } from '../visual/harness'

// Without a GPU a frame takes seconds. In CI the clock is stepped by hand, so only the frames a test
// asks for are drawn. On a normal machine the garden runs live.
const stepped = !!process.env.CI

// Every test also fails on a page error, a console error or a request that did not load.
const test = base.extend<{ garden: Page }>({
  garden: async ({ page }, use) => {
    const problems: string[] = []
    page.on('pageerror', e => problems.push(String(e)))
    page.on('console', m => m.type() === 'error' && problems.push(m.text()))
    page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
    if (stepped) await page.addInitScript(steppedClock)
    await page.goto('./')
    await page.locator('canvas').waitFor({ timeout: 60_000 })
    if (stepped) await page.evaluate(() => window.__advance(1, 50))
    await expect(page.getByText('Growing the garden')).toBeHidden({ timeout: 60_000 })
    await use(page)
    expect(problems).toEqual([])
  },
})
// Software rendering in CI is slow, so draw fewer pixels there.
if (stepped) test.use({ viewport: { width: 800, height: 600 } })

test('each plant button opens its own card, and Back closes it', async ({ garden }) => {
  for (const plant of PLANTS) {
    const button = garden.getByRole('button', { name: plant.name, exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    const card = garden.getByRole('region', { name: plant.name })
    await expect(card).toContainText(plant.botanicalName)
    await expect(card).toContainText(plant.description)
  }
  await garden.getByRole('button', { name: 'Back to the garden' }).click()
  await expect(garden.getByRole('heading', { level: 2 })).toHaveCount(0)
})

test('the time slider works from the keyboard and names the time of day', async ({ garden }) => {
  const slider = garden.getByLabel('Time of day')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Golden hour')
  await slider.focus()
  await garden.keyboard.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Night')
  await garden.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Dawn')
})

test('every effect, quality and frame rate can be switched', async ({ garden }) => {
  await garden.getByRole('button', { name: 'Effects' }).click()
  for (const box of await garden.getByRole('checkbox').all()) {
    await expect(box).toBeChecked()
    await box.click()
    await expect(box).not.toBeChecked()
  }
  for (const [group, names] of [['Quality', ['High', 'Light', 'Auto']], ['Frames a second', ['30', '60', 'Max', 'Auto']]] as const)
    for (const name of names) {
      const button = garden.getByRole('group', { name: group }).getByRole('button', { name, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
    }
  if (stepped) await garden.evaluate(() => window.__advance(2, 600)) // the numbers appear twice a second
  await expect(garden.getByText(/frames a second · \d+ draw calls/)).toBeVisible({ timeout: 30_000 })
})

test('everything can be reached with Tab', async ({ garden }) => {
  const reached = new Set<string>()
  for (let i = 0; i < 12; i++) {
    await garden.keyboard.press('Tab')
    reached.add(await garden.evaluate(() => {
      const e = document.activeElement!
      return e.tagName === 'CANVAS' ? 'canvas' : e.getAttribute('aria-label') ?? e.textContent ?? ''
    }))
  }
  for (const name of ['canvas', 'Effects', 'Time of day', ...PLANTS.map(p => p.name)]) expect([...reached]).toContain(name)
})

test('on a phone, the controls fit the screen', async ({ garden }) => {
  await garden.setViewportSize({ width: 390, height: 844 })
  await garden.getByRole('button', { name: 'Tulsi' }).click()
  for (const target of [garden.getByRole('region', { name: 'Tulsi' }), garden.getByLabel('Time of day'), garden.getByRole('button', { name: 'Effects' })]) {
    const box = (await target.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
  }
})

base('without WebGL, the plants are shown as a list', async ({ page }) => {
  await page.addInitScript(() => void (HTMLCanvasElement.prototype.getContext = () => null))
  await page.goto('./')
  await expect(page.getByText('The 3D garden could not start')).toBeVisible({ timeout: 30_000 })
  for (const plant of PLANTS) await expect(page.getByRole('heading', { name: plant.name, exact: true })).toBeVisible()
})
