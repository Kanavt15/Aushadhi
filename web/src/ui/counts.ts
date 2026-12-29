import counts from '../../../data/evidence_counts.json'
import type { Evidence } from '../ask/types'
import type { PlantId } from '../plants'
import { TESTED } from './Evidence'

/** How many sources of each kind the app has for a plant. */
export const kindsOf = (id: PlantId) => (counts as Record<string, Partial<Record<Evidence, number>>>)[id] ?? {}

export function sourcesOf(id: PlantId) {
  const of = { people: 0, mixed: 0, none: 0 }
  for (const [kind, n] of Object.entries(kindsOf(id))) of[TESTED[kind as Evidence]] += n
  return { ...of, all: of.people + of.mixed + of.none }
}
