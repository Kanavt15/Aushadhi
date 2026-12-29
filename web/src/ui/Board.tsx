import names from '../../../data/plants.json'
import { plantById, type PlantId } from '../plants'

type Names = Record<'botanical' | 'en' | 'hi' | 'mr', string[]>
/** Every name the app knows for a plant. The API uses the same file to understand questions. */
export const namesOf = (id: PlantId): Names => (names as Record<PlantId, Names>)[id]

/**
 * The name of a plant in Marathi, Hindi and English. A name that two languages share is written once.
 * The Marathi line is marked as Hindi: with lang="mr" the font Yatra One does not join letters, and breaks अश्वगंधा apart.
 */
export function Board({ plant: id, as: Heading, botanical = false }: { plant: PlantId; as: 'h1' | 'h2' | 'h3'; botanical?: boolean }) {
  const plant = plantById(id), mr = namesOf(id).mr[0]!, hi = namesOf(id).hi[0]!
  return (
    <div className="board">
      <span lang="hi">{mr}</span>
      {hi !== mr && <span lang="hi">{hi}</span>}
      <Heading>{plant.name}</Heading>
      {botanical && plant.botanicalName !== plant.name && <i lang="la">{plant.botanicalName}</i>}
    </div>
  )
}
