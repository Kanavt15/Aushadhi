import names from '../../../data/plants.json'
import type { PlantId } from '.'

type Names = Record<'botanical' | 'en' | 'hi' | 'mr', string[]>
/** Every name the app knows for a plant. The API uses the same file to understand questions. */
export const namesOf = (id: PlantId): Names => (names as Record<PlantId, Names>)[id]

/** What a name board says above the English name: Marathi, and Hindi when it differs. */
export const boardNames = (id: PlantId) => [...new Set([namesOf(id).mr[0]!, namesOf(id).hi[0]!])]
