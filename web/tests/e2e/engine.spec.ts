import { expect, test } from '@playwright/test'
import { compare, steppedClock } from '../visual/harness'

// These use the engine without the app, from the development server.
const DEV = 'http://localhost:5174'
test.skip(!!process.env.PAGE_URL, 'needs the source code, not a deployed site')

test('dispose() frees the canvas, the frame loop and all GPU memory, every time', async ({ page }) => {
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  const rounds = await page.evaluate(async () => {
    const path = '/src/garden/index.ts'
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    const host = document.getElementById('host')!, results = []
    for (let i = 0; i < 3; i++) {
      const garden = createGarden(host, { time: 0.64, calm: true, label: 'test' })
      await new Promise<void>(done => garden.on('ready', done))
      const during = garden.memory()
      garden.dispose()
      const canvases = host.querySelectorAll('canvas').length
      let stats = 0
      garden.on('stats', () => stats++)
      await new Promise(done => setTimeout(done, 700)) // stats arrive twice a second while the loop runs
      results.push({ during, after: garden.memory(), canvases, stats })
    }
    return results
  })
  console.log(JSON.stringify(rounds))
  for (const { during, after, canvases, stats } of rounds) {
    expect(during).toEqual(rounds[0]!.during)
    expect(during.geometries).toBeGreaterThan(20)
    expect(after).toEqual({ geometries: 0, textures: 0 })
    expect(canvases).toBe(0)
    expect(stats).toBe(0)
  }
})

test('mounting twice, as React does in development, leaves one garden', async ({ page }) => {
  await page.goto(DEV)
  await expect(page.getByText('Growing the garden')).toBeHidden({ timeout: 60_000 })
  await expect(page.locator('canvas')).toHaveCount(1)
})

test('arrow keys turn the camera', async ({ page, browser }) => {
  await page.setViewportSize({ width: 480, height: 270 })
  await page.addInitScript(steppedClock)
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  await page.evaluate(async () => {
    const path = '/src/garden/index.ts'
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    createGarden(document.getElementById('host')!, { time: 0.64, calm: true, label: 'test' }).setQuality('light')
  })
  const picture = () => page.evaluate(() => {
    window.__advance(4, 50)
    return document.querySelector('canvas')!.toDataURL()
  })
  const [a, still] = [await picture(), await picture()]
  await page.locator('canvas').focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  const turned = await picture()
  const rest = await compare(browser, a, still), move = await compare(browser, still, turned)
  console.log(`changed pixels: at rest ${(rest.changed * 100).toFixed(1)}%, after turning ${(move.changed * 100).toFixed(1)}%`)
  expect(move.changed).toBeGreaterThan(rest.changed * 2)
  expect(move.changed).toBeGreaterThan(0.2)
})
