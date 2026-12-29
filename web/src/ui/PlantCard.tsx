import { isPlantId, plantById, PLANTS } from '../plants'
import type { PlantPart } from '../plants/schema'
import { useStore } from '../store'
import { Board } from './Board'
import { links } from './links'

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
          <Board plant={id} as="h2" botanical />
          <div className="about">
            <p>{plant.description}</p>
            <div className="parts" role="group" aria-label="Light up a part">
              {garden.partsOf(id).map(p => (
                <button key={p} aria-pressed={p === part} onClick={() => garden.highlightPart(id, p === part ? null : p)}>
                  {PART_NAMES[p]}
                </button>
              ))}
            </div>
            <div className="card-actions">
              <a className="button" href={links.plant(id)}>Read more</a>
              <button onClick={() => garden.flyTo(null)}>Back to the garden</button>
              <select aria-label={`Compare ${plant.name} with`} value="" onChange={e => isPlantId(e.target.value) && garden.compare([id, e.target.value])}>
                <option value="" disabled>Compare with…</option>
                {PLANTS.filter(p => p.id !== id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
