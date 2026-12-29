import kew from './kew.json'
import { PLANTS, type PlantId } from '.'

/** From Kew's World Checklist of Vascular Plants, made by api/app/ingest/kew.py. */
export interface Origin {
  family: string
  /** Its form of growth, such as "Woody climber". */
  growth: string
  climate: string
  /** Where it grows by nature, before people took it elsewhere. */
  native: string
}
export const originOf = (id: PlantId): Origin => (kew as Record<PlantId, Origin>)[id]

/** The other plants of the garden in the same family. */
export const relativesOf = (id: PlantId) => PLANTS.filter(p => p.id !== id && originOf(p.id).family === originOf(id).family)
