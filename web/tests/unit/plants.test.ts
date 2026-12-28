import { describe, expect, test } from 'vitest'
import { isPlantId, PLANTS } from '../../src/plants'
import type { Plant } from '../../src/plants/schema'

const HEX = /^#[0-9a-f]{6}$/

/** Every string in the model that looks like a colour, however deep. */
const colours = (value: unknown): string[] =>
  typeof value === 'string' ? (value.startsWith('#') ? [value] : [])
    : value && typeof value === 'object' ? Object.values(value).flatMap(colours) : []

test('ids and botanical names are unique', () => {
  expect(new Set(PLANTS.map(p => p.id)).size).toBe(PLANTS.length)
  expect(new Set(PLANTS.map(p => p.botanicalName)).size).toBe(PLANTS.length)
})

test('unknown ids are rejected', () => {
  expect(isPlantId('tulsi')).toBe(true)
  for (const bad of ['Tulsi', 'deadly-nightshade', '', null, 3, 'constructor']) expect(isPlantId(bad)).toBe(false)
})

describe.each(PLANTS.map(p => [p.name, p as Plant] as const))('%s', (_, plant) => {
  test('has a usable id, name and description', () => {
    expect(plant.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    expect(plant.botanicalName).toMatch(/^[A-Z][a-z]+ [a-z-]+$/)
    expect(plant.description.length).toBeGreaterThan(30)
  })

  test('makes no claim about medicinal use without a source', () => {
    expect(plant.description).not.toMatch(/\b(treats?|cures?|heals?|remedy|traditionally|used (on|for|to))\b/i)
  })

  test('a name marked as checked says where and when', () => {
    if (!plant.nameCheck) return
    expect(plant.nameCheck.url).toMatch(/^https:\/\/powo\.science\.kew\.org\//)
    expect(plant.nameCheck.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  test('the camera view is inside the limits of the rig', () => {
    expect(plant.view.distance).toBeGreaterThanOrEqual(1.8)
    expect(plant.view.distance).toBeLessThanOrEqual(27)
    expect(plant.view.pitch).toBeGreaterThanOrEqual(-0.12)
    expect(plant.view.pitch).toBeLessThanOrEqual(1.25)
  })

  test('every colour is a full hex value', () => {
    const found = colours(plant.model)
    expect(found.length).toBeGreaterThan(0)
    for (const c of found) expect(c).toMatch(HEX)
  })
})
