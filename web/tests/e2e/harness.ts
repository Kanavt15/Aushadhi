import type { Browser } from '@playwright/test'

declare global {
  interface Window {
    /** Runs n animation frames, each `ms` apart, on the hand-stepped clock. */
    __advance(n: number, ms: number): void
  }
}

/** Replaces the page's clock, so a test decides which frames are drawn. */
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

/** The share of pixels that differ by more than 8 (of 255) between two PNGs of the same size. */
export async function changedPixels(browser: Browser, a: string, b: string): Promise<number> {
  const page = await browser.newPage()
  try {
    return await page.evaluate(async sources => {
      const [pa, pb] = await Promise.all(sources.map(async src => {
        const image = new Image()
        image.src = src
        await image.decode()
        const canvas = new OffscreenCanvas(image.width, image.height), g = canvas.getContext('2d')!
        g.drawImage(image, 0, 0)
        return g.getImageData(0, 0, image.width, image.height).data
      }))
      let changed = 0
      for (let i = 0; i < pa!.length; i += 4)
        if ([0, 1, 2].some(k => Math.abs(pa![i + k]! - pb![i + k]!) > 8)) changed++
      return changed / (pa!.length / 4)
    }, [a, b])
  } finally {
    await page.close()
  }
}
