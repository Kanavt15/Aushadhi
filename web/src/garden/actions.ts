import { isPlantId, type PlantId } from '../plants'
import { PARTS, type PlantPart } from '../plants/schema'
import type { Garden } from './types'

export type GardenAction =
  | { action: 'flyTo'; plantId: PlantId }
  | { action: 'highlightPart'; plantId: PlantId; part: PlantPart }
  | { action: 'showRoots'; on: boolean }
  | { action: 'setTime'; value: number }
  | { action: 'compare'; plantIds: PlantId[] }

/** Checks an action that came from outside. Anything unknown or malformed gives null and is ignored. */
export function parseAction(value: unknown): GardenAction | null {
  if (typeof value !== 'object' || value === null) return null
  const { action, plantId, part, on, value: time, plantIds } = value as Record<string, unknown>
  switch (action) {
    case 'flyTo':
      return isPlantId(plantId) ? { action, plantId } : null
    case 'highlightPart': {
      const known = PARTS.find(p => p === part)
      return isPlantId(plantId) && known ? { action, plantId, part: known } : null
    }
    case 'showRoots':
      return typeof on === 'boolean' ? { action, on } : null
    case 'setTime':
      return typeof time === 'number' && time >= 0 && time <= 1 ? { action, value: time } : null
    case 'compare':
      return Array.isArray(plantIds) && plantIds.length > 1 && plantIds.length < 4 && plantIds.every(isPlantId) ? { action, plantIds } : null
    default:
      return null
  }
}

export function perform(garden: Garden, actions: readonly unknown[]) {
  for (const a of actions.map(parseAction)) {
    if (a?.action === 'flyTo') garden.flyTo(a.plantId)
    else if (a?.action === 'highlightPart') garden.highlightPart(a.plantId, a.part)
    else if (a?.action === 'showRoots') garden.showRoots(a.on)
    else if (a?.action === 'setTime') garden.setTime(a.value)
    // There is no view of two plants yet, so go to the first. The answer has a button for each.
    else if (a?.action === 'compare') garden.flyTo(a.plantIds[0]!)
  }
}
