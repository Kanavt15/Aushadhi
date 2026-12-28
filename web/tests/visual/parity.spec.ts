import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { capture, compare, SHOTS } from './harness'

const OUT = join(import.meta.dirname, 'output', 'parity')
// The prototype differs from itself by at most 1 step out of 255 (see noise.spec.ts).
const LIMIT = 2

for (const shot of SHOTS) {
  test(`app against the prototype: ${shot.name}`, async ({ browser, baseURL }) => {
    const [reference, app] = await Promise.all([capture(browser, 'reference', shot), capture(browser, baseURL!, shot)])
    const d = await compare(browser, reference.png, app.png)
    await mkdir(OUT, { recursive: true })
    await writeFile(join(OUT, `${shot.name}.png`), Buffer.from(d.pair.split(',')[1]!, 'base64'))
    console.log(`${shot.name}: mean ${d.mean.toFixed(4)}, changed ${(d.changed * 100).toFixed(3)}%, max ${d.max} | ${app.stats}`)
    expect(app.gpu).not.toMatch(/swiftshader|basic render/i)
    expect.soft(app.stats).toBe(reference.stats)
    expect(d.max).toBeLessThanOrEqual(LIMIT)
  })
}
