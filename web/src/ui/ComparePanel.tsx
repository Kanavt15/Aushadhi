import counts from '../../../data/evidence_counts.json'
import { openAsk } from '../ask/store'
import { EVIDENCE, type Evidence } from '../ask/types'
import { splitViews } from '../garden/camera/split'
import { AREA_NAMES, plantById, type PlantId } from '../plants'
import { useStore } from '../store'
import { links } from './links'
import { PART_NAMES } from './PlantCard'
import { useWindowSize } from './useWindowSize'

const sourcesFor = (id: PlantId) => (counts as Record<string, Partial<Record<Evidence, number>>>)[id] ?? {}

/** What can be said about the plants without asking: how they look, and what kinds of studies the app has for each. */
export function ComparePanel() {
  const { garden, compared } = useStore()
  if (!garden || !compared.length) return null
  const plants = compared.map(plantById)
  const kinds = (Object.keys(EVIDENCE) as Evidence[]).filter(kind => compared.some(id => sourcesFor(id)[kind]))
  return (
    <section className="panel" aria-label="Compare">
      <div className="ask-head">
        <h2>Side by side</h2>
        <button aria-label="Stop comparing" onClick={() => garden.flyTo(null)}>✕</button>
      </div>
      <div className="ask-body">
        <table className="compare">
          <thead>
            <tr><td />{plants.map(p => <th key={p.id} scope="col"><a href={links.plant(p.id as PlantId)}>{p.name}</a><br /><i lang="la">{p.botanicalName}</i></th>)}</tr>
          </thead>
          <tbody>
            <tr><th scope="row">Where</th>{plants.map(p => <td key={p.id}>{AREA_NAMES[p.area]}</td>)}</tr>
            <tr><th scope="row">Looks like</th>{plants.map(p => <td key={p.id}>{p.description}</td>)}</tr>
            <tr><th scope="row">Parts shown</th>{compared.map(id => <td key={id}>{garden.partsOf(id).map(part => PART_NAMES[part]).join(', ')}</td>)}</tr>
            <tr className="group"><th scope="rowgroup" colSpan={plants.length + 1}>Sources in this app</th></tr>
            {kinds.map(kind => (
              <tr key={kind}><th scope="row">{EVIDENCE[kind][0]}</th>{compared.map(id => <td key={id}>{sourcesFor(id)[kind] ?? 0}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="note">More sources do not mean that a plant works better. They show how much there is to read.</p>
      </div>
      <button className="primary" onClick={() => void openAsk(`Compare ${plants.map(p => p.name).join(' and ')} for `)}>Ask about {plants.length === 2 ? 'both' : 'all three'}</button>
    </section>
  )
}

/** The name of each plant above its view. */
export function CompareLabels() {
  const compared = useStore(s => s.compared)
  const { width, height } = useWindowSize()
  if (!compared.length) return null
  return (
    <div className="labels" aria-hidden="true">
      {splitViews(width, height, compared.length).map((view, i) => {
        const middle = view.left + view.width / 2 + view.shiftX
        return <span key={compared[i]} className="board" style={{ left: middle }}>{plantById(compared[i]!).name}</span>
      })}
      {splitViews(width, height, compared.length).slice(1).map(view => <hr key={view.left} style={{ left: view.left }} />)}
    </div>
  )
}
