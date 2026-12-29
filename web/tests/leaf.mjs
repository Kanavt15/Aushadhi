// Runs the test photos through the app's own code in a browser, because leaf/train.py tests the model in Python:
// node tests/leaf.mjs  (needs the photos from leaf/fetch.py). Writes leaf/browser.json.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const PAGES = 4
// Which photos are for testing is decided in one place, leaf/train.py.
const rows = JSON.parse(execFileSync(process.platform === 'win32' ? '../api/.venv/Scripts/python.exe' : '../api/.venv/bin/python', ['-c', `
import json, sys
sys.path.insert(0, "../leaf")
import numpy as np, train
x, labels, parts = train.outdoor()
import csv
rows = list(csv.DictReader(open("../leaf/photos.csv", encoding="utf-8")))
about = json.load(open("public/leaf/classes.json"))
w = np.fromfile("public/leaf/weights.bin", "<f4").reshape(-1, len(about["classes"]))
p = train.predict(w, x)[:, :-1]
print(json.dumps([{"photo": r["photo"], "label": r["label"], "guess": about["classes"][p[i].argmax()], "sure": bool(p[i].max() >= about["limit"])} for i, r in enumerate(rows) if parts[i] == "test"]))
`], { encoding: 'utf8', maxBuffer: 1 << 26 }))

const server = await createServer({ logLevel: 'error', server: { port: 5175, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: 'chromium' })
let next = 0
await Promise.all(Array.from({ length: PAGES }, async () => {
  const page = await browser.newPage()
  await page.goto('http://localhost:5175/plants/')
  while (next < rows.length) {
    const row = rows[next++]
    const photo = readFileSync(`../api/.cache/leaf/photos/${row.photo}.jpg`).toString('base64')
    row.browser = await page.evaluate(async photo => {
      const { identify } = await import('/src/leaf/identify.ts')
      return identify(new Blob([Uint8Array.from(atob(photo), c => c.charCodeAt(0))]))
    }, photo)
    if (next % 200 === 0) console.log(`${next} of ${rows.length}`)
  }
}))
await browser.close()
await server.close()

const of = (list, right) => `${list.filter(right).length} of ${list.length} (${Math.round((100 * list.filter(right).length) / list.length)}%)`
const best = r => r.browser.guesses[0].plant
const ours = rows.filter(r => r.label !== 'other'), others = rows.filter(r => r.label === 'other')
const result = {
  'same first guess as in Python': of(rows, r => best(r) === r.guess),
  'right first guess on all 30 plants': of(ours, r => best(r) === r.label),
  'right plant among its first three': of(ours, r => r.browser.guesses.some(g => g.plant === r.label)),
  'named a plant instead of saying not sure': of(ours, r => r.browser.sure),
  'right when it named a plant of the garden': of(ours.filter(r => r.browser.sure), r => best(r) === r.label),
  'said not sure about other plants': of(others, r => !r.browser.sure),
}
console.log(result)
writeFileSync('../leaf/browser.json', JSON.stringify(result, null, 2) + '\n')
