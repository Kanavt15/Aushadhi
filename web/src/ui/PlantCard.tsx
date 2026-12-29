import { isPlantId, plantById, PLANTS } from '../plants'
import type { PlantPart } from '../plants/schema'
import { useStore } from '../store'

export const PART_NAMES: Record<PlantPart, string> = {
  leaf: 'Leaves', flower: 'Flowers', fruit: 'Fruit', stem: 'Stems', bark: 'Bark', resin: 'Resin', root: 'Roots',
}

export function PlantCard() {
  const { garden, plant: id, part } = useStore()
  const plant = id && plantById(id)
  return (
    <div aria-live="polite">
      {plant && garden && (
        <section className="card" aria-label={plant.name}>
          <h2>{plant.name}</h2>
          <i lang="la">{plant.botanicalName}</i>
          <p>{plant.description}</p>
          <div className="parts" role="group" aria-label="Light up a part">
            {garden.partsOf(id).map(p => (
              <button key={p} aria-pressed={p === part} onClick={() => garden.highlightPart(id, p === part ? null : p)}>
                {PART_NAMES[p]}
              </button>
            ))}
          </div>
          <div className="card-actions">
            <button onClick={() => garden.flyTo(null)}>Back to the garden</button>
            <select aria-label={`Compare ${plant.name} with`} value="" onChange={e => isPlantId(e.target.value) && garden.compare([id, e.target.value])}>
              <option value="" disabled>Compare with…</option>
              {PLANTS.filter(p => p.id !== id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </section>
      )}
    </div>
  )
}
