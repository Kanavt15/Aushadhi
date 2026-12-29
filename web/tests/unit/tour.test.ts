import { expect, test, vi } from 'vitest'
import PARTS from '../../../data/plant_parts.json'
import { AREAS } from '../../src/plants/schema'
import { plantById } from '../../src/plants'
import { STOPS } from '../../src/tour/stops'

vi.stubGlobal('matchMedia', () => ({ matches: false }))
const { notesOf } = await import('../../src/tour/store')

test('every stop shows two notes that exist, each with its source', async () => {
  for (const stop of STOPS) {
    const notes = await notesOf(stop)
    expect(notes.length, stop.plant).toBe(2)
    for (const note of notes) expect(note.sources.length).toBeGreaterThan(0)
  }
})

test('the tour goes through every part of the garden, and lights only parts that the plants have', () => {
  const areas = new Set(STOPS.map(s => plantById(s.plant).area))
  for (const area of AREAS) expect(areas).toContain(area)
  for (const { plant, part } of STOPS) if (part) expect((PARTS as Record<string, string[]>)[plant]).toContain(part)
})
