import { useEffect, useState } from 'react'
import { matches } from '../find/names'
import { AREA_NAMES, isPlantId, PLANTS, PLANTS_BY_AREA } from '../plants'
import type { Area } from '../plants/schema'
import { sourcesOf } from '../ui/counts'
import { Mark, TESTED_NAMES } from '../ui/Evidence'
import { Check } from '../ui/Check'
import { ByTopic, Ways } from '../ui/Finder'
import { openCheck, useView } from '../ui/view'
import { PlantTile } from './PlantTile'
import { Site } from './Site'

/** The page of a plant links here with #check=neem. */
function useLink() {
  useEffect(() => {
    const plant = new URLSearchParams(location.hash.slice(1)).get('check')
    if (isPlantId(plant)) openCheck(plant)
  }, [])
}

export function PlantIndex() {
  const by = useView(s => s.by)
  useLink()
  return (
    <Site here="Plants">
      <main className="index">
        <h1>Plants of the garden</h1>
        <Ways />
        {by === 'place' ? <ByPlace /> : <div className="column">{by === 'topic' ? <ByTopic /> : <Check />}</div>}
      </main>
    </Site>
  )
}

function ByPlace() {
  const [text, setText] = useState('')
  const [area, setArea] = useState<Area | ''>('')
  const [people, setPeople] = useState(false)
  const shown = PLANTS_BY_AREA.map(a => ({ ...a, plants: a.plants.filter(p => (!area || a.area === area) && matches(p.id, text) && (!people || sourcesOf(p.id).people > 0)) })).filter(a => a.plants.length)
  const found = shown.reduce((n, a) => n + a.plants.length, 0)
  return (
    <>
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
      {!found && <p>No plant here has that name. <button onClick={() => (setText(''), setArea(''), setPeople(false))}>Show all plants</button></p>}
      {shown.map(({ area, name, plants }) => (
        <section key={area} aria-labelledby={area}>
          <h2 id={area}>{name}</h2>
          <ul className="tiles">{plants.map(p => <li key={p.id}><PlantTile id={p.id} /></li>)}</ul>
        </section>
      ))}
    </>
  )
}
