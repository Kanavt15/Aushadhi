import { PLANTS } from '../plants'
import { useStore } from '../store'

export function PlantBar() {
  const { garden, plant } = useStore()
  return (
    <nav aria-label="Plants">
      {PLANTS.map(p => (
        <button key={p.id} aria-pressed={plant === p.id} onClick={() => garden?.flyTo(plant === p.id ? null : p.id)}>
          {p.name}
        </button>
      ))}
    </nav>
  )
}
