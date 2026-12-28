// Measures loading and frame times on this machine: node tests/speed.mjs <url> [width height]
import { chromium } from '@playwright/test'
const [url, width = 1920, height = 1080] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: +width, height: +height } })
await page.addInitScript(() => {
  window.long = []
  new PerformanceObserver(l => l.getEntries().forEach(e => window.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true })
  window.gaps = []
  let last = 0
  const tick = t => { if (last) window.gaps.push(t - last); last = t; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
})
await page.goto(url)
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info')
  return gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
})
await page.getByText('Growing the garden').waitFor({ state: 'hidden', timeout: 60000 })
const first = await page.evaluate(() => Math.round(performance.now()))
await page.waitForFunction(() => performance.getEntriesByName('garden-grown').length, null, { timeout: 60000 })
const full = await page.evaluate(() => Math.round(performance.getEntriesByName('garden-grown')[0].startTime))
const long = await page.evaluate(() => window.long)
const measure = async name => {
  await page.evaluate(() => void (window.gaps = []))
  await page.waitForTimeout(5000)
  const g = (await page.evaluate(() => window.gaps)).sort((a, b) => a - b)
  console.log(name, { frames: g.length, median: +g[g.length >> 1].toFixed(1), p95: +g[Math.floor(g.length * 0.95)].toFixed(1), worst: +g.at(-1).toFixed(1) })
}
console.log({ gpu, size: `${width}x${height}`, firstViewMs: first, allPlantsMs: full, longTasks: long })
await measure('home')
for (const [area, plant] of [['Tree grove', 'Neem'], ['Shade', 'Turmeric']]) {
  await page.getByRole('button', { name: area, exact: true }).click()
  await page.getByRole('button', { name: plant, exact: true }).click()
  await page.waitForTimeout(3000)
  await measure(plant)
}
await page.getByRole('button', { name: 'Effects' }).click()
await page.waitForTimeout(900)
console.log(await page.getByText(/draw calls/).innerText())
await browser.close()
