import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { changedPixels, steppedClock } from './harness'

// These use the engine without the app, from the development server.
const DEV = 'http://localhost:5174'
const PARTS_FILE = join(import.meta.dirname, '../../../data/plant_parts.json')
test.skip(!!process.env.PAGE_URL, 'needs the source code, not a deployed site')

test('dispose() frees the canvas, the frame loop and all GPU memory, every time', async ({ page }) => {
  const problems: string[] = [] // shader errors show up here, because the development build checks them
  page.on('console', m => m.type() === 'error' && problems.push(m.text()))
  await page.setViewportSize({ width: 320, height: 180 })
  await page.addInitScript(steppedClock)
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  const rounds = await page.evaluate(async () => {
    const path = '/src/garden/index.ts', plants = '/src/plants/index.ts'
    const { PLANTS } = (await import(plants)) as typeof import('../../src/plants')
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    const host = document.getElementById('host')!, results = []
    for (let i = 0; i < 3; i++) {
      const garden = createGarden(host, { time: 0.64, calm: true, label: 'test' })
      garden.setQuality('light')
      for (const { id } of PLANTS) garden.partsOf(id) // builds a plant at once instead of waiting for its turn
      window.__advance(2, 50)
      const parts = Object.fromEntries(PLANTS.map(({ id }) => [id, [...garden.partsOf(id)].sort()]))
      const during = garden.memory()
      garden.dispose()
      const canvases = host.querySelectorAll('canvas').length
      let stats = 0
      garden.on('stats', () => stats++)
      window.__advance(30, 50) // stats arrive twice a second while the loop runs
      results.push({ parts, during, after: garden.memory(), canvases, stats })
    }
    return results
  })
  if (process.env.WRITE_PARTS) writeFileSync(PARTS_FILE, JSON.stringify(rounds[0]!.parts, null, 1) + '\n')
  // The API reads this file, so that an answer never asks for a part that the garden cannot show.
  expect(rounds[0]!.parts).toEqual(JSON.parse(readFileSync(PARTS_FILE, 'utf8')))
  expect(problems).toEqual([])
  for (const { during, after, canvases, stats } of rounds) {
    expect(during.geometries).toBeGreaterThan(120)
    expect(after).toEqual({ geometries: 0, textures: 0 })
    expect(canvases).toBe(0)
    expect(stats).toBe(0)
  }
})

test('comparing, rain and every effect together draw without a shader error, and free their memory', async ({ page }) => {
  const problems: string[] = []
  page.on('console', m => m.type() === 'error' && problems.push(m.text()))
  await page.setViewportSize({ width: 480, height: 150 })
  await page.addInitScript(steppedClock)
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  const seen = await page.evaluate(async () => {
    const path = '/src/garden/index.ts'
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    const garden = createGarden(document.getElementById('host')!, { time: 0.64, calm: false, label: 'test' })
    garden.setQuality('light')
    const events: unknown[] = []
    garden.on('compare', plants => events.push(plants))
    garden.on('plant', plant => events.push(plant))
    garden.flyTo('ginger')
    garden.setMonsoon(true)
    garden.compare(['ginger', 'turmeric', 'ginger', 'hemlock' as never])
    window.__advance(3, 50) // enough to compile and draw everything; without a GPU a frame takes seconds
    garden.compare(['neem']) // one plant is not a comparison
    garden.flyTo(null)
    window.__advance(2, 50)
    garden.dispose()
    return { events, after: garden.memory() }
  })
  expect(seen.events).toEqual(['ginger', null, ['ginger', 'turmeric'], []])
  expect(seen.after).toEqual({ geometries: 0, textures: 0 })
  expect(problems).toEqual([])
})

test('a walk reports each step, follows the paths to a plant, and frees its memory', async ({ page }) => {
  const problems: string[] = []
  page.on('console', m => m.type() === 'error' && problems.push(m.text()))
  await page.setViewportSize({ width: 160, height: 90 })
  await page.addInitScript(steppedClock)
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  const seen = await page.evaluate(async () => {
    const path = '/src/garden/index.ts', stands = '/src/garden/walk/stands.ts'
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    const { standFor } = (await import(stands)) as typeof import('../../src/garden/walk/stands')
    const garden = createGarden(document.getElementById('host')!, { time: 0.64, calm: false, label: 'test' })
    garden.setQuality('light')
    const events: unknown[] = []
    garden.on('walk', on => events.push(['walk', on]))
    garden.on('plant', plant => events.push(['plant', plant]))
    const far = (id: 'ginger' | 'turmeric') => Math.hypot(garden.where().x - standFor(id).at[0], garden.where().z - standFor(id).at[1])
    garden.flyTo('ginger')
    garden.walk(true)
    window.__advance(1, 50)
    const atGinger = far('ginger')
    garden.steer(-1, 0)
    window.__advance(6, 100)
    garden.steer(0, 0)
    const steppedBack = far('ginger')
    garden.walkTo('turmeric')
    let frames = 0
    while (events.at(-1)?.toString() !== 'plant,turmeric' && frames++ < 120) window.__advance(1, 100)
    const atTurmeric = far('turmeric')
    garden.walk(false)
    window.__advance(1, 50)
    garden.dispose()
    return { events, atGinger, steppedBack, atTurmeric, after: garden.memory() }
  })
  expect(seen.events).toEqual([['plant', 'ginger'], ['walk', true], ['plant', null], ['plant', 'turmeric'], ['walk', false], ['plant', null]])
  expect(seen.atGinger).toBeLessThan(0.05)
  expect(seen.steppedBack).toBeGreaterThan(0.3)
  expect(seen.atTurmeric).toBeLessThan(0.3)
  expect(seen.after).toEqual({ geometries: 0, textures: 0 })
  expect(problems).toEqual([])
})

test('a plant keeps all its leaves and flowers, however far away the camera is', async ({ page }) => {
  await page.setViewportSize({ width: 160, height: 90 })
  await page.addInitScript(steppedClock)
  await page.addInitScript(() => {
    // Remembers how many copies of each shape are drawn. A shape is known by its vertex array.
    const gl = WebGL2RenderingContext.prototype, { bindVertexArray, drawElementsInstanced } = gl, drawn = new Map<WebGLVertexArrayObject | null, Set<number>>()
    let shape: WebGLVertexArrayObject | null = null
    gl.bindVertexArray = function (array) {
      shape = array
      bindVertexArray.call(this, array)
    }
    gl.drawElementsInstanced = function (mode, count, type, offset, copies) {
      drawn.set(shape, (drawn.get(shape) ?? new Set()).add(copies))
      drawElementsInstanced.call(this, mode, count, type, offset, copies)
    }
    Object.assign(window, { drawn })
  })
  await page.goto(`${DEV}/tests/e2e/blank.html`)
  const seen = await page.evaluate(async () => {
    const path = '/src/garden/index.ts'
    const { createGarden } = (await import(path)) as typeof import('../../src/garden')
    const garden = createGarden(document.getElementById('host')!, { time: 0.64, calm: true, label: 'test' })
    garden.setQuality('light')
    for (const id of ['tulsi', 'lotus', 'hibiscus'] as const) garden.partsOf(id) // builds a plant at once
    window.__advance(3, 50)
    garden.flyTo('tulsi')
    window.__advance(20, 50)
    garden.dispose()
    const { drawn } = window as unknown as { drawn: Map<unknown, Set<number>> }
    return [...drawn.values()].map(copies => [...copies])
  })
  expect(seen.length).toBeGreaterThan(10)
  expect(seen.filter(copies => copies.length > 1)).toEqual([])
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
  const rest = await changedPixels(browser, a, still), move = await changedPixels(browser, still, turned)
  console.log(`changed pixels: at rest ${(rest * 100).toFixed(1)}%, after turning ${(move * 100).toFixed(1)}%`)
  expect(move).toBeGreaterThan(rest * 2)
  expect(move).toBeGreaterThan(0.2)
})
