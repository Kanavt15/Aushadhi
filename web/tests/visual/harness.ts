import type { Browser, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const THREE_DIR = join(ROOT, 'web', 'node_modules', 'three')
const REFERENCE = 'http://reference.test/'

export type Shot = { name: string; time: number; plant?: RegExp }

// Five times of day from the home view, then each plant at golden hour.
export const SHOTS: Shot[] = [
  { name: 'time-dawn', time: 0 },
  { name: 'time-midday', time: 0.3 },
  { name: 'time-golden', time: 0.64 },
  { name: 'time-dusk', time: 0.8 },
  { name: 'time-night', time: 1 },
  { name: 'plant-tulsi', time: 0.64, plant: /^Tulsi$/ },
  { name: 'plant-lotus', time: 0.64, plant: /^Lotus$/ },
  { name: 'plant-turmeric', time: 0.64, plant: /^Turmeric$/ },
  { name: 'plant-aloe', time: 0.64, plant: /^Aloe/ },
  { name: 'plant-neem', time: 0.64, plant: /^Neem$/ },
]

declare global {
  interface Window {
    /** Runs n animation frames, each `ms` apart, on the hand-stepped clock. */
    __advance(n: number, ms: number): void
  }
}

/** Replaces the page's clock, so both versions draw exactly the same moments. */
export function steppedClock() {
  let now = 1000
  let id = 0
  let queue = new Map<number, FrameRequestCallback>()
  performance.now = () => now
  window.requestAnimationFrame = cb => (queue.set(++id, cb), id)
  window.cancelAnimationFrame = i => void queue.delete(i)
  window.__advance = (n, ms) => {
    for (let i = 0; i < n; i++) {
      now += ms
      const due = queue
      queue = new Map()
      for (const cb of due.values()) cb(now)
    }
  }
}

/** Serves the frozen prototype from disk, with three.js from node_modules in place of the CDN. */
async function serveReference(page: Page) {
  await page.route(`${REFERENCE}**`, async route => {
    const path = new URL(route.request().url()).pathname
    const file = path === '/' ? 'index.html' : path.slice(1)
    if (file !== 'index.html' && file !== 'garden.js') return route.fulfill({ status: 404 })
    await route.fulfill({
      contentType: file.endsWith('.js') ? 'text/javascript' : 'text/html',
      body: await readFile(join(ROOT, 'reference', file)),
    })
  })
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', async route => {
    const path = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '')
    await route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: await readFile(join(THREE_DIR, path)),
    })
  })
}

export type Result = { png: string; stats: string; gpu: string }

export async function capture(browser: Browser, target: 'reference' | string, shot: Shot): Promise<Result> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  try {
    await page.addInitScript(steppedClock)
    if (target === 'reference') await serveReference(page)
    await page.goto(target === 'reference' ? REFERENCE : target)
    await page.getByRole('button', { name: /^Tulsi$/ }).waitFor()
    await page.locator('canvas').waitFor()
    // The loading screen covers the buttons until the first frame, and only this clock runs frames.
    await page.evaluate(() => window.__advance(1, 50))
    await page.getByRole('button', { name: 'Effects' }).click()
    // Fixed quality: automatic stepping must not change what is compared.
    await page.getByRole('button', { name: 'High', exact: true }).click()
    await page.getByLabel('Time of day').fill(String(shot.time))
    if (shot.plant) await page.getByRole('button', { name: shot.plant }).click()
    // Ten seconds of garden time: long enough for the camera to settle.
    const png = await page.evaluate(() => {
      window.__advance(200, 50)
      // Read in the same task as the last draw, before the browser clears the buffer.
      return document.querySelector('canvas')!.toDataURL('image/png')
    })
    const stats = await page.getByText(/draw calls/).innerText()
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')!
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    })
    if (errors.length) throw new Error(`${target}: ${errors.join('\n')}`)
    return { png, stats, gpu }
  } finally {
    await page.close()
  }
}

export type Difference = { mean: number; changed: number; max: number; pair: string }

/** Compares two PNGs in the browser. `mean` and `max` are on a 0-255 scale; `changed` is the share of pixels off by more than 8. */
export async function compare(browser: Browser, a: string, b: string): Promise<Difference> {
  const page = await browser.newPage()
  try {
    return await page.evaluate(async ([a, b]) => {
      const load = async (src: string) => {
        const image = new Image()
        image.src = src
        await image.decode()
        return image
      }
      const [ia, ib] = [await load(a), await load(b)]
      if (ia.width !== ib.width || ia.height !== ib.height) throw new Error('The two canvases differ in size')
      const w = ia.width, h = ia.height
      const c = document.createElement('canvas')
      c.width = w * 2
      c.height = h
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(ia, 0, 0)
      g.drawImage(ib, w, 0)
      const pa = g.getImageData(0, 0, w, h).data, pb = g.getImageData(w, 0, w, h).data
      let sum = 0, max = 0, changed = 0
      for (let i = 0; i < pa.length; i += 4) {
        let worst = 0
        for (let k = 0; k < 3; k++) {
          const d = Math.abs(pa[i + k]! - pb[i + k]!)
          sum += d
          worst = Math.max(worst, d)
        }
        max = Math.max(max, worst)
        if (worst > 8) changed++
      }
      return { mean: sum / (w * h * 3), changed: changed / (w * h), max, pair: c.toDataURL('image/png') }
    }, [a, b] as const)
  } finally {
    await page.close()
  }
}
