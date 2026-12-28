// Puts plant photos on labelled sheets: node tests/sheet.mjs out.png id id ...
import { chromium } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const [out, cols, ...ids] = process.argv.slice(2), D = 'tests/output/'
const cells = await Promise.all(ids.map(async id => `<figure><img src="data:image/png;base64,${(await readFile(D + id + '.png')).toString('base64')}"><figcaption>${id}</figcaption></figure>`))
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 400 } })
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;background:#111;color:#fff;font:18px sans-serif}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:6px;top:4px;background:#000a;padding:2px 8px}</style>${cells.join('')}`)
await p.screenshot({ path: D + out, fullPage: true }); await b.close()
