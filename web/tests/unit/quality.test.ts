import { expect, test } from 'vitest'
import { QualityController, type Tier } from '../../src/garden/core/quality'

/**
 * A pretend display and GPU. `cost` is the time one frame takes at each tier; as in a browser,
 * the next callback waits for the first screen refresh after the frame is done.
 */
function machine(quality: QualityController, refreshHz: number, cost: (tier: Tier) => number) {
  const refresh = 1000 / refreshHz
  let now = 0
  return (seconds: number) => {
    const end = now + seconds * 1000, tiers: Tier[] = [quality.tier]
    let drawn = 0
    while (now < end) {
      const { draw, tierChanged } = quality.frame(now)
      if (draw) drawn++
      if (tierChanged) tiers.push(quality.tier)
      const busy = draw ? cost(quality.tier) : 0
      now += Math.max(1, Math.ceil(busy / refresh - 1e-6)) * refresh
    }
    return { fps: drawn / seconds, tiers }
  }
}

test('a fast machine stays at the best tier', () => {
  const q = new QualityController()
  const { fps, tiers } = machine(q, 60, () => 5)(60)
  expect(tiers).toEqual([2])
  expect(fps).toBeCloseTo(60, 0)
})

test('a slow machine steps down until frames are fast enough', () => {
  const q = new QualityController()
  const { tiers } = machine(q, 60, t => [10, 25, 40][t]!)(9)
  expect(tiers).toEqual([2, 1, 0])
})

test('it aims for 30 when the lightest tier cannot hold 60', () => {
  const q = new QualityController(), run = machine(q, 60, t => [20, 28, 60][t]!)
  run(15)
  expect(q.goalMs).toBeCloseTo(1000 / 30, 0)
  // With twice the time per frame there is room for more detail, but not for the best tier.
  run(40)
  expect(q.tier).toBe(1)
  expect(run(3).fps).toBeCloseTo(30, 0)
})

test('it steps back up when the load goes away', () => {
  const q = new QualityController()
  let busy = true
  const run = machine(q, 60, () => (busy ? 40 : 5))
  run(5) // 2.5 s of warm-up, then 1.5 s of slow frames
  expect(q.tier).toBeLessThan(2)
  busy = false
  run(40)
  expect(q.tier).toBe(2)
})

test('failed tries to step up become rarer', () => {
  const q = new QualityController(), run = machine(q, 60, t => [5, 10, 40][t]!)
  const tries = (seconds: number) => run(seconds).tiers.filter((t, i) => i > 0 && t === 2).length
  const early = tries(100), late = tries(100)
  expect(early).toBeGreaterThanOrEqual(2)
  expect(late).toBeLessThan(early)
})

test.each([
  [144, 60, 72], [120, 60, 60], [60, 30, 30], [144, 30, 36], [144, 'max', 144],
] as const)('on a %i Hz display, a setting of %s draws about %i frames a second', (hz, rate, expected) => {
  const q = new QualityController(), run = machine(q, hz, () => 2)
  q.setFrameRate(rate)
  run(3)
  expect(run(10).fps).toBeCloseTo(expected, 0)
})

test('returning to a hidden tab does not count as slow', () => {
  const q = new QualityController()
  let now = 0
  for (let i = 0; i < 600; i++) q.frame((now += 1000 / 60))
  now += 60_000
  for (let i = 0; i < 600; i++) expect(q.frame((now += 1000 / 60)).tierChanged).toBe(false)
  expect(q.tier).toBe(2)
})

test('a machine that needs seconds per frame still steps down', () => {
  const q = new QualityController()
  machine(q, 60, () => 4000)(60)
  expect(q.tier).toBe(0)
})

test('a fixed quality never changes by itself', () => {
  const q = new QualityController()
  q.setQuality('high')
  machine(q, 60, () => 200)(30)
  expect(q.tier).toBe(2)
})
