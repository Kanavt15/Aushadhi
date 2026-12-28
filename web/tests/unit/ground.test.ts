import { expect, test } from 'vitest'
import { ground, POND_RADIUS } from '../../src/garden/world/ground'

test('the pond bed is under water and the bank is above it', () => {
  expect(ground(0, 0)).toBeCloseTo(-1.1)
  for (let a = 0; a < 6.28; a += 0.1) {
    const at = (r: number) => ground(Math.cos(a) * r, Math.sin(a) * r)
    expect(at(POND_RADIUS - 1.2)).toBeLessThan(0)
    expect(at(POND_RADIUS + 1)).toBeGreaterThan(0)
  }
})

test('the ground has no cliffs a walking camera could fall off', () => {
  for (let x = -40; x < 40; x += 0.5)
    for (let z = -40; z < 40; z += 0.5) expect(Math.abs(ground(x + 0.1, z) - ground(x, z))).toBeLessThan(0.15)
})
