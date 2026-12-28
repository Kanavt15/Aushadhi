// Photographs plants for checking by eye: node tests/photos.mjs [port] [roots] [id ...]
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const [port, ...rest] = process.argv.slice(2), roots = rest[0] === 'roots', only = roots ? rest.slice(1) : rest
const OUT = 'tests/output'
await mkdir(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
page.on('pageerror', e => console.log('PAGE ERROR', String(e)))
page.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)))
await page.addInitScript(() => {
  let now = 1000, id = 0, queue = new Map()
  performance.now = () => now
  window.requestAnimationFrame = cb => (queue.set(++id, cb), id)
  window.cancelAnimationFrame = i => void queue.delete(i)
  window.advance = (n, ms) => { for (let i = 0; i < n; i++) { now += ms; const due = queue; queue = new Map(); for (const cb of due.values()) cb(now) } }
})
// Without this, the development server reloads the page when a file has just been edited.
await page.route('**/@vite/client', r => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext=()=>({accept(){},dispose(){},prune(){}}),updateStyle=()=>{},removeStyle=()=>{},injectQuery=u=>u' }))
await page.goto(`http://localhost:${port}/tests/e2e/blank.html`)
const ids = await page.evaluate(async () => {
  const [{ createGarden }, { PLANTS }] = await Promise.all([import('/src/garden/index.ts'), import('/src/plants/index.ts')])
  window.garden = createGarden(document.getElementById('host'), { time: 0.45, calm: true, label: 'photo' })
  window.garden.setQuality('high')
  window.garden.on('stats', s => (window.stats = s))
  let share = 0
  window.garden.on('growth', g => (share = g))
  while (share < 1) { // shaders compile in real time, so give them some between frames
    window.advance(1, 50)
    await new Promise(done => setTimeout(done, 5))
  }
  return PLANTS.map(p => p.id)
})
console.log('home', JSON.stringify(await page.evaluate(() => { window.advance(20, 50); return window.stats })))
await page.screenshot({ path: `${OUT}/_home.png` })
for (const id of ids.filter(i => !only.length || only.includes(i))) {
  await page.evaluate(([id, roots]) => {
    window.garden.flyTo(null); window.garden.flyTo(id); if (roots) window.garden.showRoots(true)
    window.advance(90, 50)
  }, [id, roots])
  await page.screenshot({ path: `${OUT}/${id}${roots ? '-roots' : ''}.png` })
}
await browser.close()
