import { useEffect, useRef, useState } from 'react'
import { plantById, PLANTS_BY_AREA } from '../plants'
import type { Area } from '../plants/schema'
import { useStore } from '../store'

/** Six areas; choosing one shows its plants. */
export function PlantBar() {
  const { garden, plant } = useStore()
  const [area, setArea] = useState<Area>('kitchen')
  // Follow the camera when something else, such as an answer, moves it.
  useEffect(() => {
    if (plant) setArea(plantById(plant).area)
  }, [plant])
  // On a phone the rows are wider than the screen.
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    for (const button of nav.current!.querySelectorAll("[aria-pressed='true']")) button.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [area, plant])
  return (
    <nav aria-label="Plants" ref={nav}>
      <div className="row areas" role="group" aria-label="Areas">
        {PLANTS_BY_AREA.map(a => (
          <button key={a.area} aria-pressed={a.area === area} onClick={() => setArea(a.area)}>
            {a.name}
          </button>
        ))}
      </div>
      <div className="row" role="group" aria-label="Plants in this area">
        {PLANTS_BY_AREA.find(a => a.area === area)!.plants.map(p => (
          <button key={p.id} aria-pressed={plant === p.id} onClick={() => garden?.flyTo(plant === p.id ? null : p.id)}>
            {p.name}
          </button>
        ))}
      </div>
    </nav>
  )
}
