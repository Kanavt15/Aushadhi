import { PerspectiveCamera } from 'three'
import { describe, expect, test } from 'vitest'
import { floor, isFree, step } from '../../src/garden/walk/floor'
import { route } from '../../src/garden/walk/route'
import { standFor } from '../../src/garden/walk/stands'
import { random } from '../../src/garden/core/rng'
import { Walker } from '../../src/garden/walk/walker'
import { pathDistance } from '../../src/garden/world/ground'
import { plantById, PLANTS } from '../../src/plants'
import type { Spot } from '../../src/plants/schema'

const START: Spot = [0, 15.6]
const between = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1])
const run = (walker: Walker, seconds: number, each: () => void = () => {}, fps = 60) => {
  for (let i = 0; i < seconds * fps; i++) {
    walker.update(1 / fps)
    each()
  }
}

describe('the floor', () => {
  test('a visitor cannot stand in the pond, but can on the stones and the altar steps', () => {
    for (const [x, z] of [[5, 5], [-6, 0], [2, 6], [0, -5]] as const) expect(isFree(x, z)).toBe(false)
    for (const z of [3, 4, 5, 6, 7, 8, 9]) expect(isFree(0, z)).toBe(true)
    expect(floor(0, 6)).toBeGreaterThan(0.1) // dry feet
  })
  test('wherever a visitor walks, and into whatever, they stay on free ground', () => {
    const walker = new Walker(false), rng = random(3)
    walker.stand(START, { yaw: 0, pitch: 0 })
    let far = 0
    for (let i = 0; i < 160; i++) {
      walker.glance(rng.in(-1.6, 1.6), 0)
      walker.steer(1, rng.in(-1, 1), true)
      const from = walker.at
      run(walker, 1.5, () => expect(isFree(...walker.at)).toBe(true))
      far += between(from, walker.at)
    }
    expect(far).toBeGreaterThan(300) // and are not trapped
  })
  test('a step into a plant slides along it, and a free place stays where it is', () => {
    expect(step(START, 1, 15.6)).toEqual([1, 15.6])
    const [x, z] = plantById('turmeric').at
    expect(between(step([x, z + 2.3], x + 0.1, z + 1.9), [x, z])).toBeGreaterThan(2.1)
  })
})

describe.each(PLANTS.map(p => p.id))('%s', id => {
  const stand = standFor(id), plant = plantById(id)
  test('can be looked at from a free place nearby, with its board in front of the visitor', () => {
    expect(isFree(...stand.at)).toBe(true)
    expect(between(stand.at, plant.at)).toBeLessThan(9.6)
    expect(between(stand.board.at, stand.at)).toBeLessThan(3)
    const toBoard = Math.atan2(stand.at[0] - stand.board.at[0], stand.at[1] - stand.board.at[1])
    expect(Math.abs(Math.sin(toBoard - stand.yaw))).toBeLessThan(0.5)
  })
  test('can be reached on foot without stepping into anything', () => {
    const points = route(START, stand.at)
    expect(points.at(-1)).toEqual(stand.at)
    let last = START
    for (const point of points) {
      expect(isFree(...point)).toBe(true)
      expect(between(last, point)).toBeLessThan(1.1)
      last = point
    }
    const walker = new Walker(false)
    let there = false
    walker.stand(START, { yaw: 0, pitch: 0 })
    walker.go(points, stand, () => (there = true))
    run(walker, 40, () => expect(isFree(...walker.at)).toBe(true))
    expect(there).toBe(true)
    expect(between(walker.at, stand.at)).toBeLessThan(0.3)
    expect(Math.abs(Math.sin(walker.yaw - stand.yaw))).toBeLessThan(0.05)
  })
})

test('a route to a place in the pond ends on the bank', () => {
  const end = route(START, [6, -2]).at(-1)!
  expect(isFree(...end)).toBe(true)
  expect(between(end, [6, -2])).toBeLessThan(5)
})

test('a long walk keeps to the paths', () => {
  const points = route([-14.6, 3], [14.8, 3]), on = points.filter(p => pathDistance(...p) < 0.2)
  expect(on.length / points.length).toBeGreaterThan(0.6)
})

test('forward is where the visitor looks, and any steering ends a guided walk', () => {
  const walker = new Walker(false)
  walker.stand([14.9, 0], { yaw: 0, pitch: 0 })
  walker.steer(1, 0)
  run(walker, 1)
  expect(walker.at[1]).toBeLessThan(-1.5)
  walker.steer(0, 0)
  walker.go(route(walker.at, [14.9, 3]), null)
  run(walker, 0.5)
  walker.steer(0, 1)
  walker.steer(0, 0)
  const at = walker.at
  run(walker, 2)
  expect(between(at, walker.at)).toBeLessThan(0.6)
  expect(walker.moving).toBe(false)
})

test('a walk is the same at 30 and 120 frames a second', () => {
  const ends = [30, 120].map(fps => {
    const walker = new Walker(false)
    walker.stand([14.9, 0], { yaw: 0, pitch: 0 })
    walker.steer(1, 0)
    run(walker, 1.5, undefined, fps)
    return walker.at
  })
  expect(between(ends[0]!, ends[1]!)).toBeLessThan(0.12)
})

test('with reduced motion a visitor is there at once, and the head does not bob', () => {
  const walker = new Walker(true), stand = standFor('neem')
  let there = false
  walker.go(route(START, stand.at), stand, () => (there = true))
  expect(there).toBe(true)
  expect(walker.at).toEqual(stand.at)
  const camera = new PerspectiveCamera(40, 1.6, 0.1, 400)
  walker.apply(camera, true, 0.016)
  expect(camera.position.x).toBeCloseTo(stand.at[0])
  expect(camera.fov).toBe(58)
  const height = camera.position.y
  walker.steer(1, 0)
  run(walker, 0.4)
  expect(walker.eyes.y).toBeCloseTo(height, 0)
})
