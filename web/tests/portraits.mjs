// Makes the pictures on the plant pages from the garden itself: node tests/portraits.mjs [id ...]  (needs `npm run dev`)
// Writes public/photos/<id>.webp, <id>-root.webp for plants whose root is shown, and <id>-small.webp for the list.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const only = process.argv.slice(2), OUT = 'public/photos', WIDTH = 1440, HEIGHT = 810
await mkdir(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } }), canvas = await browser.newPage()
page.on('pageerror', e => console.log('PAGE ERROR', String(e)))
await page.addInitScript(() => {
  let now = 1000, id = 0, queue = new Map()
  performance.now = () => now
  window.requestAnimationFrame = cb => (queue.set(++id, cb), id)
  window.cancelAnimationFrame = i => void queue.delete(i)
  window.advance = (n, ms) => { for (let i = 0; i < n; i++) { now += ms; const due = queue; queue = new Map(); for (const cb of due.values()) cb(now) } }
})
await page.route('**/@vite/client', r => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext=()=>({accept(){},dispose(){},prune(){}}),updateStyle=()=>{},removeStyle=()=>{},injectQuery=u=>u' }))
await page.goto('http://localhost:5173/tests/e2e/blank.html')
const plants = await page.evaluate(async () => {
  const [{ createGarden }, { PLANTS }] = await Promise.all([import('/src/garden/index.ts'), import('/src/plants/index.ts')])
  window.garden = createGarden(document.getElementById('host'), { time: 0.45, calm: true, label: 'photo' })
  window.garden.setQuality('high')
  window.garden.setCover({ left: innerWidth * 0.26, bottom: 0 }) // the plant stands to the right, because the name board covers the left
  let share = 0
  window.garden.on('growth', g => (share = g))
  while (share < 1) {
    window.advance(1, 50)
    await new Promise(done => setTimeout(done, 5))
  }
  return PLANTS.map(p => ({ id: p.id, root: window.garden.partsOf(p.id).includes('root') }))
})
/** Cuts and shrinks a picture, and saves it as WebP. */
async function save(png, name, [x, y, w, h], width, quality) {
  const data = await canvas.evaluate(async ([src, x, y, w, h, width, quality]) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const c = new OffscreenCanvas(width, Math.round((width * h) / w)), g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    g.drawImage(image, x, y, w, h, 0, 0, c.width, c.height)
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer())
    return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''))
  }, [`data:image/png;base64,${png.toString('base64')}`, x, y, w, h, width, quality])
  await writeFile(`${OUT}/${name}.webp`, Buffer.from(data, 'base64'))
}
for (const { id, root } of plants.filter(p => !only.length || only.includes(p.id))) {
  for (const roots of root ? [false, true] : [false]) {
    await page.evaluate(([id, roots]) => {
      window.garden.flyTo(null); window.garden.flyTo(id); if (roots) window.garden.showRoots(true)
      window.advance(90, 50)
    }, [id, roots])
    const png = await page.screenshot()
    await save(png, roots ? `${id}-root` : id, [0, 0, WIDTH, HEIGHT], WIDTH, 0.76)
    if (!roots) await save(png, `${id}-small`, [WIDTH - 1000, 60, 1000, 750], 560, 0.72)
  }
}
await browser.close()
