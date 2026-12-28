import { plantById } from '../plants'
import { useStore } from '../store'

export function PlantCard() {
  const { garden, plant: id } = useStore()
  const plant = id && plantById(id)
  return (
    <div aria-live="polite">
      {plant && (
        <section className="card" aria-label={plant.name}>
          <h2>{plant.name}</h2>
          <i lang="la">{plant.botanicalName}</i>
          <p>{plant.description}</p>
          <button onClick={() => garden?.flyTo(null)}>Back to the garden</button>
        </section>
      )}
    </div>
  )
}
