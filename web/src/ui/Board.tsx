import { plantById, type PlantId } from '../plants'
import { boardNames } from '../plants/names'

/**
 * The name of a plant in Marathi, Hindi and English. A name that two languages share is written once.
 * The Marathi line is marked as Hindi: with lang="mr" the font Yatra One does not join letters, and breaks अश्वगंधा apart.
 */
export function Board({ plant: id, as: Heading, botanical = false }: { plant: PlantId; as: 'h1' | 'h2' | 'h3'; botanical?: boolean }) {
  const plant = plantById(id)
  return (
    <div className="board">
      {boardNames(id).map(name => <span key={name} lang="hi">{name}</span>)}
      <Heading>{plant.name}</Heading>
      {botanical && plant.botanicalName !== plant.name && <i lang="la">{plant.botanicalName}</i>}
    </div>
  )
}
