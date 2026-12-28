import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { capture, compare, SHOTS } from './harness'

const OUT = join(import.meta.dirname, 'output', 'noise')

// How much does the prototype differ from itself? This sets the limit used in parity.spec.ts.
for (const shot of SHOTS) {
  test(`reference against itself: ${shot.name}`, async ({ browser }) => {
    const a = await capture(browser, 'reference', shot)
    const b = await capture(browser, 'reference', shot)
    const d = await compare(browser, a.png, b.png)
    await mkdir(OUT, { recursive: true })
    await writeFile(join(OUT, `${shot.name}.png`), Buffer.from(d.pair.split(',')[1]!, 'base64'))
    console.log(`${shot.name}: mean ${d.mean.toFixed(4)}, changed ${(d.changed * 100).toFixed(3)}%, max ${d.max} | ${a.stats} | ${a.gpu}`)
    expect(a.gpu).not.toMatch(/swiftshader|basic render/i)
    expect(a.stats).toBe(b.stats)
  })
}
