import { useState } from 'react'
import { AREA_NAMES, PLANTS, PLANTS_BY_AREA, type PlantId } from '../plants'
import type { Area } from '../plants/schema'
import { namesOf } from '../ui/Board'
import { Mark, TESTED_NAMES } from '../ui/Evidence'
import { PlantTile, sourcesOf } from './PlantTile'
import { Site } from './Site'

/** Without accents, so that "fenugreek", "Methi" and "मेथी" are all found as typed. */
const plain = (text: string) => text.toLowerCase().normalize('NFC').trim()
export const matches = (id: PlantId, text: string) => {
  const plant = PLANTS.find(p => p.id === id)!
  return [plant.name, plant.botanicalName, ...Object.values(namesOf(id)).flat()].some(name => plain(name).includes(plain(text)))
}

export function PlantIndex() {
  const [text, setText] = useState('')
  const [area, setArea] = useState<Area | ''>('')
  const [people, setPeople] = useState(false)
  const shown = PLANTS_BY_AREA.map(a => ({ ...a, plants: a.plants.filter(p => (!area || a.area === area) && matches(p.id, text) && (!people || sourcesOf(p.id).people > 0)) })).filter(a => a.plants.length)
  const found = shown.reduce((n, a) => n + a.plants.length, 0)
  return (
    <Site here="Plants">
      <main className="index">
        <h1>Plants of the garden</h1>
        <form className="filters" role="search" onSubmit={e => e.preventDefault()}>
          <label>
            Find a plant
            <input type="search" value={text} onChange={e => setText(e.target.value)} placeholder="English, हिन्दी, मराठी or botanical name" />
          </label>
          <label>
            Part of the garden
            <select value={area} onChange={e => setArea(e.target.value as Area | '')}>
              <option value="">All six</option>
              {Object.entries(AREA_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={people} onChange={e => setPeople(e.target.checked)} /> Only with tests in people</label>
        </form>
        <p className="legend">
          <span><span role="status">{found} of {PLANTS.length} plants.</span> Each circle is one source in this app:</span>
          {(['people', 'mixed', 'none'] as const).map(t => <span key={t}><Mark tested={t} /> {TESTED_NAMES[t].toLowerCase()}</span>)}
        </p>
        {!found && (
          <p>No plant here has that name. <button onClick={() => (setText(''), setArea(''), setPeople(false))}>Show all plants</button></p>
        )}
        {shown.map(({ area, name, plants }) => (
          <section key={area} aria-labelledby={area}>
            <h2 id={area}>{name}</h2>
            <ul className="tiles">{plants.map(p => <li key={p.id}><PlantTile id={p.id} /></li>)}</ul>
          </section>
        ))}
      </main>
    </Site>
  )
}
