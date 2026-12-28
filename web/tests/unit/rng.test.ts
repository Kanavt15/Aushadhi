import { expect, test } from 'vitest'
import { random } from '../../src/garden/core/rng'

const take = (seed: number, n: number) => {
  const rng = random(seed)
  return Array.from({ length: n }, () => rng())
}

test('the same seed gives the same sequence', () => {
  expect(take(7, 50)).toEqual(take(7, 50))
})

test('different seeds give different sequences', () => {
  expect(take(7, 5)).not.toEqual(take(8, 5))
})

test('values stay in range and are spread evenly', () => {
  const values = take(3, 10_000)
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
  expect(Math.max(...values)).toBeLessThan(1)
  expect(values.reduce((a, b) => a + b) / values.length).toBeCloseTo(0.5, 1)
  const rng = random(3)
  for (let i = 0; i < 1000; i++) {
    const x = rng.in(-2, 5)
    expect(x).toBeGreaterThanOrEqual(-2)
    expect(x).toBeLessThan(5)
  }
})
